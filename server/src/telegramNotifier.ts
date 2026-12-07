import { config, hasTelegramAuth } from './config.js';
import { query, withGroupTx } from './db.js';
import { GroupSettings, TimeSlot } from './defaults.js';
import {
  resolveActiveScheduleForDate,
  ScheduleExceptionRecord,
  ScheduleItemRecord,
} from './scheduleResolver.js';

type DayOfWeek = 'mon' | 'tue' | 'wed' | 'thu' | 'fri' | 'sat';

const KYIV_TIMEZONE = 'Europe/Kyiv';
const SATURDAY_CYCLE: DayOfWeek[] = ['mon', 'tue', 'wed', 'thu', 'fri'];
const DEFAULT_ANCHOR_MONDAY_UTC = Date.UTC(2026, 8, 7);
const SATURDAY_ANCHOR_MONDAY_UTC = Date.UTC(2026, 8, 28); // Monday of week containing 2026-10-03

export interface KyivMomentEvaluation {
  kyivDateStr: string;
  nowMinutes: number;
  effectiveDay: DayOfWeek | null;
  currentWeekType: 'num' | 'denom';
  activeSlots: TimeSlot[];
}

function getKyivParts(now: Date): {
  year: number;
  month: number;
  day: number;
  weekday: number; // 0=Sun..6=Sat
  hour: number;
  minute: number;
} {
  const fmt = new Intl.DateTimeFormat('en-GB', {
    timeZone: KYIV_TIMEZONE,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    weekday: 'short',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  });
  const parts = fmt.formatToParts(now);
  const map = new Map<string, string>();
  for (const p of parts) {
    map.set(p.type, p.value);
  }
  const wkStr = map.get('weekday') || 'Mon';
  const wkMap: Record<string, number> = {
    Sun: 0,
    Mon: 1,
    Tue: 2,
    Wed: 3,
    Thu: 4,
    Fri: 5,
    Sat: 6,
  };
  const hourRaw = Number(map.get('hour') || 0);
  return {
    year: Number(map.get('year') || 2026),
    month: Number(map.get('month') || 1),
    day: Number(map.get('day') || 1),
    weekday: wkMap[wkStr] ?? 1,
    hour: hourRaw === 24 ? 0 : hourRaw,
    minute: Number(map.get('minute') || 0),
  };
}

function getMondayUtcMs(year: number, month: number, day: number, weekday: number): number {
  const diff = weekday === 0 ? -6 : 1 - weekday;
  return Date.UTC(year, month - 1, day + diff);
}

function parseAnchorMondayUtcMs(anchorMonday?: string | null): number {
  if (!anchorMonday) return DEFAULT_ANCHOR_MONDAY_UTC;
  const parts = anchorMonday.trim().split('-').map(Number);
  if (parts.length !== 3 || parts.some((n) => !Number.isFinite(n))) {
    return DEFAULT_ANCHOR_MONDAY_UTC;
  }
  const d = new Date(Date.UTC(parts[0], parts[1] - 1, parts[2]));
  const wk = d.getUTCDay();
  const diff = wk === 0 ? -6 : 1 - wk;
  return Date.UTC(parts[0], parts[1] - 1, parts[2] + diff);
}

