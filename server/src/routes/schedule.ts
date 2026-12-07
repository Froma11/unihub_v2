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

const DATE_REGEX = /^\d{4}-\d{2}-\d{2}$/;

const ScheduleExceptionSchema = z.object({
  id: z.string().uuid().optional(),
  kind: z.enum(['cancel', 'reschedule', 'extra']),
  date: z.string().regex(DATE_REGEX, 'Оберіть дату у форматі РРРР-ММ-ДД'),
  targetScheduleItemId: z.string().uuid().optional().nullable(),
  newDate: z.string().regex(DATE_REGEX, 'Оберіть нову дату у форматі РРРР-ММ-ДД').optional().nullable(),
  slotId: z.number().int().min(1).max(16).optional().nullable(),
  name: z.string().trim().min(1).max(160).optional().nullable(),
  teacher: z.string().trim().max(160).optional().nullable(),
  zoomUrl: z.string().trim().max(500).optional().nullable(),
  meetUrl: z.string().trim().max(500).optional().nullable(),
  teamsUrl: z.string().trim().max(500).optional().nullable(),
  classroomUrl: z.string().trim().max(500).optional().nullable(),
  notes: z.string().trim().max(1000).optional().nullable(),
  room: z.string().trim().max(100).optional().nullable(),
  subgroupId: z.string().trim().max(64).optional().nullable(),
  reason: z.string().trim().max(240).optional().nullable(),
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

function mapScheduleExceptionRow(r: Record<string, unknown>) {
  return {
    id: String(r.id),
    kind: r.kind as 'cancel' | 'reschedule' | 'extra',
    date: String(r.exception_date),
    targetScheduleItemId: r.target_schedule_item_id ? String(r.target_schedule_item_id) : undefined,
    newDate: r.new_date ? String(r.new_date) : undefined,
    slotId: r.slot_id !== null && r.slot_id !== undefined ? Number(r.slot_id) : undefined,
    name: r.name ? String(r.name) : undefined,
    teacher: r.teacher !== null && r.teacher !== undefined ? String(r.teacher) : undefined,
    zoomUrl: r.zoom_url ? String(r.zoom_url) : undefined,
    meetUrl: r.meet_url ? String(r.meet_url) : undefined,
    teamsUrl: r.teams_url ? String(r.teams_url) : undefined,
    classroomUrl: r.classroom_url ? String(r.classroom_url) : undefined,
    notes: r.notes !== null && r.notes !== undefined ? String(r.notes) : undefined,
    room: r.room !== null && r.room !== undefined ? String(r.room) : undefined,
    subgroupId: r.subgroup_id ? String(r.subgroup_id) : undefined,
    reason: r.reason ? String(r.reason) : undefined,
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

async function fetchAllExceptions(groupId: string) {
  return withGroupTx(groupId, async (client) => {
    const res = await client.query(
      `SELECT id, kind, TO_CHAR(exception_date, 'YYYY-MM-DD') AS exception_date,
              target_schedule_item_id, TO_CHAR(new_date, 'YYYY-MM-DD') AS new_date,
              slot_id, name, teacher, zoom_url, meet_url, teams_url, classroom_url,
              notes, room, subgroup_id, reason
       FROM schedule_exceptions
       ORDER BY exception_date ASC, slot_id ASC NULLS LAST, created_at ASC`
    );
    return res.rows.map(mapScheduleExceptionRow);
  });
}

const EXCEPTION_RETURNING = `id, kind, TO_CHAR(exception_date, 'YYYY-MM-DD') AS exception_date,
  target_schedule_item_id, TO_CHAR(new_date, 'YYYY-MM-DD') AS new_date,
  slot_id, name, teacher, zoom_url, meet_url, teams_url, classroom_url,
  notes, room, subgroup_id, reason`;

export async function scheduleRoutes(app: FastifyInstance) {
  app.get('/api/groups/:groupId/schedule', async (req, reply) => {
    const { groupId } = req.params as { groupId: string };
    const ctx = await requireGroupRole(req, reply, groupId, 'member');
    if (!ctx) return;

    const [items, exceptions] = await Promise.all([
      fetchAllSchedule(ctx.group.id),
      fetchAllExceptions(ctx.group.id),
    ]);
    return { items, exceptions };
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

    const [allItems, allExceptions] = await Promise.all([
      fetchAllSchedule(ctx.group.id),
      fetchAllExceptions(ctx.group.id),
    ]);
    realtimeHub.broadcast(ctx.group.id, 'schedule', allItems);
    realtimeHub.broadcast(ctx.group.id, 'schedule_exceptions', allExceptions);
    return { success: true, items: allItems, exceptions: allExceptions };
  });

  app.delete('/api/groups/:groupId/schedule/day/:day', async (req, reply) => {
    const { groupId, day } = req.params as { groupId: string; day: string };
    const ctx = await requireGroupRole(req, reply, groupId, 'moderator');
    if (!ctx) return;

    await withGroupTx(ctx.group.id, async (client) => {
      await client.query('DELETE FROM schedule_items WHERE day = $1', [day]);
    });

    const [allItems, allExceptions] = await Promise.all([
      fetchAllSchedule(ctx.group.id),
      fetchAllExceptions(ctx.group.id),
    ]);
    realtimeHub.broadcast(ctx.group.id, 'schedule', allItems);
    realtimeHub.broadcast(ctx.group.id, 'schedule_exceptions', allExceptions);
    return { success: true, items: allItems, exceptions: allExceptions };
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

    const [allItems, allExceptions] = await Promise.all([
      fetchAllSchedule(ctx.group.id),
      fetchAllExceptions(ctx.group.id),
    ]);
    realtimeHub.broadcast(ctx.group.id, 'schedule', allItems);
    realtimeHub.broadcast(ctx.group.id, 'schedule_exceptions', allExceptions);
    return { success: true, items: allItems, exceptions: allExceptions };
  });

  // Single-date exceptions (cancellations, reschedules, one-off extras)
  app.get('/api/groups/:groupId/schedule/exceptions', async (req, reply) => {
    const { groupId } = req.params as { groupId: string };
    const ctx = await requireGroupRole(req, reply, groupId, 'member');
    if (!ctx) return;

    const exceptions = await fetchAllExceptions(ctx.group.id);
    return { exceptions };
  });

  app.post('/api/groups/:groupId/schedule/exceptions', async (req, reply) => {
    const { groupId } = req.params as { groupId: string };
    const ctx = await requireGroupRole(req, reply, groupId, 'moderator');
    if (!ctx) return;

    const parsed = ScheduleExceptionSchema.safeParse(req.body);
    if (!parsed.success) {
      return reply.code(400).send({ error: parsed.error.issues[0]?.message || 'Невірні дані винятку' });
    }
    const d = parsed.data;

    if ((d.kind === 'cancel' || d.kind === 'reschedule') && !d.targetScheduleItemId) {
      return reply.code(400).send({ error: 'Вкажіть пару розкладу для скасування або перенесення' });
    }
    if (d.kind === 'extra' && (!d.name || !d.slotId)) {
      return reply.code(400).send({ error: 'Для разової пари вкажіть назву предмета та номер пари' });
    }

    const result = await withGroupTx(ctx.group.id, async (client) => {
      if (d.targetScheduleItemId) {
        const targetRes = await client.query<{ id: string; slot_id: number }>(
          'SELECT id, slot_id FROM schedule_items WHERE id = $1',
          [d.targetScheduleItemId]
        );
        if (targetRes.rows.length === 0) {
          return { error: 'Обрану пару не знайдено у розкладі' as const, status: 404 as const };
        }
        const effectiveNewDate = d.kind === 'reschedule' ? d.newDate || d.date : null;
        const effectiveSlot = d.kind === 'reschedule' ? d.slotId ?? targetRes.rows[0].slot_id : null;

        const upRes = await client.query(
          `INSERT INTO schedule_exceptions
           (group_id, kind, exception_date, target_schedule_item_id, new_date, slot_id, name, teacher,
            zoom_url, meet_url, teams_url, classroom_url, notes, room, subgroup_id, reason, created_by)
           VALUES ($1, $2, $3::date, $4, $5::date, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, $16, $17)
           ON CONFLICT (group_id, target_schedule_item_id, exception_date)
           WHERE target_schedule_item_id IS NOT NULL
           DO UPDATE SET
             kind = EXCLUDED.kind,
             new_date = EXCLUDED.new_date,
             slot_id = EXCLUDED.slot_id,
             name = EXCLUDED.name,
             teacher = EXCLUDED.teacher,
             zoom_url = EXCLUDED.zoom_url,
             meet_url = EXCLUDED.meet_url,
             teams_url = EXCLUDED.teams_url,
             classroom_url = EXCLUDED.classroom_url,
             notes = EXCLUDED.notes,
             room = EXCLUDED.room,
             subgroup_id = EXCLUDED.subgroup_id,
             reason = EXCLUDED.reason,
             updated_at = now()
           RETURNING ${EXCEPTION_RETURNING}`,
          [
            ctx.group.id,
            d.kind,
            d.date,
            d.targetScheduleItemId,
            effectiveNewDate,
            effectiveSlot,
            d.name || null,
            d.teacher ?? null,
            d.zoomUrl !== undefined ? sanitizeUrl(d.zoomUrl) : null,
            d.meetUrl !== undefined ? sanitizeUrl(d.meetUrl) : null,
            d.teamsUrl !== undefined ? sanitizeUrl(d.teamsUrl) : null,
            d.classroomUrl !== undefined ? sanitizeUrl(d.classroomUrl) : null,
            d.notes ?? null,
            d.room ?? null,
            d.subgroupId ?? null,
            d.reason ?? null,
            ctx.user.id,
          ]
        );
        return { row: mapScheduleExceptionRow(upRes.rows[0]) };
      }

      if (d.id) {
        const updRes = await client.query(
          `UPDATE schedule_exceptions
           SET exception_date = $1::date, slot_id = $2, name = $3, teacher = $4,
               zoom_url = $5, meet_url = $6, teams_url = $7, classroom_url = $8,
               notes = $9, room = $10, subgroup_id = $11, reason = $12, updated_at = now()
           WHERE id = $13 AND kind = 'extra'
           RETURNING ${EXCEPTION_RETURNING}`,
          [
            d.date,
            d.slotId,
            d.name,
            d.teacher ?? '',
            sanitizeUrl(d.zoomUrl),
            sanitizeUrl(d.meetUrl),
            sanitizeUrl(d.teamsUrl),
            sanitizeUrl(d.classroomUrl),
            d.notes ?? null,
            d.room ?? null,
            d.subgroupId ?? null,
            d.reason ?? null,
            d.id,
          ]
        );
        if (updRes.rows.length > 0) {
          return { row: mapScheduleExceptionRow(updRes.rows[0]) };
        }
      }

      const insRes = await client.query(
        `INSERT INTO schedule_exceptions
         (group_id, kind, exception_date, target_schedule_item_id, new_date, slot_id, name, teacher,
          zoom_url, meet_url, teams_url, classroom_url, notes, room, subgroup_id, reason, created_by)
         VALUES ($1, 'extra', $2::date, NULL, NULL, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14)
         RETURNING ${EXCEPTION_RETURNING}`,
        [
          ctx.group.id,
          d.date,
          d.slotId,
          d.name,
          d.teacher ?? '',
          sanitizeUrl(d.zoomUrl),
          sanitizeUrl(d.meetUrl),
          sanitizeUrl(d.teamsUrl),
          sanitizeUrl(d.classroomUrl),
          d.notes ?? null,
          d.room ?? null,
          d.subgroupId ?? null,
          d.reason ?? null,
          ctx.user.id,
        ]
      );
      return { row: mapScheduleExceptionRow(insRes.rows[0]) };
    });

    if ('error' in result) {
      return reply.code(result.status || 400).send({ error: result.error });
    }

    const allExceptions = await fetchAllExceptions(ctx.group.id);
    realtimeHub.broadcast(ctx.group.id, 'schedule_exceptions', allExceptions);
    return reply.code(201).send({ exception: result.row, exceptions: allExceptions });
  });

  app.delete('/api/groups/:groupId/schedule/exceptions/:exceptionId', async (req, reply) => {
    const { groupId, exceptionId } = req.params as { groupId: string; exceptionId: string };
    const ctx = await requireGroupRole(req, reply, groupId, 'moderator');
    if (!ctx) return;

    if (!z.string().uuid().safeParse(exceptionId).success) {
      return reply.code(400).send({ error: 'Невірний ID винятку' });
    }

    const deleted = await withGroupTx(ctx.group.id, async (client) => {
      const res = await client.query('DELETE FROM schedule_exceptions WHERE id = $1 RETURNING id', [exceptionId]);
      return res.rows.length > 0;
    });

    if (!deleted) {
      return reply.code(404).send({ error: 'Зміну розкладу не знайдено' });
    }

    const allExceptions = await fetchAllExceptions(ctx.group.id);
    realtimeHub.broadcast(ctx.group.id, 'schedule_exceptions', allExceptions);
    return { success: true, exceptions: allExceptions };
  });
}
