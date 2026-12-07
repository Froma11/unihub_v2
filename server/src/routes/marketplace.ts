import { FastifyInstance } from 'fastify';
import { z } from 'zod';
import { withGroupTx } from '../db.js';
import { hasMinRole, requireGroupRole } from '../auth/rbac.js';
import { realtimeHub } from '../sse.js';

const ListingSchema = z.object({
  type: z.enum(['order', 'offer']),
  title: z.string().trim().min(2, 'Вкажіть заголовок').max(180),
  subjects: z.array(z.string().trim().max(120)).max(10).default(['Загальне']),
  workType: z.enum(['lab', 'coursework', 'test', 'practice', 'consultation', 'essay', 'other']).default('other'),
  description: z.string().trim().min(3, 'Додайте опис').max(3000),
  price: z.string().trim().max(60).optional().nullable(),
  isNegotiable: z.boolean().default(false),
  deadline: z.string().trim().max(80).optional().nullable(),
  telegramUsername: z.string().trim().max(80).default(''),
  isAnonymous: z.boolean().default(false),
  status: z.enum(['open', 'in_progress', 'completed']).default('open'),
});

export function mapListingRow(r: Record<string, unknown>, viewerUserId?: string) {
  const subjects = Array.isArray(r.subjects) && r.subjects.length > 0 ? r.subjects : ['Загальне'];
  const isAnonymous = Boolean(r.is_anonymous);
  return {
    id: r.id,
    type: r.type,
    title: r.title,
    subjects,
    subject: String(subjects[0] || 'Загальне'),
    workType: r.work_type,
    description: r.description,
    price: r.price || undefined,
    isNegotiable: Boolean(r.is_negotiable),
    deadline: r.deadline || undefined,
    telegramUsername: r.telegram_username || '',
    authorName: isAnonymous ? 'Анонімний студент' : (r.author_name || 'Студент'),
    ...(isAnonymous ? {} : { authorId: r.author_id || undefined }),
    isAnonymous,
    ...(viewerUserId ? { isMine: Boolean(r.author_id && r.author_id === viewerUserId) } : {}),
    status: r.status || 'open',
    createdAt: r.created_at instanceof Date ? r.created_at.getTime() : Date.now(),
    updatedAt: r.updated_at instanceof Date ? r.updated_at.getTime() : undefined,
  };
}

export function sanitizeMarketplaceForBroadcast(items: Array<Record<string, unknown>>) {
  return items.map(({ isMine: _omit, ...rest }) => rest);
}

async function fetchMarketplace(groupId: string, viewerUserId?: string) {
  return withGroupTx(groupId, async (client) => {
    const res = await client.query(
      `SELECT id, author_id, type, title, subjects, work_type, description, price, is_negotiable, deadline,
              telegram_username, author_name, is_anonymous, status, created_at, updated_at
       FROM marketplace_items ORDER BY created_at DESC`
    );
    return res.rows.map((r) => mapListingRow(r, viewerUserId));
  });
}