export function evaluateKyivScheduleMoment(now: Date, settings: Partial<GroupSettings>): KyivMomentEvaluation {
  const kyiv = getKyivParts(now);
  const kyivDateStr = `${kyiv.year}-${String(kyiv.month).padStart(2, '0')}-${String(kyiv.day).padStart(2, '0')}`;
  const nowMinutes = kyiv.hour * 60 + kyiv.minute;

  const targetMondayUtc = getMondayUtcMs(kyiv.year, kyiv.month, kyiv.day, kyiv.weekday);
  const anchorMondayUtc = parseAnchorMondayUtcMs(settings.anchorMonday);
  const msInWeek = 7 * 24 * 60 * 60 * 1000;
  const diffWeeks = Math.round((targetMondayUtc - anchorMondayUtc) / msInWeek);
  const isEvenDiff = Math.abs(diffWeeks) % 2 === 0;
  const anchorType = settings.anchorWeekType === 'num' ? 'num' : 'denom';
  const currentWeekType: 'num' | 'denom' =
    anchorType === 'denom' ? (isEvenDiff ? 'denom' : 'num') : isEvenDiff ? 'num' : 'denom';

  const dayMap: Record<number, DayOfWeek | undefined> = {
    1: 'mon',
    2: 'tue',
    3: 'wed',
    4: 'thu',
    5: 'fri',
  };

  let effectiveDay: DayOfWeek | null = dayMap[kyiv.weekday] ?? null;
  if (kyiv.weekday === 6 && settings.saturdayConfig?.enabled) {
    const mode = settings.saturdayConfig.mode || 'own';
    if (mode === 'own') {
      effectiveDay = 'sat';
    } else {
      const ov = settings.saturdayConfig.overrideDay;
      if (ov && ov !== 'auto') {
        effectiveDay = ov === 'off' ? null : (ov as DayOfWeek);
      } else {
        const satDiffWeeks = Math.round((targetMondayUtc - SATURDAY_ANCHOR_MONDAY_UTC) / msInWeek);
        const idx = ((satDiffWeeks % SATURDAY_CYCLE.length) + SATURDAY_CYCLE.length) % SATURDAY_CYCLE.length;
        effectiveDay = SATURDAY_CYCLE[idx];
      }
    }
  }

  const baseSlots = Array.isArray(settings.timeSlots) ? settings.timeSlots : [];
  const dayCustomSlots =
    effectiveDay && settings.dayTimeSlots && Array.isArray(settings.dayTimeSlots[effectiveDay])
      ? settings.dayTimeSlots[effectiveDay]
      : null;

  return {
    kyivDateStr,
    nowMinutes,
    effectiveDay,
    currentWeekType,
    activeSlots: dayCustomSlots && dayCustomSlots.length > 0 ? dayCustomSlots : baseSlots,
  };
}

function escapeHtml(input: string): string {
  return input
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

export async function sendTelegramBotMessage(
  telegramId: string,
  htmlText: string
): Promise<{ ok: boolean; error?: string }> {
  if (!hasTelegramAuth || !telegramId) {
    return { ok: false, error: 'Telegram-бот не налаштований на сервері' };
  }
  try {
    const res = await fetch(`https://api.telegram.org/bot${config.telegramBotToken}/sendMessage`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        chat_id: telegramId,
        text: htmlText,
        parse_mode: 'HTML',
        disable_web_page_preview: true,
      }),
      signal: AbortSignal.timeout(6000),
    });
    const json = (await res.json().catch(() => ({}))) as { ok?: boolean; description?: string; error_code?: number };
    if (!res.ok || !json.ok) {
      const desc = String(json.description || '');
      if (res.status === 403 || /blocked|initiate|not found/i.test(desc)) {
        const botTag = config.telegramBotUsername ? `@${config.telegramBotUsername}` : 'бота';
        return {
          ok: false,
          error: `Відкрийте ${botTag} у Telegram і натисніть /start, щоб дозволити надсилання повідомлень`,
        };
      }
      return { ok: false, error: desc || `Telegram API HTTP ${res.status}` };
    }
    return { ok: true };
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : 'Помилка Telegram API' };
  }
}

interface SubscribedMemberRow {
  group_id: string;
  group_slug: string;
  group_name: string;
  group_settings: Partial<GroupSettings>;
  user_id: string;
  telegram_id: string;
  lead_minutes: number;
  selected_subgroup_id: string | null;
}

interface ScheduleRow {
  id: string;
  slot_id: number;
  week_type: 'all' | 'num' | 'denom';
  name: string;
  teacher: string;
  room: string | null;
  zoom_url: string | null;
  meet_url: string | null;
  teams_url: string | null;
  subgroup_id: string | null;
  is_holiday: boolean;
}

let tickInFlight = false;

