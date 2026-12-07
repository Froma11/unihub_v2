import { FastifyInstance } from 'fastify';
import { z } from 'zod';
import { withGroupTx } from '../db.js';
import { hasMinRole, requireGroupRole } from '../auth/rbac.js';
import { realtimeHub } from '../sse.js';
import { deleteUploadedUrl, saveBase64Image } from '../uploads.js';

const TeacherSchema = z.object({
  name: z.string().trim().min(2).max(160),
  fullName: z.string().trim().max(180).optional().nullable(),
  avatarUrl: z.string().max(1_500_000).optional().nullable(),
  department: z.string().trim().max(160).optional().nullable(),
  email: z.string().trim().max(160).optional().nullable(),
  phone: z.string().trim().max(60).optional().nullable(),
  telegram: z.string().trim().max(120).optional().nullable(),
  viber: z.string().trim().max(120).optional().nullable(),
  office: z.string().trim().max(100).optional().nullable(),
  notes: z.string().trim().max(2000).optional().nullable(),
  subjects: z.array(z.string().trim().max(160)).max(30).default([]),
});

const VoteSchema = z.object({
  vote: z.enum(['like', 'dislike', 'none']),
});

const CommentSchema = z.object({
  text: z.string().trim().min(1, 'Введіть текст відгуку').max(1500),
  rating: z.enum(['like', 'dislike', 'neutral']).default('neutral'),
  isAnonymous: z.boolean().default(false),
});

async function fetchTeachers(groupId: string, viewerUserId?: string) {
  return withGroupTx(groupId, async (client) => {
    const [teachersRes, votesRes, commentsRes] = await Promise.all([
      client.query(
        `SELECT id, name, full_name, avatar_url, department, email, phone, telegram, viber, office, notes, subjects, updated_at
         FROM teachers ORDER BY name ASC`
      ),
      client.query(`SELECT teacher_id, user_id, vote FROM teacher_votes`),
      client.query(
        `SELECT id, teacher_id, author_id, author_nickname, text, rating, is_anonymous, created_at
         FROM teacher_comments ORDER BY created_at DESC`
      ),
    ]);

    const likesMap = new Map<string, string[]>();
    const dislikesMap = new Map<string, string[]>();
    for (const v of votesRes.rows) {
      if (v.vote === 'like') {
        const arr = likesMap.get(v.teacher_id) || [];
        arr.push(v.user_id);
        likesMap.set(v.teacher_id, arr);
      } else if (v.vote === 'dislike') {
        const arr = dislikesMap.get(v.teacher_id) || [];
        arr.push(v.user_id);
        dislikesMap.set(v.teacher_id, arr);
      }
    }

    const commentsMap = new Map<string, Array<Record<string, unknown>>>();
    for (const c of commentsRes.rows) {
      const arr = commentsMap.get(c.teacher_id) || [];
      const isAnonymous = Boolean(c.is_anonymous);
      arr.push({
        id: c.id,
        ...(isAnonymous ? {} : { authorId: c.author_id || undefined }),
        authorNickname: isAnonymous ? 'Анонімний студент' : (c.author_nickname || 'Студент'),
        isAnonymous,
        ...(viewerUserId ? { isMine: Boolean(c.author_id && c.author_id === viewerUserId) } : {}),
        text: c.text,
        rating: c.rating || 'neutral',
        createdAt: c.created_at instanceof Date ? c.created_at.getTime() : Date.now(),
      });
      commentsMap.set(c.teacher_id, arr);
    }

    return teachersRes.rows.map((t) => ({
      id: t.id,
      name: t.name,
      fullName: t.full_name || undefined,
      avatarUrl: t.avatar_url || undefined,
      department: t.department || undefined,
      email: t.email || undefined,
      phone: t.phone || undefined,
      telegram: t.telegram || undefined,
      viber: t.viber || undefined,
      office: t.office || undefined,
      notes: t.notes || undefined,
      subjects: Array.isArray(t.subjects) ? t.subjects : [],
      likes: likesMap.get(t.id) || [],
      dislikes: dislikesMap.get(t.id) || [],
      comments: commentsMap.get(t.id) || [],
      updatedAt: t.updated_at instanceof Date ? t.updated_at.getTime() : Date.now(),
    }));
  });
}

export function sanitizeTeachersForBroadcast(teachers: Array<Record<string, unknown>>) {
  return teachers.map((teacher) => ({
    ...teacher,
    comments: Array.isArray(teacher.comments)
      ? teacher.comments.map((comment) => {
          const { isMine: _omit, ...rest } = comment as Record<string, unknown>;
          return rest;
        })
      : [],
  }));
}

async function resolveAvatarField(groupId: string, rawAvatar?: string | null): Promise<string | null> {
  if (!rawAvatar) return null;
  if (rawAvatar.startsWith('data:image/')) {
    return saveBase64Image(groupId, rawAvatar, 1.5 * 1024 * 1024);
  }
  if (rawAvatar.startsWith('/api/uploads/')) return rawAvatar;
  return null;
}