export async function marketplaceRoutes(app: FastifyInstance) {
  app.get('/api/groups/:groupId/marketplace', async (req, reply) => {
    const { groupId } = req.params as { groupId: string };
    const ctx = await requireGroupRole(req, reply, groupId, 'member');
    if (!ctx) return;

    const items = await fetchMarketplace(ctx.group.id, ctx.user.id);
    return { items };
  });

  app.post('/api/groups/:groupId/marketplace', async (req, reply) => {
    const { groupId } = req.params as { groupId: string };
    const ctx = await requireGroupRole(req, reply, groupId, 'member');
    if (!ctx) return;

    const parsed = ListingSchema.safeParse(req.body);
    if (!parsed.success) {
      return reply.code(400).send({ error: parsed.error.issues[0]?.message || 'Невірні дані оголошення' });
    }
    const d = parsed.data;
    const cleanTg = d.telegramUsername.replace(/^@+/, '');

    await withGroupTx(ctx.group.id, async (client) => {
      await client.query(
        `INSERT INTO marketplace_items
         (group_id, author_id, type, title, subjects, work_type, description, price, is_negotiable, deadline, telegram_username, author_name, is_anonymous, status)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, 'open')`,
        [
          ctx.group.id,
          ctx.user.id,
          d.type,
          d.title,
          JSON.stringify(d.subjects.length > 0 ? d.subjects : ['Загальне']),
          d.workType,
          d.description,
          d.price || (d.isNegotiable ? 'Договірна' : null),
          d.isNegotiable,
          d.deadline || null,
          cleanTg,
          ctx.user.nickname,
          d.isAnonymous,
        ]
      );
    });

    const items = await fetchMarketplace(ctx.group.id, ctx.user.id);
    realtimeHub.broadcast(ctx.group.id, 'marketplace', sanitizeMarketplaceForBroadcast(items));
    return reply.code(201).send({ items });
  });

  app.patch('/api/groups/:groupId/marketplace/:itemId', async (req, reply) => {
    const { groupId, itemId } = req.params as { groupId: string; itemId: string };
    const ctx = await requireGroupRole(req, reply, groupId, 'member');
    if (!ctx) return;

    const parsed = ListingSchema.partial().safeParse(req.body);
    if (!parsed.success) {
      return reply.code(400).send({ error: 'Невірні дані' });
    }
    const d = parsed.data;

    const status = await withGroupTx(ctx.group.id, async (client) => {
      const existing = await client.query('SELECT * FROM marketplace_items WHERE id = $1', [itemId]);
      const cur = existing.rows[0];
      if (!cur) return 'not_found';
      if (cur.author_id !== ctx.user.id && !hasMinRole(ctx.member.role, 'moderator')) {
        return 'forbidden';
      }

      const cleanTg =
        d.telegramUsername !== undefined ? d.telegramUsername.replace(/^@+/, '') : cur.telegram_username;

      await client.query(
        `UPDATE marketplace_items
         SET type = $1, title = $2, subjects = $3, work_type = $4, description = $5,
             price = $6, is_negotiable = $7, deadline = $8, telegram_username = $9,
             is_anonymous = $10, status = $11, updated_at = now()
         WHERE id = $12`,
        [
          d.type ?? cur.type,
          d.title ?? cur.title,
          JSON.stringify(d.subjects ?? cur.subjects ?? ['Загальне']),
          d.workType ?? cur.work_type,
          d.description ?? cur.description,
          d.price !== undefined ? d.price : cur.price,
          d.isNegotiable !== undefined ? d.isNegotiable : cur.is_negotiable,
          d.deadline !== undefined ? d.deadline : cur.deadline,
          cleanTg,
          d.isAnonymous !== undefined ? d.isAnonymous : cur.is_anonymous,
          d.status ?? cur.status,
          itemId,
        ]
      );
      return 'ok';
    });

    if (status === 'not_found') return reply.code(404).send({ error: 'Оголошення не знайдено' });
    if (status === 'forbidden') return reply.code(403).send({ error: 'Редагувати можна лише власні оголошення' });

    const items = await fetchMarketplace(ctx.group.id, ctx.user.id);
    realtimeHub.broadcast(ctx.group.id, 'marketplace', sanitizeMarketplaceForBroadcast(items));
    return { items };
  });

  app.delete('/api/groups/:groupId/marketplace/:itemId', async (req, reply) => {
    const { groupId, itemId } = req.params as { groupId: string; itemId: string };
    const ctx = await requireGroupRole(req, reply, groupId, 'member');
    if (!ctx) return;

    const status = await withGroupTx(ctx.group.id, async (client) => {
      const existing = await client.query<{ author_id: string | null }>(
        'SELECT author_id FROM marketplace_items WHERE id = $1',
        [itemId]
      );
      const cur = existing.rows[0];
      if (!cur) return 'not_found';
      if (cur.author_id !== ctx.user.id && !hasMinRole(ctx.member.role, 'moderator')) {
        return 'forbidden';
      }
      await client.query('DELETE FROM marketplace_items WHERE id = $1', [itemId]);
      return 'ok';
    });

    if (status === 'not_found') return reply.code(404).send({ error: 'Оголошення не знайдено' });
    if (status === 'forbidden') return reply.code(403).send({ error: 'Видаляти можна лише власні оголошення' });

    const items = await fetchMarketplace(ctx.group.id, ctx.user.id);
    realtimeHub.broadcast(ctx.group.id, 'marketplace', sanitizeMarketplaceForBroadcast(items));
    return { items };
  });
}
