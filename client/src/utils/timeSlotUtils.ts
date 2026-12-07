import { TimeSlot, DayOfWeek, DayTimeSlots, InstitutionType } from '../types';
import { COLLEGE_TIME_SLOTS, SCHOOL_TIME_SLOTS, UNIVERSITY_TIME_SLOTS } from './scheduleConstants';

export const DEFAULT_UNIVERSITY_TIME_SLOTS = UNIVERSITY_TIME_SLOTS;
export const DEFAULT_COLLEGE_TIME_SLOTS = COLLEGE_TIME_SLOTS;
export const DEFAULT_SCHOOL_TIME_SLOTS = SCHOOL_TIME_SLOTS;
export const DEFAULT_COLLEGE_FRIDAY_TIME_SLOTS: TimeSlot[] = [
  createTimeSlot(1, '1 пара', '08:15', '09:15'),
  createTimeSlot(2, '2 пара', '09:25', '10:25'),
  createTimeSlot(3, '3 пара', '10:35', '11:35'),
  createTimeSlot(4, '4 пара', '11:45', '12:45'),
  createTimeSlot(5, '5 пара', '12:55', '13:55'),
  createTimeSlot(6, '6 пара', '14:05', '15:05'),
];

export function shrinkSlotsToDuration(slots: TimeSlot[], durationMinutes = 60): TimeSlot[] {
  return rescheduleWithDurationAndBreak(slots, durationMinutes, 10);
}

export function timeStringToMinutes(timeStr: string): number {
  if (!timeStr) return 0;
  const parts = timeStr.trim().split(':');
  const h = parseInt(parts[0], 10) || 0;
  const m = parseInt(parts[1], 10) || 0;
  return h * 60 + m;
}

export function minutesToTimeString(minutes: number): string {
  const norm = ((minutes % 1440) + 1440) % 1440;
  const h = Math.floor(norm / 60);
  const m = norm % 60;
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
}

export function calculateDuration(start: string, end: string): number {
  const startMin = timeStringToMinutes(start);
  const endMin = timeStringToMinutes(end);
  if (endMin >= startMin) return endMin - startMin;
  return endMin + 1440 - startMin;
}

export function formatDuration(durationMinutes: number): string {
  if (durationMinutes <= 0) return '0 хв';
  const hours = Math.floor(durationMinutes / 60);
  const mins = durationMinutes % 60;
  if (hours > 0 && mins > 0) return `${durationMinutes} хв (${hours} год ${mins} хв)`;
  if (hours > 0) return `${durationMinutes} хв (${hours} год)`;
  return `${durationMinutes} хв`;
}

export function calculateEndFromDuration(start: string, durationMinutes: number): string {
  return minutesToTimeString(timeStringToMinutes(start) + durationMinutes);
}

export function createTimeSlot(id: number, label: string, start: string, end: string): TimeSlot {
  return {
    id,
    label: label.trim() || `${id} пара`,
    start,
    end,
    startMinutes: timeStringToMinutes(start),
    endMinutes: timeStringToMinutes(end),
  };
}

export function getPresetTimeSlots(institutionType: InstitutionType = 'university'): TimeSlot[] {
  if (institutionType === 'college') return COLLEGE_TIME_SLOTS;
  if (institutionType === 'school') return SCHOOL_TIME_SLOTS;
  return UNIVERSITY_TIME_SLOTS;
}

export function getTimeSlotsForDay(
  day: DayOfWeek | 'weekend' | string | null | undefined,
  baseSlots: TimeSlot[],
  daySlots?: DayTimeSlots
): TimeSlot[] {
  if (day && day !== 'weekend' && daySlots && Array.isArray(daySlots[day as DayOfWeek]) && (daySlots[day as DayOfWeek]?.length ?? 0) > 0) {
    return daySlots[day as DayOfWeek]!;
  }
  return baseSlots;
}

export function rescheduleWithDurationAndBreak(
  slots: TimeSlot[],
  durationMinutes = 80,
  breakMinutes = 10
): TimeSlot[] {
  if (!slots || slots.length === 0) return [];
  let cursor = timeStringToMinutes(slots[0].start || '08:00');
  return slots.map((s, idx) => {
    const startStr = minutesToTimeString(cursor);
    const endStr = minutesToTimeString(cursor + durationMinutes);
    const next = createTimeSlot(idx + 1, s.label, startStr, endStr);
    cursor += durationMinutes + breakMinutes;
    return next;
  });
}