export async function teacherRoutes(app: FastifyInstance) {
  app.get('/api/groups/:groupId/teachers', async (req, reply) => {
    const { groupId } = req.params as { groupId: string };
    const ctx = await requireGroupRole(req, reply, groupId, 'member');
    if (!ctx) return;

    const teachers = await fetchTeachers(ctx.group.id, ctx.user.id);
    return { teachers };
  });

  app.post('/api/groups/:groupId/teachers', async (req, reply) => {
    const { groupId } = req.params as { groupId: string };
    const ctx = await requireGroupRole(req, reply, groupId, 'moderator');
    if (!ctx) return;

    const parsed = TeacherSchema.safeParse(req.body);
    if (!parsed.success) {
      return reply.code(400).send({ error: parsed.error.issues[0]?.message || 'Невірні дані викладача' });
    }
    const d = parsed.data;
    const avatarUrl = await resolveAvatarField(ctx.group.id, d.avatarUrl);

    await withGroupTx(ctx.group.id, async (client) => {
      await client.query(
        `INSERT INTO teachers (group_id, name, full_name, avatar_url, department, email, phone, telegram, viber, office, notes, subjects)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12)`,
        [
          ctx.group.id,
          d.name,
          d.fullName || d.name,
          avatarUrl,
          d.department || null,
          d.email || null,
          d.phone || null,
          d.telegram || null,
          d.viber || null,
          d.office || null,
          d.notes || null,
          JSON.stringify(d.subjects),
        ]
      );
    });

    const teachers = await fetchTeachers(ctx.group.id, ctx.user.id);
    realtimeHub.broadcast(ctx.group.id, 'teachers', sanitizeTeachersForBroadcast(teachers));
    return reply.code(201).send({ teachers });
  });

  app.patch('/api/groups/:groupId/teachers/:teacherId', async (req, reply) => {
    const { groupId, teacherId } = req.params as { groupId: string; teacherId: string };
    const ctx = await requireGroupRole(req, reply, groupId, 'moderator');
    if (!ctx) return;

    const parsed = TeacherSchema.partial().safeParse(req.body);
    if (!parsed.success) {
      return reply.code(400).send({ error: 'Невірні дані викладача' });
    }
    const d = parsed.data;

    let nextAvatar: string | null | undefined = undefined;
    if (d.avatarUrl !== undefined) {
      nextAvatar = d.avatarUrl ? await resolveAvatarField(ctx.group.id, d.avatarUrl) : null;
    }

    const updated = await withGroupTx(ctx.group.id, async (client) => {
      const existing = await client.query('SELECT * FROM teachers WHERE id = $1', [teacherId]);
      const cur = existing.rows[0];
      if (!cur) return { found: false, oldAvatar: null as string | null };

      await client.query(
        `UPDATE teachers
         SET name = $1, full_name = $2, avatar_url = $3, department = $4, email = $5,
             phone = $6, telegram = $7, viber = $8, office = $9, notes = $10, subjects = $11, updated_at = now()
         WHERE id = $12`,
        [
          d.name ?? cur.name,
          d.fullName !== undefined ? d.fullName : cur.full_name,
          nextAvatar !== undefined ? nextAvatar : cur.avatar_url,
          d.department !== undefined ? d.department : cur.department,
          d.email !== undefined ? d.email : cur.email,
          d.phone !== undefined ? d.phone : cur.phone,
          d.telegram !== undefined ? d.telegram : cur.telegram,
          d.viber !== undefined ? d.viber : cur.viber,
          d.office !== undefined ? d.office : cur.office,
          d.notes !== undefined ? d.notes : cur.notes,
          JSON.stringify(d.subjects ?? cur.subjects ?? []),
          teacherId,
        ]
      );
      return { found: true, oldAvatar: cur.avatar_url as string | null };
    });

    if (!updated.found) return reply.code(404).send({ error: 'Викладача не знайдено' });
    if (nextAvatar !== undefined && updated.oldAvatar && updated.oldAvatar !== nextAvatar) {
      await deleteUploadedUrl(updated.oldAvatar);
    }

    const teachers = await fetchTeachers(ctx.group.id, ctx.user.id);
    realtimeHub.broadcast(ctx.group.id, 'teachers', sanitizeTeachersForBroadcast(teachers));
    return { teachers };
  });

  app.delete('/api/groups/:groupId/teachers/:teacherId', async (req, reply) => {
    const { groupId, teacherId } = req.params as { groupId: string; teacherId: string };
    const ctx = await requireGroupRole(req, reply, groupId, 'moderator');
    if (!ctx) return;

    const oldAvatar = await withGroupTx(ctx.group.id, async (client) => {
      const res = await client.query<{ avatar_url: string | null }>(
        'DELETE FROM teachers WHERE id = $1 RETURNING avatar_url',
        [teacherId]
      );
      if (res.rows.length === 0) return undefined;
      return res.rows[0].avatar_url;
    });

    if (oldAvatar === undefined) return reply.code(404).send({ error: 'Викладача не знайдено' });
    await deleteUploadedUrl(oldAvatar);

    const teachers = await fetchTeachers(ctx.group.id, ctx.user.id);
    realtimeHub.broadcast(ctx.group.id, 'teachers', sanitizeTeachersForBroadcast(teachers));
    return { teachers };
  });

  app.post('/api/groups/:groupId/teachers/:teacherId/vote', async (req, reply) => {
    const { groupId, teacherId } = req.params as { groupId: string; teacherId: string };
    const ctx = await requireGroupRole(req, reply, groupId, 'member');
    if (!ctx) return;

    const parsed = VoteSchema.safeParse(req.body);
    if (!parsed.success) {
      return reply.code(400).send({ error: 'Невірний голос' });
    }

    await withGroupTx(ctx.group.id, async (client) => {
      if (parsed.data.vote === 'none') {
        await client.query('DELETE FROM teacher_votes WHERE teacher_id = $1 AND user_id = $2', [
          teacherId,
          ctx.user.id,
        ]);
      } else {
        await client.query(
          `INSERT INTO teacher_votes (group_id, teacher_id, user_id, vote)
           VALUES ($1, $2, $3, $4)
           ON CONFLICT (teacher_id, user_id) DO UPDATE SET vote = EXCLUDED.vote`,
          [ctx.group.id, teacherId, ctx.user.id, parsed.data.vote]
        );
      }
    });

    const teachers = await fetchTeachers(ctx.group.id, ctx.user.id);
    realtimeHub.broadcast(ctx.group.id, 'teachers', sanitizeTeachersForBroadcast(teachers));
    return { teachers };
  });

  app.post('/api/groups/:groupId/teachers/:teacherId/comments', async (req, reply) => {
    const { groupId, teacherId } = req.params as { groupId: string; teacherId: string };
    const ctx = await requireGroupRole(req, reply, groupId, 'member');
    if (!ctx) return;

    const parsed = CommentSchema.safeParse(req.body);
    if (!parsed.success) {
      return reply.code(400).send({ error: parsed.error.issues[0]?.message || 'Невірний коментар' });
    }

    await withGroupTx(ctx.group.id, async (client) => {
      await client.query(
        `INSERT INTO teacher_comments (group_id, teacher_id, author_id, author_nickname, text, rating, is_anonymous)
         VALUES ($1, $2, $3, $4, $5, $6, $7)`,
        [ctx.group.id, teacherId, ctx.user.id, ctx.user.nickname, parsed.data.text, parsed.data.rating, parsed.data.isAnonymous]
      );
      if (parsed.data.rating === 'like' || parsed.data.rating === 'dislike') {
        await client.query(
          `INSERT INTO teacher_votes (group_id, teacher_id, user_id, vote)
           VALUES ($1, $2, $3, $4)
           ON CONFLICT (teacher_id, user_id) DO UPDATE SET vote = EXCLUDED.vote`,
          [ctx.group.id, teacherId, ctx.user.id, parsed.data.rating]
        );
      }
    });

    const teachers = await fetchTeachers(ctx.group.id, ctx.user.id);
    realtimeHub.broadcast(ctx.group.id, 'teachers', sanitizeTeachersForBroadcast(teachers));
    return reply.code(201).send({ teachers });
  });

  app.delete('/api/groups/:groupId/teachers/:teacherId/comments/:commentId', async (req, reply) => {
    const { groupId, teacherId, commentId } = req.params as {
      groupId: string;
      teacherId: string;
      commentId: string;
    };
    const ctx = await requireGroupRole(req, reply, groupId, 'member');
    if (!ctx) return;

    const status = await withGroupTx(ctx.group.id, async (client) => {
      const res = await client.query<{ author_id: string | null }>(
        'SELECT author_id FROM teacher_comments WHERE id = $1 AND teacher_id = $2',
        [commentId, teacherId]
      );
      const cur = res.rows[0];
      if (!cur) return 'not_found';
      if (cur.author_id !== ctx.user.id && !hasMinRole(ctx.member.role, 'moderator')) {
        return 'forbidden';
      }
      await client.query('DELETE FROM teacher_comments WHERE id = $1', [commentId]);
      return 'ok';
    });

    if (status === 'not_found') return reply.code(404).send({ error: 'Відгук не знайдено' });
    if (status === 'forbidden') return reply.code(403).send({ error: 'Видаляти можна лише власні відгуки' });

    const teachers = await fetchTeachers(ctx.group.id, ctx.user.id);
    realtimeHub.broadcast(ctx.group.id, 'teachers', sanitizeTeachersForBroadcast(teachers));
    return { teachers };
  });
}
