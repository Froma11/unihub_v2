import { FastifyInstance } from 'fastify';
import { z } from 'zod';
import { withGroupTx } from '../db.js';
import { requireGroupRole } from '../auth/rbac.js';
import { realtimeHub } from '../sse.js';

const ScheduleItemSchema = z.object({
  day: z.enum(['mon', 'tue', 'wed', 'thu', 'fri', 'sat']),
  slotId: z.number().int().min(1).max(16),
  weekType: z.enum(['all', 'num', 'denom']).default('all'),
  name: z.string().trim().min(1).max(160),
  teacher: z.string().trim().max(160).default(''),
  zoomUrl: z.string().trim().max(500).optional().nullable(),
  meetUrl: z.string().trim().max(500).optional().nullable(),
  teamsUrl: z.string().trim().max(500).optional().nullable(),
  classroomUrl: z.string().trim().max(500).optional().nullable(),
  notes: z.string().trim().max(1000).optional().nullable(),
  room: z.string().trim().max(100).optional().nullable(),
  isHoliday: z.boolean().default(false),
  subgroupId: z.string().trim().max(64).optional().nullable(),
});

function sanitizeUrl(val?: string | null): string | null {
  if (!val) return null;
  const trimmed = val.trim();
  if (!trimmed) return null;
  if (/^https?:\/\//i.test(trimmed)) return trimmed;
  return null;
}

function mapScheduleRow(r: Record<string, unknown>) {
  return {
    id: r.id,
    day: r.day,
    slotId: r.slot_id,
    weekType: r.week_type,
    name: r.name,
    teacher: r.teacher || '',
    zoomUrl: r.zoom_url || '',
    meetUrl: r.meet_url || '',
    teamsUrl: r.teams_url || '',
    classroomUrl: r.classroom_url || '',
    notes: r.notes || '',
    room: r.room || '',
    isHoliday: Boolean(r.is_holiday),
    subgroupId: r.subgroup_id || undefined,
  };
}

async function fetchAllSchedule(groupId: string) {
  return withGroupTx(groupId, async (client) => {
    const res = await client.query(
      `SELECT id, day, slot_id, week_type, name, teacher, zoom_url, meet_url, teams_url, classroom_url, notes, room, is_holiday, subgroup_id
       FROM schedule_items
       ORDER BY day ASC, slot_id ASC, created_at ASC`
    );
    return res.rows.map(mapScheduleRow);
  });
}

export async function scheduleRoutes(app: FastifyInstance) {
  app.get('/api/groups/:groupId/schedule', async (req, reply) => {
    const { groupId } = req.params as { groupId: string };
    const ctx = await requireGroupRole(req, reply, groupId, 'member');
    if (!ctx) return;

    const items = await fetchAllSchedule(ctx.group.id);
    return { items };
  });

  app.post('/api/groups/:groupId/schedule', async (req, reply) => {
    const { groupId } = req.params as { groupId: string };
    const ctx = await requireGroupRole(req, reply, groupId, 'moderator');
    if (!ctx) return;

    const parsed = ScheduleItemSchema.safeParse(req.body);
    if (!parsed.success) {
      return reply.code(400).send({ error: parsed.error.issues[0]?.message || 'Невірні дані пари' });
    }
    const d = parsed.data;

    const inserted = await withGroupTx(ctx.group.id, async (client) => {
      const res = await client.query(
        `INSERT INTO schedule_items
         (group_id, day, slot_id, week_type, name, teacher, zoom_url, meet_url, teams_url, classroom_url, notes, room, is_holiday, subgroup_id, created_by)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15)
         RETURNING id, day, slot_id, week_type, name, teacher, zoom_url, meet_url, teams_url, classroom_url, notes, room, is_holiday, subgroup_id`,
        [
          ctx.group.id,
          d.day,
          d.slotId,
          d.weekType,
          d.name,
          d.teacher,
          sanitizeUrl(d.zoomUrl),
          sanitizeUrl(d.meetUrl),
          sanitizeUrl(d.teamsUrl),
          sanitizeUrl(d.classroomUrl),
          d.notes || null,
          d.room || null,
          d.isHoliday,
          d.subgroupId || null,
          ctx.user.id,
        ]
      );
      return mapScheduleRow(res.rows[0]);
    });

    const allItems = await fetchAllSchedule(ctx.group.id);
    realtimeHub.broadcast(ctx.group.id, 'schedule', allItems);
    return reply.code(201).send({ item: inserted, items: allItems });
  });

  app.patch('/api/groups/:groupId/schedule/:itemId', async (req, reply) => {
    const { groupId, itemId } = req.params as { groupId: string; itemId: string };
    const ctx = await requireGroupRole(req, reply, groupId, 'moderator');
    if (!ctx) return;

    const parsed = ScheduleItemSchema.partial().safeParse(req.body);
    if (!parsed.success) {
      return reply.code(400).send({ error: 'Невірні дані оновлення' });
    }
    const d = parsed.data;

    const updated = await withGroupTx(ctx.group.id, async (client) => {
      const existing = await client.query('SELECT * FROM schedule_items WHERE id = $1', [itemId]);
      if (existing.rows.length === 0) return null;
      const cur = existing.rows[0];

      const res = await client.query(
        `UPDATE schedule_items
         SET day = $1, slot_id = $2, week_type = $3, name = $4, teacher = $5,
             zoom_url = $6, meet_url = $7, teams_url = $8, classroom_url = $9,
             notes = $10, room = $11, is_holiday = $12, subgroup_id = $13, updated_at = now()
         WHERE id = $14
         RETURNING id, day, slot_id, week_type, name, teacher, zoom_url, meet_url, teams_url, classroom_url, notes, room, is_holiday, subgroup_id`,
        [
          d.day ?? cur.day,
          d.slotId ?? cur.slot_id,
          d.weekType ?? cur.week_type,
          d.name ?? cur.name,
          d.teacher ?? cur.teacher,
          d.zoomUrl !== undefined ? sanitizeUrl(d.zoomUrl) : cur.zoom_url,
          d.meetUrl !== undefined ? sanitizeUrl(d.meetUrl) : cur.meet_url,
          d.teamsUrl !== undefined ? sanitizeUrl(d.teamsUrl) : cur.teams_url,
          d.classroomUrl !== undefined ? sanitizeUrl(d.classroomUrl) : cur.classroom_url,
          d.notes !== undefined ? d.notes : cur.notes,
          d.room !== undefined ? d.room : cur.room,
          d.isHoliday !== undefined ? d.isHoliday : cur.is_holiday,
          d.subgroupId !== undefined ? d.subgroupId : cur.subgroup_id,
          itemId,
        ]
      );
      return mapScheduleRow(res.rows[0]);
    });

    if (!updated) {
      return reply.code(404).send({ error: 'Заняття не знайдено' });
    }

    const allItems = await fetchAllSchedule(ctx.group.id);
    realtimeHub.broadcast(ctx.group.id, 'schedule', allItems);
    return { item: updated, items: allItems };
  });

  app.delete('/api/groups/:groupId/schedule/:itemId', async (req, reply) => {
    const { groupId, itemId } = req.params as { groupId: string; itemId: string };
    const ctx = await requireGroupRole(req, reply, groupId, 'moderator');
    if (!ctx) return;

    const deleted = await withGroupTx(ctx.group.id, async (client) => {
      const res = await client.query('DELETE FROM schedule_items WHERE id = $1 RETURNING id', [itemId]);
      return res.rows.length > 0;
    });

    if (!deleted) {
      return reply.code(404).send({ error: 'Заняття не знайдено' });
    }

    const allItems = await fetchAllSchedule(ctx.group.id);
    realtimeHub.broadcast(ctx.group.id, 'schedule', allItems);
    return { success: true, items: allItems };
  });

  app.delete('/api/groups/:groupId/schedule/day/:day', async (req, reply) => {
    const { groupId, day } = req.params as { groupId: string; day: string };
    const ctx = await requireGroupRole(req, reply, groupId, 'moderator');
    if (!ctx) return;

    await withGroupTx(ctx.group.id, async (client) => {
      await client.query('DELETE FROM schedule_items WHERE day = $1', [day]);
    });

    const allItems = await fetchAllSchedule(ctx.group.id);
    realtimeHub.broadcast(ctx.group.id, 'schedule', allItems);
    return { success: true, items: allItems };
  });

  // Bulk replace/import schedule (compatible with v1 exported JSON)
  app.post('/api/groups/:groupId/schedule/import', async (req, reply) => {
    const { groupId } = req.params as { groupId: string };
    const ctx = await requireGroupRole(req, reply, groupId, 'moderator');
    if (!ctx) return;

    const rawBody = req.body as unknown;
    const rawList = Array.isArray(rawBody)
      ? rawBody
      : rawBody && typeof rawBody === 'object' && Array.isArray((rawBody as { schedule?: unknown[] }).schedule)
        ? (rawBody as { schedule: unknown[] }).schedule
        : null;

    if (!rawList || rawList.length === 0) {
      return reply.code(400).send({ error: 'Очікується непорожній масив занять або об’єкт із полем schedule' });
    }

    const validItems: z.infer<typeof ScheduleItemSchema>[] = [];
    const limited = rawList.slice(0, 300);
    for (let i = 0; i < limited.length; i++) {
      const parsed = ScheduleItemSchema.safeParse(limited[i]);
      if (!parsed.success) {
        return reply.code(400).send({
          error: `Некоректний запис розкладу #${i + 1}: ${parsed.error.issues[0]?.message || 'помилка формату'}`,
        });
      }
      validItems.push(parsed.data);
    }

    await withGroupTx(ctx.group.id, async (client) => {
      await client.query('DELETE FROM schedule_items');
      for (const d of validItems) {
        await client.query(
          `INSERT INTO schedule_items
           (group_id, day, slot_id, week_type, name, teacher, zoom_url, meet_url, teams_url, classroom_url, notes, room, is_holiday, subgroup_id, created_by)
           VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15)`,
          [
            ctx.group.id,
            d.day,
            d.slotId,
            d.weekType,
            d.name,
            d.teacher,
            sanitizeUrl(d.zoomUrl),
            sanitizeUrl(d.meetUrl),
            sanitizeUrl(d.teamsUrl),
            sanitizeUrl(d.classroomUrl),
            d.notes || null,
            d.room || null,
            d.isHoliday,
            d.subgroupId || null,
            ctx.user.id,
          ]
        );
      }
    });

    const allItems = await fetchAllSchedule(ctx.group.id);
    realtimeHub.broadcast(ctx.group.id, 'schedule', allItems);
    return { success: true, items: allItems };
  });
}
