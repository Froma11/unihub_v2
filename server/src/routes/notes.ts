import { FastifyInstance } from 'fastify';
import { z } from 'zod';
import { withGroupTx, query } from '../db.js';
import { hasMinRole, requireGroupRole } from '../auth/rbac.js';
import { realtimeHub } from '../sse.js';
import { deleteUploadedUrl, saveBase64Image } from '../uploads.js';

const NoteSchema = z.object({
  title: z.string().trim().min(1, 'Вкажіть заголовок').max(180),
  content: z.string().trim().max(10000).default(''),
  images: z.array(z.string().max(500)).max(10).default([]),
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
        `SELECT id, author_id, author_nickname, title, content, images, tag, color, is_pinned, updated_at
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

export async function notesRoutes(app: FastifyInstance) {
  app.get('/api/groups/:groupId/notes', async (req, reply) => {
    const { groupId } = req.params as { groupId: string };
    const ctx = await requireGroupRole(req, reply, groupId, 'member');
    if (!ctx) return;

    return fetchNotesAndContacts(ctx.group.id);
  });

  app.post('/api/groups/:groupId/notes', async (req, reply) => {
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

    await withGroupTx(ctx.group.id, async (client) => {
      await client.query(
        `INSERT INTO notes (group_id, author_id, author_nickname, title, content, images, tag, color, is_pinned)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)`,
        [
          ctx.group.id,
          ctx.user.id,
          ctx.user.nickname,
          d.title,
          d.content,
          JSON.stringify(d.images),
          d.tag,
          d.color,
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

  app.patch('/api/groups/:groupId/notes/:noteId', async (req, reply) => {
    const { groupId, noteId } = req.params as { groupId: string; noteId: string };
    const ctx = await requireGroupRole(req, reply, groupId, 'member');
    if (!ctx) return;

    const parsed = NoteSchema.partial().safeParse(req.body);
    if (!parsed.success) {
      return reply.code(400).send({ error: 'Невірні дані' });
    }
    const d = parsed.data;

    const status = await withGroupTx(ctx.group.id, async (client) => {
      const existing = await client.query('SELECT * FROM notes WHERE id = $1', [noteId]);
      const cur = existing.rows[0];
      if (!cur) return 'not_found';

      const isMod = hasMinRole(ctx.member.role, 'moderator');
      if (cur.author_id !== ctx.user.id && !isMod) {
        return 'forbidden';
      }

      await client.query(
        `UPDATE notes
         SET title = $1, content = $2, images = $3, tag = $4, color = $5, is_pinned = $6, updated_at = now()
         WHERE id = $7`,
        [
          d.title ?? cur.title,
          d.content ?? cur.content,
          JSON.stringify(d.images ?? cur.images ?? []),
          d.tag ?? cur.tag,
          d.color ?? cur.color,
          d.isPinned !== undefined && isMod ? d.isPinned : cur.is_pinned,
          noteId,
        ]
      );
      return 'ok';
    });

    if (status === 'not_found') return reply.code(404).send({ error: 'Замітку не знайдено' });
    if (status === 'forbidden') return reply.code(403).send({ error: 'Редагувати можна лише власні замітки' });

    const data = await fetchNotesAndContacts(ctx.group.id);
    realtimeHub.broadcast(ctx.group.id, 'notes', data);
    return data;
  });

  app.delete('/api/groups/:groupId/notes/:noteId', async (req, reply) => {
    const { groupId, noteId } = req.params as { groupId: string; noteId: string };
    const ctx = await requireGroupRole(req, reply, groupId, 'member');
    if (!ctx) return;

    const result = await withGroupTx(ctx.group.id, async (client) => {
      const existing = await client.query<{ author_id: string | null; images: string[] }>(
        'SELECT author_id, images FROM notes WHERE id = $1',
        [noteId]
      );
      const cur = existing.rows[0];
      if (!cur) return { status: 'not_found' as const, images: [] as string[] };

      if (cur.author_id !== ctx.user.id && !hasMinRole(ctx.member.role, 'moderator')) {
        return { status: 'forbidden' as const, images: [] as string[] };
      }

      await client.query('DELETE FROM notes WHERE id = $1', [noteId]);
      return { status: 'ok' as const, images: Array.isArray(cur.images) ? cur.images : [] };
    });

    if (result.status === 'not_found') return reply.code(404).send({ error: 'Замітку не знайдено' });
    if (result.status === 'forbidden') return reply.code(403).send({ error: 'Видаляти можна лише власні замітки' });

    const data = await fetchNotesAndContacts(ctx.group.id);

    // Clean up orphaned uploaded images
    const stillUsed = new Set(data.notes.flatMap((n) => n.images || []));
    for (const img of result.images) {
      if (!stillUsed.has(img)) {
        await deleteUploadedUrl(img);
      }
    }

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

  // Upload image for note
  app.post('/api/groups/:groupId/uploads', async (req, reply) => {
    const { groupId } = req.params as { groupId: string };
    const ctx = await requireGroupRole(req, reply, groupId, 'member');
    if (!ctx) return;

    const body = req.body as { image?: string } | null;
    if (!body?.image) {
      return reply.code(400).send({ error: 'Зображення не надано' });
    }

    try {
      const url = await saveBase64Image(ctx.group.id, body.image, 2.5 * 1024 * 1024);
      return { success: true, url };
    } catch (err) {
      return reply.code(400).send({ error: err instanceof Error ? err.message : 'Помилка завантаження' });
    }
  });

  app.post('/api/groups/:groupId/uploads/delete', async (req, reply) => {
    const { groupId } = req.params as { groupId: string };
    const ctx = await requireGroupRole(req, reply, groupId, 'member');
    if (!ctx) return;

    const body = req.body as { url?: string } | null;
    if (body?.url && body.url.startsWith(`/api/uploads/${ctx.group.id}/`)) {
      await deleteUploadedUrl(body.url);
    }
    return { success: true };
  });
}
