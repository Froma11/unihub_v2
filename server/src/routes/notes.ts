import { FastifyInstance } from 'fastify';
import { z } from 'zod';
import { withGroupTx, query } from '../db.js';
import { hasMinRole, requireGroupRole } from '../auth/rbac.js';
import { realtimeHub } from '../sse.js';
import { deleteUploadedUrl, saveBase64Image, saveUploadedFileBuffer } from '../uploads.js';

const MAX_NOTE_FILES = 10;
const MAX_UPLOAD_BYTES = 10 * 1024 * 1024; // 10 MB per file

const NoteAttachmentSchema = z.object({
  url: z.string().trim().min(1).max(500),
  name: z.string().trim().min(1).max(200),
  size: z.number().int().min(0).max(MAX_UPLOAD_BYTES),
  mimeType: z.string().trim().max(120).default('application/octet-stream'),
});

const NoteSchema = z.object({
  title: z.string().trim().min(1, 'Вкажіть заголовок').max(180),
  content: z.string().trim().max(10000).default(''),
  images: z.array(z.string().max(500)).max(MAX_NOTE_FILES).default([]),
  attachments: z.array(NoteAttachmentSchema).max(MAX_NOTE_FILES).default([]),
  tag: z.enum(['study', 'finance', 'dorm', 'session', 'general']).default('general'),
  color: z.enum(['emerald', 'indigo', 'amber', 'rose', 'sky', 'purple']).default('emerald'),
  isPinned: z.boolean().default(false),
});

const ContactSchema = z.object({
  name: z.string().trim().min(1, 'Вкажіть ім’я').max(140),
  role: z.string().trim().max(140).default(''),
  category: z.enum(['curator', 'starosta', 'dean', 'dorm', 'teacher', 'administration', 'medical', 'other']).default('other'),
  phone: z.string().trim().min(1, 'Вкажіть телефон').max(60),
  secondaryPhone: z.string().trim().max(60).optional().nullable(),
  email: z.string().trim().max(160).optional().nullable(),
  telegram: z.string().trim().max(120).optional().nullable(),
  room: z.string().trim().max(100).optional().nullable(),
  notes: z.string().trim().max(1000).optional().nullable(),
  isPinned: z.boolean().default(false),
});

function mapNoteRow(r: Record<string, unknown>) {
  return {
    id: r.id,
    authorId: r.author_id || undefined,
    authorNickname: r.author_nickname || 'Студент',
    title: r.title,
    content: r.content || '',
    images: Array.isArray(r.images) ? r.images : [],
    attachments: Array.isArray(r.attachments) ? r.attachments : [],
    tag: r.tag || 'general',
    color: r.color || 'emerald',
    isPinned: Boolean(r.is_pinned),
    updatedAt: r.updated_at instanceof Date ? r.updated_at.toISOString().slice(0, 10) : String(r.updated_at || '').slice(0, 10),
  };
}

function mapContactRow(r: Record<string, unknown>) {
  return {
    id: r.id,
    authorId: r.author_id || undefined,
    name: r.name,
    role: r.role_label || '',
    category: r.category || 'other',
    phone: r.phone,
    secondaryPhone: r.secondary_phone || undefined,
    email: r.email || undefined,
    telegram: r.telegram || undefined,
    room: r.room || undefined,
    notes: r.notes || undefined,
    isPinned: Boolean(r.is_pinned),
  };
}

async function fetchNotesAndContacts(groupId: string) {
  return withGroupTx(groupId, async (client) => {
    const [notesRes, contactsRes] = await Promise.all([
      client.query(
        `SELECT id, author_id, author_nickname, title, content, images, attachments, tag, color, is_pinned, updated_at
         FROM notes ORDER BY is_pinned DESC, updated_at DESC`
      ),
      client.query(
        `SELECT id, author_id, name, role_label, category, phone, secondary_phone, email, telegram, room, notes, is_pinned
         FROM contacts ORDER BY is_pinned DESC, created_at DESC`
      ),
    ]);
    return {
      notes: notesRes.rows.map(mapNoteRow),
      contacts: contactsRes.rows.map(mapContactRow),
    };
  });
}

