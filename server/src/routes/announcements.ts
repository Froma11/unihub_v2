import { FastifyInstance } from 'fastify';
import { z } from 'zod';
import { withGroupTx } from '../db.js';
import { requireGroupRole } from '../auth/rbac.js';
import { realtimeHub } from '../sse.js';

const AnnouncementSchema = z.object({
  title: z.string().trim().min(1, 'Вкажіть заголовок оголошення').max(160),
  content: z.string().trim().max(5000).default(''),
  priority: z.enum(['normal', 'important', 'urgent']).default('normal'),
  isPinned: z.boolean().default(false),
});

function mapAnnouncementRow(r: Record<string, unknown>) {
  return {
    id: r.id,
    authorId: r.author_id || undefined,
    authorNickname: r.author_nickname || 'Модератор',
    title: r.title,
    content: r.content || '',
    priority: r.priority || 'normal',
    isPinned: Boolean(r.is_pinned),
    createdAt: r.created_at instanceof Date ? r.created_at.getTime() : Date.now(),
    updatedAt: r.updated_at instanceof Date ? r.updated_at.getTime() : Date.now(),
  };
}

async function fetchAnnouncements(groupId: string) {
  return withGroupTx(groupId, async (client) => {
    const res = await client.query(
      `SELECT id, author_id, author_nickname, title, content, priority, is_pinned, created_at, updated_at
       FROM announcements
       ORDER BY is_pinned DESC, created_at DESC`
    );
    return res.rows.map(mapAnnouncementRow);
  });
}

export async function announcementRoutes(app: FastifyInstance) {
  app.get('/api/groups/:groupId/announcements', async (req, reply) => {
    const { groupId } = req.params as { groupId: string };
    const ctx = await requireGroupRole(req, reply, groupId, 'member');
    if (!ctx) return;

    const announcements = await fetchAnnouncements(ctx.group.id);
    return { announcements };
  });

  app.post(
    '/api/groups/:groupId/announcements',
    { config: { rateLimit: { max: 15, timeWindow: '1 minute' } } },
    async (req, reply) => {
      const { groupId } = req.params as { groupId: string };
      const ctx = await requireGroupRole(req, reply, groupId, 'moderator');
      if (!ctx) return;

      const parsed = AnnouncementSchema.safeParse(req.body);
      if (!parsed.success) {
        return reply.code(400).send({ error: parsed.error.issues[0]?.message || 'Невірні дані оголошення' });
      }
      const d = parsed.data;

      const limitStatus = await withGroupTx(ctx.group.id, async (client) => {
        const countRes = await client.query<{ cnt: string }>('SELECT COUNT(*)::text AS cnt FROM announcements');
        if (Number(countRes.rows[0]?.cnt || 0) >= 120) {
          return 'group_limit';
        }
        await client.query(
          `INSERT INTO announcements (group_id, author_id, author_nickname, title, content, priority, is_pinned)
           VALUES ($1, $2, $3, $4, $5, $6, $7)`,
          [ctx.group.id, ctx.user.id, ctx.user.nickname, d.title, d.content, d.priority, d.isPinned]
        );
        return 'ok';
      });

      if (limitStatus === 'group_limit') {
        return reply.code(429).send({ error: 'Досягнуто ліміту оголошень у групі (120). Видаліть застарілі.' });
      }

      const announcements = await fetchAnnouncements(ctx.group.id);
      realtimeHub.broadcast(ctx.group.id, 'announcements', announcements);
      return reply.code(201).send({ announcements });
    }
  );

  app.patch('/api/groups/:groupId/announcements/:announcementId', async (req, reply) => {
    const { groupId, announcementId } = req.params as { groupId: string; announcementId: string };
    const ctx = await requireGroupRole(req, reply, groupId, 'moderator');
    if (!ctx) return;

    const parsed = AnnouncementSchema.partial().safeParse(req.body);
    if (!parsed.success) {
      return reply.code(400).send({ error: parsed.error.issues[0]?.message || 'Невірні дані оголошення' });
    }
    const d = parsed.data;

    const status = await withGroupTx(ctx.group.id, async (client) => {
      const existing = await client.query('SELECT * FROM announcements WHERE id = $1', [announcementId]);
      const cur = existing.rows[0];
      if (!cur) return 'not_found';

      await client.query(
        `UPDATE announcements
         SET title = $1, content = $2, priority = $3, is_pinned = $4, updated_at = now()
         WHERE id = $5`,
        [
          d.title ?? cur.title,
          d.content ?? cur.content,
          d.priority ?? cur.priority,
          d.isPinned !== undefined ? d.isPinned : cur.is_pinned,
          announcementId,
        ]
      );
      return 'ok';
    });

    if (status === 'not_found') {
      return reply.code(404).send({ error: 'Оголошення не знайдено' });
    }

    const announcements = await fetchAnnouncements(ctx.group.id);
    realtimeHub.broadcast(ctx.group.id, 'announcements', announcements);
    return { announcements };
  });

  app.delete('/api/groups/:groupId/announcements/:announcementId', async (req, reply) => {
    const { groupId, announcementId } = req.params as { groupId: string; announcementId: string };
    const ctx = await requireGroupRole(req, reply, groupId, 'moderator');
    if (!ctx) return;

    const deleted = await withGroupTx(ctx.group.id, async (client) => {
      const res = await client.query('DELETE FROM announcements WHERE id = $1 RETURNING id', [announcementId]);
      return res.rows.length > 0;
    });

    if (!deleted) {
      return reply.code(404).send({ error: 'Оголошення не знайдено' });
    }

    const announcements = await fetchAnnouncements(ctx.group.id);
    realtimeHub.broadcast(ctx.group.id, 'announcements', announcements);
    return { announcements };
  });
}