async function runNotificationTick(): Promise<void> {
  if (!hasTelegramAuth || tickInFlight) return;
  tickInFlight = true;
  try {
    const subRes = await query<SubscribedMemberRow>(
      `SELECT g.id AS group_id, g.slug AS group_slug, g.name AS group_name, g.settings AS group_settings,
              u.id AS user_id, u.telegram_id,
              GREATEST(1, LEAST(120, COALESCE((u.telegram_notifications->>'leadMinutes')::int, 10))) AS lead_minutes,
              gm.selected_subgroup_id
       FROM users u
       JOIN group_members gm ON gm.user_id = u.id
       JOIN groups g ON g.id = gm.group_id
       WHERE u.telegram_id IS NOT NULL
         AND COALESCE((u.telegram_notifications->>'enabled')::boolean, false) = true
         AND g.deleted_at IS NULL
         AND COALESCE(g.settings->'features'->>'schedule', 'true') <> 'false'`
    );

    if (subRes.rows.length === 0) return;

    const byGroup = new Map<string, SubscribedMemberRow[]>();
    for (const row of subRes.rows) {
      const list = byGroup.get(row.group_id) || [];
      list.push(row);
      byGroup.set(row.group_id, list);
    }

    const now = new Date();

    for (const [groupId, members] of byGroup.entries()) {
      const sample = members[0];
      const settings = sample.group_settings || {};
      if (settings.academicMode === 'vacation') continue;
      const evalRes = evaluateKyivScheduleMoment(now, settings);
      const effectiveSlots =
        evalRes.activeSlots.length > 0
          ? evalRes.activeSlots
          : Array.isArray(settings.timeSlots)
            ? settings.timeSlots
            : [];
      if (effectiveSlots.length === 0) continue;

      const parityEnabled = settings.parityEnabled !== false;
      const slotMap = new Map<number, TimeSlot>();
      for (const s of effectiveSlots) {
        slotMap.set(Number(s.id), s);
      }

      const { allItems, exceptions } = await withGroupTx(groupId, async (client) => {
        const itemsRes = await client.query<ScheduleRow>(
          `SELECT id, slot_id, week_type, name, teacher, room, zoom_url, meet_url, teams_url, subgroup_id, is_holiday, day
           FROM schedule_items
           WHERE is_holiday = false`
        );
        const exRes = await client.query<ScheduleExceptionRecord>(
          `SELECT id, kind, TO_CHAR(exception_date, 'YYYY-MM-DD') AS exception_date,
                  target_schedule_item_id, TO_CHAR(new_date, 'YYYY-MM-DD') AS new_date,
                  slot_id, name, teacher, zoom_url, meet_url, teams_url, classroom_url,
                  notes, room, subgroup_id, reason
           FROM schedule_exceptions
           WHERE exception_date = $1::date OR new_date = $1::date`,
          [evalRes.kyivDateStr]
        );
        return {
          allItems: itemsRes.rows as Array<ScheduleRow & { day: DayOfWeek }>,
          exceptions: exRes.rows,
        };
      });

      const allItemsById = new Map<string, ScheduleItemRecord>();
      for (const it of allItems) {
        allItemsById.set(it.id, it);
      }
      const dayItems = evalRes.effectiveDay ? allItems.filter((it) => it.day === evalRes.effectiveDay) : [];

      const activeItems = resolveActiveScheduleForDate(
        dayItems,
        allItemsById,
        exceptions,
        evalRes.kyivDateStr,
        evalRes.currentWeekType,
        parityEnabled
      );
      if (activeItems.length === 0) continue;

      for (const member of members) {
        for (const item of activeItems) {
          if (member.selected_subgroup_id && item.subgroup_id && item.subgroup_id !== member.selected_subgroup_id) {
            continue;
          }
          const slot = slotMap.get(Number(item.slot_id));
          if (!slot) continue;

          const minutesUntilStart = slot.startMinutes - evalRes.nowMinutes;
          const lead = Number(member.lead_minutes) || 10;
          // Trigger in a small [lead - 2, lead] minute window before class start
          if (minutesUntilStart > lead || minutesUntilStart < Math.max(0, lead - 2)) {
            continue;
          }

          const alreadySent = await withGroupTx(groupId, async (client) => {
            if (item.exception_id) {
              const existing = await client.query<{ id: string }>(
                `SELECT id FROM telegram_notification_log
                 WHERE user_id = $1 AND exception_id = $2 AND notify_date = $3::date AND lead_minutes = $4
                 LIMIT 1`,
                [member.user_id, item.exception_id, evalRes.kyivDateStr, lead]
              );
              return existing.rows.length > 0;
            }
            const existing = await client.query<{ id: string }>(
              `SELECT id FROM telegram_notification_log
               WHERE user_id = $1 AND schedule_item_id = $2 AND notify_date = $3::date AND lead_minutes = $4
               LIMIT 1`,
              [member.user_id, item.schedule_item_id, evalRes.kyivDateStr, lead]
            );
            return existing.rows.length > 0;
          });

          if (alreadySent) continue;

          const videoLinks: string[] = [];
          if (item.zoom_url) videoLinks.push(`<a href="${escapeHtml(item.zoom_url)}">Zoom</a>`);
          if (item.meet_url) videoLinks.push(`<a href="${escapeHtml(item.meet_url)}">Google Meet</a>`);
          if (item.teams_url) videoLinks.push(`<a href="${escapeHtml(item.teams_url)}">Teams</a>`);

          const lines = [
            `⏰ <b>Через ${minutesUntilStart <= 0 ? 'кілька секунд' : `${minutesUntilStart} хв`} почнеться пара!</b>`,
            ``,
            `📚 <b>${escapeHtml(item.name)}</b>`,
            `🕒 ${escapeHtml(slot.label)} (${escapeHtml(slot.start)} – ${escapeHtml(slot.end)}) • ${escapeHtml(member.group_name)}`,
          ];
          if (item.rescheduledFrom) lines.push(`📅 Перенесено з ${escapeHtml(item.rescheduledFrom)}`);
          if (item.teacher) lines.push(`👤 ${escapeHtml(item.teacher)}`);
          if (item.room) lines.push(`🏫 ${escapeHtml(item.room)}`);
          if (videoLinks.length > 0) lines.push(`🔗 ${videoLinks.join(' • ')}`);
          lines.push(`🌐 <a href="${escapeHtml(`${config.appUrl}/g/${member.group_slug}`)}">Відкрити UniHub</a>`);

          const sendRes = await sendTelegramBotMessage(member.telegram_id, lines.join('\n'));
          if (sendRes.ok) {
            await withGroupTx(groupId, async (client) => {
              if (item.exception_id) {
                await client.query(
                  `INSERT INTO telegram_notification_log (group_id, user_id, schedule_item_id, exception_id, notify_date, lead_minutes)
                   VALUES ($1, $2, NULL, $3, $4::date, $5)
                   ON CONFLICT (user_id, exception_id, notify_date, lead_minutes) WHERE exception_id IS NOT NULL DO NOTHING`,
                  [groupId, member.user_id, item.exception_id, evalRes.kyivDateStr, lead]
                );
              } else {
                await client.query(
                  `INSERT INTO telegram_notification_log (group_id, user_id, schedule_item_id, notify_date, lead_minutes)
                   VALUES ($1, $2, $3, $4::date, $5)
                   ON CONFLICT (user_id, schedule_item_id, notify_date, lead_minutes) DO NOTHING`,
                  [groupId, member.user_id, item.schedule_item_id, evalRes.kyivDateStr, lead]
                );
              }
            }).catch(() => {});
          }
        }
      }
    }
  } catch (err) {
    console.error('Telegram notification tick error:', err);
  } finally {
    tickInFlight = false;
  }
}

export function startTelegramNotificationsLoop(): NodeJS.Timeout | null {
  if (!hasTelegramAuth) return null;
  const initialDelay = setTimeout(() => {
    void runNotificationTick();
  }, 5000);
  initialDelay.unref();

  return setInterval(() => {
    void runNotificationTick();
  }, 30_000);
}
