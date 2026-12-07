export type DayOfWeek = 'mon' | 'tue' | 'wed' | 'thu' | 'fri' | 'sat';

export interface ScheduleItemRecord {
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

export interface ScheduleExceptionRecord {
  id: string;
  kind: 'cancel' | 'reschedule' | 'extra';
  exception_date: string; // YYYY-MM-DD
  target_schedule_item_id: string | null;
  new_date: string | null; // YYYY-MM-DD
  slot_id: number | null;
  name: string | null;
  teacher: string | null;
  zoom_url: string | null;
  meet_url: string | null;
  teams_url: string | null;
  classroom_url: string | null;
  notes: string | null;
  room: string | null;
  subgroup_id: string | null;
  reason: string | null;
}

export interface ResolvedNotificationItem {
  key: string;
  schedule_item_id: string | null;
  exception_id: string | null;
  slot_id: number;
  name: string;
  teacher: string;
  room: string | null;
  zoom_url: string | null;
  meet_url: string | null;
  teams_url: string | null;
  subgroup_id: string | null;
  rescheduledFrom?: string | null;
}

export function resolveActiveScheduleForDate(
  dayItems: ScheduleItemRecord[],
  allItemsById: Map<string, ScheduleItemRecord>,
  exceptions: ScheduleExceptionRecord[],
  kyivDateStr: string,
  currentWeekType: 'num' | 'denom',
  parityEnabled: boolean
): ResolvedNotificationItem[] {
  const result: ResolvedNotificationItem[] = [];

  const outgoingByTargetId = new Map<string, ScheduleExceptionRecord>();
  for (const ex of exceptions) {
    if (ex.target_schedule_item_id && ex.exception_date === kyivDateStr && (ex.kind === 'cancel' || ex.kind === 'reschedule')) {
      outgoingByTargetId.set(ex.target_schedule_item_id, ex);
    }
  }

  for (const it of dayItems) {
    if (it.is_holiday) continue;
    if (parityEnabled && it.week_type !== 'all' && it.week_type !== currentWeekType) continue;

    const ex = outgoingByTargetId.get(it.id);
    if (ex) {
      if (ex.kind === 'cancel') {
        continue;
      }
      if (ex.kind === 'reschedule') {
        const destDate = ex.new_date || ex.exception_date;
        if (destDate === kyivDateStr) {
          result.push({
            key: `ex:${ex.id}`,
            schedule_item_id: null,
            exception_id: ex.id,
            slot_id: ex.slot_id ?? it.slot_id,
            name: ex.name ?? it.name,
            teacher: ex.teacher ?? it.teacher,
            room: ex.room ?? it.room,
            zoom_url: ex.zoom_url ?? it.zoom_url,
            meet_url: ex.meet_url ?? it.meet_url,
            teams_url: ex.teams_url ?? it.teams_url,
            subgroup_id: ex.subgroup_id !== undefined && ex.subgroup_id !== null ? ex.subgroup_id : it.subgroup_id,
            rescheduledFrom: null,
          });
        }
        // Regardless, original instance on exception_date is superseded
        continue;
      }
    }

    result.push({
      key: `item:${it.id}`,
      schedule_item_id: it.id,
      exception_id: null,
      slot_id: it.slot_id,
      name: it.name,
      teacher: it.teacher,
      room: it.room,
      zoom_url: it.zoom_url,
      meet_url: it.meet_url,
      teams_url: it.teams_url,
      subgroup_id: it.subgroup_id,
    });
  }

  // Incoming rescheduled items from other dates -> kyivDateStr
  for (const ex of exceptions) {
    if (ex.kind === 'reschedule' && ex.new_date === kyivDateStr && ex.exception_date !== kyivDateStr) {
      const base = ex.target_schedule_item_id ? allItemsById.get(ex.target_schedule_item_id) : undefined;
      if (!base && !ex.name) continue;
      result.push({
        key: `ex:${ex.id}`,
        schedule_item_id: null,
        exception_id: ex.id,
        slot_id: ex.slot_id ?? base?.slot_id ?? 1,
        name: ex.name ?? base?.name ?? 'Заняття',
        teacher: ex.teacher ?? base?.teacher ?? '',
        room: ex.room ?? base?.room ?? null,
        zoom_url: ex.zoom_url ?? base?.zoom_url ?? null,
        meet_url: ex.meet_url ?? base?.meet_url ?? null,
        teams_url: ex.teams_url ?? base?.teams_url ?? null,
        subgroup_id: ex.subgroup_id ?? base?.subgroup_id ?? null,
        rescheduledFrom: ex.exception_date,
      });
    } else if (ex.kind === 'extra' && ex.exception_date === kyivDateStr) {
      if (!ex.name || !ex.slot_id) continue;
      result.push({
        key: `ex:${ex.id}`,
        schedule_item_id: null,
        exception_id: ex.id,
        slot_id: ex.slot_id,
        name: ex.name,
        teacher: ex.teacher ?? '',
        room: ex.room ?? null,
        zoom_url: ex.zoom_url ?? null,
        meet_url: ex.meet_url ?? null,
        teams_url: ex.teams_url ?? null,
        subgroup_id: ex.subgroup_id ?? null,
      });
    }
  }

  return result;
}