function checkNotesWriteAllowed(notesPolicy: unknown, role: 'member' | 'moderator' | 'owner'): boolean {
  if (notesPolicy === 'moderators') {
    return hasMinRole(role, 'moderator');
  }
  return true;
}

async function cleanupOrphanedFiles(
  groupId: string,
  candidateUrls: string[],
  notes: Array<{ images?: string[]; attachments?: Array<{ url: string }> }>
) {
  if (candidateUrls.length === 0) return;
  const stillUsed = new Set([
    ...notes.flatMap((n) => n.images || []),
    ...notes.flatMap((n) => (Array.isArray(n.attachments) ? n.attachments.map((a) => a.url) : [])),
  ]);
  for (const fileUrl of candidateUrls) {
    if (!stillUsed.has(fileUrl)) {
      await deleteUploadedUrl(fileUrl);
      await withGroupTx(groupId, async (client) => {
        await client.query('UPDATE file_uploads SET deleted_at = now() WHERE url = $1 AND deleted_at IS NULL', [fileUrl]);
      }).catch(() => {});
    }
  }
}

export async function notesRoutes(app: FastifyInstance) {
  app.get('/api/groups/:groupId/notes', async (req, reply) => {
    const { groupId } = req.params as { groupId: string };
    const ctx = await requireGroupRole(req, reply, groupId, 'member');
    if (!ctx) return;

    return fetchNotesAndContacts(ctx.group.id);
  });

  app.post(
    '/api/groups/:groupId/notes',
    { config: { rateLimit: { max: 12, timeWindow: '1 minute' } } },
    async (req, reply) => {
      const { groupId } = req.params as { groupId: string };
      const ctx = await requireGroupRole(req, reply, groupId, 'member');
      if (!ctx) return;

      if (!checkNotesWriteAllowed(ctx.group.settings.notesPolicy, ctx.member.role)) {
        return reply.code(403).send({ error: 'У цій групі створювати замітки можуть лише модератори та творець' });
      }

      const parsed = NoteSchema.safeParse(req.body);
      if (!parsed.success) {
        return reply.code(400).send({ error: parsed.error.issues[0]?.message || 'Невірні дані замітки' });
      }
      const d = parsed.data;

      if (d.images.length + d.attachments.length > MAX_NOTE_FILES) {
        return reply.code(400).send({ error: `До однієї замітки можна прикріпити максимум ${MAX_NOTE_FILES} файлів` });
      }

      const uploadPrefix = `/api/uploads/${ctx.group.id}/`;
      const hasForeignUrl =
        d.images.some((u) => !u.startsWith(uploadPrefix)) ||
        d.attachments.some((a) => !a.url.startsWith(uploadPrefix));
      if (hasForeignUrl) {
        return reply.code(400).send({ error: 'Недійсне посилання на вкладений файл' });
      }

      const isMod = hasMinRole(ctx.member.role, 'moderator');
      const maxPer10Min = isMod ? 20 : 5;
      const maxPer24H = isMod ? 60 : 20;

      const spamError = await withGroupTx(ctx.group.id, async (client) => {
        const statsRes = await client.query<{
          total_group: string;
          user_10m: string;
          user_24h: string;
        }>(
          `SELECT
             (SELECT COUNT(*)::text FROM notes) AS total_group,
             (SELECT COUNT(*)::text FROM notes WHERE author_id = $1 AND created_at > now() - interval '10 minutes') AS user_10m,
             (SELECT COUNT(*)::text FROM notes WHERE author_id = $1 AND created_at > now() - interval '24 hours') AS user_24h`,
          [ctx.user.id]
        );
        const s = statsRes.rows[0];
        if (Number(s?.total_group || 0) >= 150) {
          return 'У групі досягнуто ліміту заміток (150). Видаліть старі замітки, щоб додати нові.';
        }
        if (Number(s?.user_10m || 0) >= maxPer10Min) {
          return `Антиспам-ліміт: не більше ${maxPer10Min} нових заміток за 10 хвилин.`;
        }
        if (Number(s?.user_24h || 0) >= maxPer24H) {
          return `Денний ліміт: не більше ${maxPer24H} нових заміток за 24 години.`;
        }

        await client.query(
          `INSERT INTO notes (group_id, author_id, author_nickname, title, content, images, attachments, tag, color, is_pinned)
           VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)`,
          [
            ctx.group.id,
            ctx.user.id,
            ctx.user.nickname,
            d.title,
            d.content,
            JSON.stringify(d.images),
            JSON.stringify(d.attachments),
            d.tag,
            d.color,
            isMod ? d.isPinned : false,
          ]
        );
        return null;
      });

      if (spamError) {
        return reply.code(429).send({ error: spamError });
      }

      // Atomically increment notesCreatedCount ONLY when a new note is created (never on PATCH edit)
      await query(
        `UPDATE users
         SET stats = jsonb_set(COALESCE(stats, '{}'::jsonb), '{notesCreatedCount}', to_jsonb(COALESCE((stats->>'notesCreatedCount')::int, 0) + 1)),
             updated_at = now()
         WHERE id = $1`,
        [ctx.user.id]
      ).catch(() => {});

      const data = await fetchNotesAndContacts(ctx.group.id);
      realtimeHub.broadcast(ctx.group.id, 'notes', data);
      return reply.code(201).send(data);
    }
  );

  app.patch('/api/groups/:groupId/notes/:noteId', async (req, reply) => {
    const { groupId, noteId } = req.params as { groupId: string; noteId: string };
    const ctx = await requireGroupRole(req, reply, groupId, 'member');
    if (!ctx) return;

    const parsed = NoteSchema.partial().safeParse(req.body);
    if (!parsed.success) {
      return reply.code(400).send({ error: parsed.error.issues[0]?.message || 'Невірні дані' });
    }
    const d = parsed.data;

    const uploadPrefix = `/api/uploads/${ctx.group.id}/`;
    if (
      (d.images && d.images.some((u) => !u.startsWith(uploadPrefix))) ||
      (d.attachments && d.attachments.some((a) => !a.url.startsWith(uploadPrefix)))
    ) {
      return reply.code(400).send({ error: 'Недійсне посилання на вкладений файл' });
    }

    const result = await withGroupTx(ctx.group.id, async (client) => {
      const existing = await client.query('SELECT * FROM notes WHERE id = $1', [noteId]);
      const cur = existing.rows[0];
      if (!cur) return { status: 'not_found' as const, removedUrls: [] as string[] };

      const isMod = hasMinRole(ctx.member.role, 'moderator');
      if (cur.author_id !== ctx.user.id && !isMod) {
        return { status: 'forbidden' as const, removedUrls: [] as string[] };
      }

      const prevImages: string[] = Array.isArray(cur.images) ? cur.images : [];
      const prevAttachments: Array<{ url: string }> = Array.isArray(cur.attachments) ? cur.attachments : [];
      const nextImages = d.images ?? prevImages;
      const nextAttachments = d.attachments ?? prevAttachments;
      if (nextImages.length + nextAttachments.length > MAX_NOTE_FILES) {
        return { status: 'too_many_files' as const, removedUrls: [] as string[] };
      }

      const nextSet = new Set([
        ...nextImages,
        ...nextAttachments.map((a) => a.url).filter(Boolean),
      ]);
      const removedUrls = [
        ...prevImages.filter((u) => !nextSet.has(u)),
        ...prevAttachments.map((a) => a.url).filter((u) => u && !nextSet.has(u)),
      ];

      await client.query(
        `UPDATE notes
         SET title = $1, content = $2, images = $3, attachments = $4, tag = $5, color = $6, is_pinned = $7, updated_at = now()
         WHERE id = $8`,
        [
          d.title ?? cur.title,
          d.content ?? cur.content,
          JSON.stringify(nextImages),
          JSON.stringify(nextAttachments),
          d.tag ?? cur.tag,
          d.color ?? cur.color,
          d.isPinned !== undefined && isMod ? d.isPinned : cur.is_pinned,
          noteId,
        ]
      );
      return { status: 'ok' as const, removedUrls };
    });

    if (result.status === 'not_found') return reply.code(404).send({ error: 'Замітку не знайдено' });
    if (result.status === 'forbidden') return reply.code(403).send({ error: 'Редагувати можна лише власні замітки' });
    if (result.status === 'too_many_files') {
      return reply.code(400).send({ error: `До однієї замітки можна прикріпити максимум ${MAX_NOTE_FILES} файлів` });
    }

    const data = await fetchNotesAndContacts(ctx.group.id);
    await cleanupOrphanedFiles(ctx.group.id, result.removedUrls, data.notes);
    realtimeHub.broadcast(ctx.group.id, 'notes', data);
    return data;
  });

  app.delete('/api/groups/:groupId/notes/:noteId', async (req, reply) => {
    const { groupId, noteId } = req.params as { groupId: string; noteId: string };
    const ctx = await requireGroupRole(req, reply, groupId, 'member');
    if (!ctx) return;

    const result = await withGroupTx(ctx.group.id, async (client) => {
      const existing = await client.query<{
        author_id: string | null;
        images: string[];
        attachments: Array<{ url: string }>;
      }>(
        'SELECT author_id, images, attachments FROM notes WHERE id = $1',
        [noteId]
      );
      const cur = existing.rows[0];
      if (!cur) return { status: 'not_found' as const, urls: [] as string[] };

      if (cur.author_id !== ctx.user.id && !hasMinRole(ctx.member.role, 'moderator')) {
        return { status: 'forbidden' as const, urls: [] as string[] };
      }

      await client.query('DELETE FROM notes WHERE id = $1', [noteId]);
      const imgUrls = Array.isArray(cur.images) ? cur.images : [];
      const attUrls = Array.isArray(cur.attachments) ? cur.attachments.map((a) => a.url).filter(Boolean) : [];
      return { status: 'ok' as const, urls: [...imgUrls, ...attUrls] };
    });

    if (result.status === 'not_found') return reply.code(404).send({ error: 'Замітку не знайдено' });
    if (result.status === 'forbidden') return reply.code(403).send({ error: 'Видаляти можна лише власні замітки' });

    const data = await fetchNotesAndContacts(ctx.group.id);

    // Clean up orphaned uploaded files & mark deleted_at
    await cleanupOrphanedFiles(ctx.group.id, result.urls, data.notes);

    realtimeHub.broadcast(ctx.group.id, 'notes', data);
    return data;
  });

  // Contacts CRUD
  app.post('/api/groups/:groupId/contacts', async (req, reply) => {
    const { groupId } = req.params as { groupId: string };
    const ctx = await requireGroupRole(req, reply, groupId, 'member');
    if (!ctx) return;

    if (!checkNotesWriteAllowed(ctx.group.settings.notesPolicy, ctx.member.role)) {
      return reply.code(403).send({ error: 'У цій групі додавати контакти можуть лише модератори та творець' });
    }

    const parsed = ContactSchema.safeParse(req.body);
    if (!parsed.success) {
      return reply.code(400).send({ error: parsed.error.issues[0]?.message || 'Невірні дані контакту' });
    }
    const d = parsed.data;

    await withGroupTx(ctx.group.id, async (client) => {
      await client.query(
        `INSERT INTO contacts (group_id, author_id, name, role_label, category, phone, secondary_phone, email, telegram, room, notes, is_pinned)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12)`,
        [
          ctx.group.id,
          ctx.user.id,
          d.name,
          d.role,
          d.category,
          d.phone,
          d.secondaryPhone || null,
          d.email || null,
          d.telegram || null,
          d.room || null,
          d.notes || null,
          hasMinRole(ctx.member.role, 'moderator') ? d.isPinned : false,
        ]
      );
    });

    // Atomically increment notesCreatedCount ONLY when a new note is created (never on PATCH edit)
    await query(
      `UPDATE users
       SET stats = jsonb_set(COALESCE(stats, '{}'::jsonb), '{notesCreatedCount}', to_jsonb(COALESCE((stats->>'notesCreatedCount')::int, 0) + 1)),
           updated_at = now()
       WHERE id = $1`,
      [ctx.user.id]
    ).catch(() => {});

    const data = await fetchNotesAndContacts(ctx.group.id);
    realtimeHub.broadcast(ctx.group.id, 'notes', data);
    return reply.code(201).send(data);
  });

  app.patch('/api/groups/:groupId/contacts/:contactId', async (req, reply) => {
    const { groupId, contactId } = req.params as { groupId: string; contactId: string };
    const ctx = await requireGroupRole(req, reply, groupId, 'member');
    if (!ctx) return;

    const parsed = ContactSchema.partial().safeParse(req.body);
    if (!parsed.success) {
      return reply.code(400).send({ error: 'Невірні дані контакту' });
    }
    const d = parsed.data;

    const status = await withGroupTx(ctx.group.id, async (client) => {
      const existing = await client.query('SELECT * FROM contacts WHERE id = $1', [contactId]);
      const cur = existing.rows[0];
      if (!cur) return 'not_found';

      const isMod = hasMinRole(ctx.member.role, 'moderator');
      if (cur.author_id !== ctx.user.id && !isMod) {
        return 'forbidden';
      }

      await client.query(
        `UPDATE contacts
         SET name = $1, role_label = $2, category = $3, phone = $4, secondary_phone = $5,
             email = $6, telegram = $7, room = $8, notes = $9, is_pinned = $10, updated_at = now()
         WHERE id = $11`,
        [
          d.name ?? cur.name,
          d.role ?? cur.role_label,
          d.category ?? cur.category,
          d.phone ?? cur.phone,
          d.secondaryPhone !== undefined ? d.secondaryPhone : cur.secondary_phone,
          d.email !== undefined ? d.email : cur.email,
          d.telegram !== undefined ? d.telegram : cur.telegram,
          d.room !== undefined ? d.room : cur.room,
          d.notes !== undefined ? d.notes : cur.notes,
          d.isPinned !== undefined && isMod ? d.isPinned : cur.is_pinned,
          contactId,
        ]
      );
      return 'ok';
    });

    if (status === 'not_found') return reply.code(404).send({ error: 'Контакт не знайдено' });
    if (status === 'forbidden') return reply.code(403).send({ error: 'Редагувати можна лише власні контакти' });

    const data = await fetchNotesAndContacts(ctx.group.id);
    realtimeHub.broadcast(ctx.group.id, 'notes', data);
    return data;
  });

  app.delete('/api/groups/:groupId/contacts/:contactId', async (req, reply) => {
    const { groupId, contactId } = req.params as { groupId: string; contactId: string };
    const ctx = await requireGroupRole(req, reply, groupId, 'member');
    if (!ctx) return;

    const status = await withGroupTx(ctx.group.id, async (client) => {
      const existing = await client.query<{ author_id: string | null }>(
        'SELECT author_id FROM contacts WHERE id = $1',
        [contactId]
      );
      const cur = existing.rows[0];
      if (!cur) return 'not_found';
      if (cur.author_id !== ctx.user.id && !hasMinRole(ctx.member.role, 'moderator')) {
        return 'forbidden';
      }
      await client.query('DELETE FROM contacts WHERE id = $1', [contactId]);
      return 'ok';
    });

    if (status === 'not_found') return reply.code(404).send({ error: 'Контакт не знайдено' });
    if (status === 'forbidden') return reply.code(403).send({ error: 'Видаляти можна лише власні контакти' });

    const data = await fetchNotesAndContacts(ctx.group.id);
    realtimeHub.broadcast(ctx.group.id, 'notes', data);
    return data;
  });

  // Check user/group upload anti-spam quota before saving
  async function checkAndRecordUploadQuota(
    groupId: string,
    userId: string,
    role: 'member' | 'moderator' | 'owner',
    url: string,
    fileName: string,
    mimeType: string,
    sizeBytes: number
  ): Promise<string | null> {
    const isMod = hasMinRole(role, 'moderator');
    const maxUserFiles24h = isMod ? 100 : 40;
    const maxUserBytes24h = (isMod ? 250 : 100) * 1024 * 1024;
    const maxGroupStorageBytes = 500 * 1024 * 1024;

    return withGroupTx(groupId, async (client) => {
      const qRes = await client.query<{
        user_files_24h: string;
        user_bytes_24h: string;
        group_active_bytes: string;
      }>(
        `SELECT
           (SELECT COUNT(*)::text FROM file_uploads WHERE user_id = $1 AND created_at > now() - interval '24 hours') AS user_files_24h,
           (SELECT COALESCE(SUM(size_bytes), 0)::text FROM file_uploads WHERE user_id = $1 AND created_at > now() - interval '24 hours') AS user_bytes_24h,
           (SELECT COALESCE(SUM(size_bytes), 0)::text FROM file_uploads WHERE deleted_at IS NULL) AS group_active_bytes`,
        [userId]
      );
      const row = qRes.rows[0];
      if (Number(row?.user_files_24h || 0) >= maxUserFiles24h) {
        return `Денний антиспам-ліміт: не більше ${maxUserFiles24h} файлів за 24 години.`;
      }
      if (Number(row?.user_bytes_24h || 0) + sizeBytes > maxUserBytes24h) {
        return `Денний ліміт трафіку файлів (${Math.round(maxUserBytes24h / (1024 * 1024))} МБ/добу) вичерпано.`;
      }
      if (Number(row?.group_active_bytes || 0) + sizeBytes > maxGroupStorageBytes) {
        return 'Сховище групи заповнене (ліміт 500 МБ). Видаліть старі файли з заміток.';
      }

      await client.query(
        `INSERT INTO file_uploads (group_id, user_id, url, file_name, mime_type, size_bytes)
         VALUES ($1, $2, $3, $4, $5, $6)`,
        [groupId, userId, url, fileName.slice(0, 200), mimeType.slice(0, 120), sizeBytes]
      );
      return null;
    });
  }

  // Upload image for note (legacy JSON base64 endpoint)
  app.post(
    '/api/groups/:groupId/uploads',
    { config: { rateLimit: { max: 25, timeWindow: '1 minute' } } },
    async (req, reply) => {
      const { groupId } = req.params as { groupId: string };
      const ctx = await requireGroupRole(req, reply, groupId, 'member');
      if (!ctx) return;

      if (!checkNotesWriteAllowed(ctx.group.settings.notesPolicy, ctx.member.role)) {
        return reply.code(403).send({ error: 'У цій групі завантажувати файли можуть лише модератори та творець' });
      }

      const body = req.body as { image?: string } | null;
      if (!body?.image) {
        return reply.code(400).send({ error: 'Зображення не надано' });
      }

      try {
        const approxBytes = Math.ceil((body.image.length * 3) / 4);
        const url = await saveBase64Image(ctx.group.id, body.image, 2.5 * 1024 * 1024);
        const quotaErr = await checkAndRecordUploadQuota(
          ctx.group.id,
          ctx.user.id,
          ctx.member.role,
          url,
          'image',
          'image/jpeg',
          approxBytes
        );
        if (quotaErr) {
          await deleteUploadedUrl(url);
          return reply.code(429).send({ error: quotaErr });
        }
        return { success: true, url };
      } catch (err) {
        return reply.code(400).send({ error: err instanceof Error ? err.message : 'Помилка завантаження' });
      }
    }
  );

  // Upload any file (raw binary application/octet-stream, up to 10 MB)
  app.post(
    '/api/groups/:groupId/uploads/file',
    { config: { rateLimit: { max: 25, timeWindow: '1 minute' } } },
    async (req, reply) => {
      const { groupId } = req.params as { groupId: string };
      const ctx = await requireGroupRole(req, reply, groupId, 'member');
      if (!ctx) return;

      if (!checkNotesWriteAllowed(ctx.group.settings.notesPolicy, ctx.member.role)) {
        return reply.code(403).send({ error: 'У цій групі завантажувати файли можуть лише модератори та творець' });
      }

      const buf = req.body;
      if (!Buffer.isBuffer(buf) || buf.length === 0) {
        return reply.code(400).send({ error: 'Файл не передано або він порожній' });
      }
      if (buf.length > MAX_UPLOAD_BYTES) {
        return reply.code(400).send({ error: 'Максимальний розмір одного файлу — 10 МБ' });
      }

      const rawHeaderName = String(req.headers['x-file-name'] || 'file');
      let originalName = 'file';
      try {
        originalName = decodeURIComponent(rawHeaderName).replace(/[\r\n/\\<>]/g, '_').trim() || 'file';
      } catch {
        originalName = rawHeaderName.replace(/[\r\n/\\<>]/g, '_').trim() || 'file';
      }
      originalName = originalName.slice(0, 180);
      const mimeType = String(req.headers['x-file-type'] || 'application/octet-stream').slice(0, 120);

      try {
        const url = await saveUploadedFileBuffer(ctx.group.id, buf, originalName, MAX_UPLOAD_BYTES);
        const quotaErr = await checkAndRecordUploadQuota(
          ctx.group.id,
          ctx.user.id,
          ctx.member.role,
          url,
          originalName,
          mimeType,
          buf.length
        );
        if (quotaErr) {
          await deleteUploadedUrl(url);
          return reply.code(429).send({ error: quotaErr });
        }
        return {
          success: true,
          attachment: {
            url,
            name: originalName,
            size: buf.length,
            mimeType,
          },
        };
      } catch (err) {
        return reply.code(400).send({ error: err instanceof Error ? err.message : 'Помилка завантаження файлу' });
      }
    }
  );

  app.post('/api/groups/:groupId/uploads/delete', async (req, reply) => {
    const { groupId } = req.params as { groupId: string };
    const ctx = await requireGroupRole(req, reply, groupId, 'member');
    if (!ctx) return;

    const body = req.body as { url?: string } | null;
    if (body?.url && body.url.startsWith(`/api/uploads/${ctx.group.id}/`)) {
      const check = await withGroupTx(ctx.group.id, async (client) => {
        const res = await client.query<{ user_id: string | null }>(
          'SELECT user_id FROM file_uploads WHERE url = $1 AND deleted_at IS NULL LIMIT 1',
          [body.url]
        );
        const ownerId = res.rows[0]?.user_id;
        const isMod = hasMinRole(ctx.member.role, 'moderator');
        if (!isMod && (!ownerId || ownerId !== ctx.user.id)) {
          return 'forbidden' as const;
        }
        await client.query('UPDATE file_uploads SET deleted_at = now() WHERE url = $1 AND deleted_at IS NULL', [body.url]);
        return 'ok' as const;
      });
      if (check === 'forbidden') {
        return reply.code(403).send({ error: 'Видаляти можна лише власні завантажені файли' });
      }
      await deleteUploadedUrl(body.url);
    }
    return { success: true };
  });
}
