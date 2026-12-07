import { SubjectItem, DayOfWeek, ActiveClassInfo, TimeSlot, SaturdayConfig, InstitutionType } from '../types';
import { UNIVERSITY_TIME_SLOTS } from './scheduleConstants';

const DEFAULT_ANCHOR_MONDAY = new Date(2026, 8, 7, 0, 0, 0);
export const SATURDAY_CYCLE: DayOfWeek[] = ['mon', 'tue', 'wed', 'thu', 'fri'];
export const SATURDAY_ANCHOR_DATE = new Date(2026, 9, 3, 0, 0, 0);

export function getSaturdayMappedDay(
  targetDate: Date = new Date(),
  override?: DayOfWeek | 'auto' | 'off'
): DayOfWeek | null {
  if (override && override !== 'auto') {
    if (override === 'off') return null;
    return override;
  }

  const targetMon = getMonday(targetDate);
  const anchorMon = getMonday(SATURDAY_ANCHOR_DATE);
  const msInWeek = 7 * 24 * 60 * 60 * 1000;
  const diffWeeks = Math.round((targetMon.getTime() - anchorMon.getTime()) / msInWeek);

  const cycleLen = SATURDAY_CYCLE.length;
  const index = ((diffWeeks % cycleLen) + cycleLen) % cycleLen;
  return SATURDAY_CYCLE[index];
}

export function getMappedDayUkrainianLabel(day: DayOfWeek | null | undefined): string {
  switch (day) {
    case 'mon': return 'за Понеділок';
    case 'tue': return 'за Вівторок';
    case 'wed': return 'за Середу';
    case 'thu': return 'за Четвер';
    case 'fri': return 'за П\'ятницю';
    case 'sat': return 'Власний розклад';
    default: return 'Вихідний';
  }
}

export function formatLocalDate(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export function parseLocalDate(dateStr: string): Date {
  if (!dateStr) return new Date();
  const parts = dateStr.trim().split('-').map(Number);
  if (parts.length === 3 && !isNaN(parts[0]) && !isNaN(parts[1]) && !isNaN(parts[2])) {
    return new Date(parts[0], parts[1] - 1, parts[2], 0, 0, 0, 0);
  }
  return new Date(dateStr);
}

export function getNextMonday(d: Date = new Date()): Date {
  const mon = getMonday(d);
  return new Date(mon.getTime() + 7 * 24 * 60 * 60 * 1000);
}

export function formatDayMonth(d: Date): string {
  const day = String(d.getDate()).padStart(2, '0');
  const month = String(d.getMonth() + 1).padStart(2, '0');
  return `${day}.${month}`;
}

export function getMonday(d: Date): Date {
  const date = new Date(d);
  const day = date.getDay();
  const diff = date.getDate() - day + (day === 0 ? -6 : 1);
  const monday = new Date(date.setDate(diff));
  monday.setHours(0, 0, 0, 0);
  return monday;
}

export function calculateCurrentWeekType(
  targetDate: Date = new Date(),
  anchorMonday?: Date | string | null,
  anchorType: 'num' | 'denom' = 'denom'
): 'num' | 'denom' {
  const targetMon = getMonday(targetDate);
  const anchorMon =
    typeof anchorMonday === 'string' && anchorMonday
      ? getMonday(parseLocalDate(anchorMonday))
      : anchorMonday instanceof Date
        ? getMonday(anchorMonday)
        : DEFAULT_ANCHOR_MONDAY;

  const msInWeek = 7 * 24 * 60 * 60 * 1000;
  const diffWeeks = Math.round((targetMon.getTime() - anchorMon.getTime()) / msInWeek);
  const isEvenDiff = Math.abs(diffWeeks) % 2 === 0;

  if (anchorType === 'denom') {
    return isEvenDiff ? 'denom' : 'num';
  }
  return isEvenDiff ? 'num' : 'denom';
}

export function pluralizeUk(count: number, one: string, few: string, many: string): string {
  const abs = Math.abs(count) % 100;
  const last = abs % 10;
  if (abs >= 11 && abs <= 19) return many;
  if (last === 1) return one;
  if (last >= 2 && last <= 4) return few;
  return many;
}

export function formatPairsCount(count: number, institutionType: InstitutionType = 'university'): string {
  const unit =
    institutionType === 'school'
      ? pluralizeUk(count, 'урок', 'уроки', 'уроків')
      : pluralizeUk(count, 'пара', 'пари', 'пар');
  return `${count} ${unit}`;
}

export function getWeekTypeLabel(
  weekType: 'num' | 'denom' | 'all' | string,
  institutionType: InstitutionType = 'university'
): string {
  const isNumericWeeks = institutionType === 'college';
  if (weekType === 'num') return isNumericWeeks ? '1, 3 тиждень' : 'Чисельник';
  if (weekType === 'denom') return isNumericWeeks ? '2, 4 тиждень' : 'Знаменник';
  return 'Щотижня';
}

export function getWeekTypeShortLabel(
  weekType: 'num' | 'denom' | 'all' | string,
  institutionType: InstitutionType = 'university'
): string {
  const isNumericWeeks = institutionType === 'college';
  if (weekType === 'num') return isNumericWeeks ? '1, 3' : 'Чис';
  if (weekType === 'denom') return isNumericWeeks ? '2, 4' : 'Знам';
  return 'Всі';
}

export function getDayOfWeekKey(date: Date, saturdayConfig?: SaturdayConfig): DayOfWeek | 'weekend' {
  const day = date.getDay();
  switch (day) {
    case 1: return 'mon';
    case 2: return 'tue';
    case 3: return 'wed';
    case 4: return 'thu';
    case 5: return 'fri';
    case 6: return saturdayConfig?.enabled ? 'sat' : 'weekend';
    default: return 'weekend';
  }
}

export function formatUkrainianDate(
  date: Date,
  saturdayMappedDay?: DayOfWeek | null
): { dayName: string; formattedDate: string; timeString: string } {
  const days = ['Неділя', 'Понеділок', 'Вівторок', 'Середа', 'Четвер', 'П\'ятниця', 'Субота'];
  const months = [
    'січня', 'лютого', 'березня', 'квітня', 'травня', 'червня',
    'липня', 'серпня', 'вересня', 'жовтня', 'листопада', 'грудня',
  ];

  let dayName = days[date.getDay()];
  if (date.getDay() === 6 && saturdayMappedDay && saturdayMappedDay !== 'sat') {
    dayName = `Субота (${getMappedDayUkrainianLabel(saturdayMappedDay)})`;
  }
  const formattedDate = `${date.getDate()} ${months[date.getMonth()]}`;
  const hours = String(date.getHours()).padStart(2, '0');
  const minutes = String(date.getMinutes()).padStart(2, '0');

  return { dayName, formattedDate, timeString: `${hours}:${minutes}` };
}

export function resolveEffectiveSaturdayDay(
  saturdayConfig?: SaturdayConfig,
  targetDate: Date = new Date()
): DayOfWeek | null {
  if (!saturdayConfig?.enabled) return null;
  if ((saturdayConfig.mode || 'own') === 'own') {
    return 'sat';
  }
  return getSaturdayMappedDay(targetDate, saturdayConfig.overrideDay);
}

export function getDaySchedule(
  schedule: SubjectItem[],
  day: DayOfWeek,
  activeWeek: 'num' | 'denom',
  saturdayMappedDay?: DayOfWeek | null,
  isParityEnabled = true,
  selectedSubgroupId?: string | null
): SubjectItem[] {
  const effectiveDay = day === 'sat' ? saturdayMappedDay || 'sat' : day;

  return schedule
    .filter((item) => {
      if (item.day !== effectiveDay) return false;
      if (isParityEnabled && item.weekType !== 'all' && item.weekType !== activeWeek) return false;
      if (selectedSubgroupId && selectedSubgroupId !== 'all' && item.subgroupId && item.subgroupId !== selectedSubgroupId) {
        return false;
      }
      return true;
    })
    .sort((a, b) => a.slotId - b.slotId);
}

export function getActiveClassInfo(
  schedule: SubjectItem[],
  currentDate: Date = new Date(),
  currentWeekType: 'num' | 'denom' = 'num',
  timeSlots: TimeSlot[] = UNIVERSITY_TIME_SLOTS,
  saturdayConfig?: SaturdayConfig,
  isParityEnabled = true,
  selectedSubgroupId?: string | null
): ActiveClassInfo {
  const dayKey = getDayOfWeekKey(currentDate, saturdayConfig);
  if (dayKey === 'weekend') {
    return {
      state: 'weekend',
      remainingMinutes: 0,
      remainingSeconds: 0,
      elapsedMinutes: 0,
      elapsedSeconds: 0,
      totalDurationMinutes: 0,
      progressPercent: 0,
    };
  }

  const saturdayMappedDay =
    dayKey === 'sat' ? resolveEffectiveSaturdayDay(saturdayConfig, currentDate) : null;

  if (dayKey === 'sat' && !saturdayMappedDay) {
    return {
      state: 'weekend',
      remainingMinutes: 0,
      remainingSeconds: 0,
      elapsedMinutes: 0,
      elapsedSeconds: 0,
      totalDurationMinutes: 0,
      progressPercent: 0,
    };
  }

  const todayClasses = getDaySchedule(
    schedule,
    dayKey,
    currentWeekType,
    saturdayMappedDay,
    isParityEnabled,
    selectedSubgroupId
  );

  if (todayClasses.length === 1 && todayClasses[0].isHoliday) {
    return {
      state: 'weekend',
      currentClass: todayClasses[0],
      remainingMinutes: 0,
      remainingSeconds: 0,
      elapsedMinutes: 0,
      elapsedSeconds: 0,
      totalDurationMinutes: 0,
      progressPercent: 0,
    };
  }

  const activeStudyClasses = todayClasses.filter((c) => !c.isHoliday);
  if (activeStudyClasses.length === 0) {
    return {
      state: 'after_day',
      remainingMinutes: 0,
      remainingSeconds: 0,
      elapsedMinutes: 0,
      elapsedSeconds: 0,
      totalDurationMinutes: 0,
      progressPercent: 0,
    };
  }

  const totalCurrentSeconds = currentDate.getHours() * 3600 + currentDate.getMinutes() * 60 + currentDate.getSeconds();
  const currentMinutes = totalCurrentSeconds / 60;

  const firstClass = activeStudyClasses[0];
  const firstSlot = timeSlots.find((s) => s.id === firstClass.slotId);

  if (firstSlot && currentMinutes < firstSlot.startMinutes) {
    const diffSec = firstSlot.startMinutes * 60 - totalCurrentSeconds;
    return {
      state: 'before_day',
      nextClass: firstClass,
      remainingMinutes: Math.floor(diffSec / 60),
      remainingSeconds: diffSec % 60,
      elapsedMinutes: 0,
      elapsedSeconds: 0,
      totalDurationMinutes: firstSlot.endMinutes - firstSlot.startMinutes,
      progressPercent: 0,
    };
  }

  for (const item of activeStudyClasses) {
    const slot = timeSlots.find((s) => s.id === item.slotId);
    if (!slot) continue;

    if (currentMinutes >= slot.startMinutes && currentMinutes < slot.endMinutes) {
      const classDurationSec = (slot.endMinutes - slot.startMinutes) * 60;
      const elapsedSec = totalCurrentSeconds - slot.startMinutes * 60;
      const remainingSec = Math.max(0, slot.endMinutes * 60 - totalCurrentSeconds);
      const progressPercent = Math.min(100, Math.max(0, (elapsedSec / classDurationSec) * 100));
      const nextClass = activeStudyClasses.find((c) => c.slotId > item.slotId);

      return {
        state: 'ongoing',
        currentClass: item,
        nextClass,
        remainingMinutes: Math.floor(remainingSec / 60),
        remainingSeconds: remainingSec % 60,
        elapsedMinutes: Math.floor(elapsedSec / 60),
        elapsedSeconds: elapsedSec % 60,
        totalDurationMinutes: slot.endMinutes - slot.startMinutes,
        progressPercent,
      };
    }
  }

  for (let i = 0; i < activeStudyClasses.length - 1; i++) {
    const curr = activeStudyClasses[i];
    const next = activeStudyClasses[i + 1];
    const currSlot = timeSlots.find((s) => s.id === curr.slotId);
    const nextSlot = timeSlots.find((s) => s.id === next.slotId);

    if (currSlot && nextSlot && currentMinutes >= currSlot.endMinutes && currentMinutes < nextSlot.startMinutes) {
      const breakDurationSec = (nextSlot.startMinutes - currSlot.endMinutes) * 60;
      const elapsedSec = totalCurrentSeconds - currSlot.endMinutes * 60;
      const remainingSec = Math.max(0, nextSlot.startMinutes * 60 - totalCurrentSeconds);
      const progressPercent = Math.min(100, Math.max(0, (elapsedSec / breakDurationSec) * 100));

      return {
        state: 'break',
        nextClass: next,
        remainingMinutes: Math.floor(remainingSec / 60),
        remainingSeconds: remainingSec % 60,
        elapsedMinutes: Math.floor(elapsedSec / 60),
        elapsedSeconds: elapsedSec % 60,
        totalDurationMinutes: nextSlot.startMinutes - currSlot.endMinutes,
        progressPercent,
        breakRemainingMinutes: Math.floor(remainingSec / 60),
        breakRemainingSeconds: remainingSec % 60,
      };
    }
  }

  return {
    state: 'after_day',
    remainingMinutes: 0,
    remainingSeconds: 0,
    elapsedMinutes: 0,
    elapsedSeconds: 0,
    totalDurationMinutes: 0,
    progressPercent: 100,
  };
}

export interface VideoLinkInfo {
  hasMeet: boolean;
  meetUrl?: string;
  hasZoom: boolean;
  zoomUrl?: string;
  hasTeams: boolean;
  teamsUrl?: string;
  primaryUrl?: string;
  primaryType?: 'meet' | 'zoom' | 'teams';
  hasMultiple: boolean;
  hasBoth: boolean;
  type: 'meet' | 'zoom' | 'teams' | 'none';
  url: string | null;
}

export function getVideoLinkInfo(item?: { zoomUrl?: string; meetUrl?: string; teamsUrl?: string } | null): VideoLinkInfo {
  if (!item) {
    return {
      hasMeet: false,
      hasZoom: false,
      hasTeams: false,
      hasBoth: false,
      hasMultiple: false,
      type: 'none',
      url: null,
    };
  }
  const isMeetInZoom = Boolean(item.zoomUrl && item.zoomUrl.toLowerCase().includes('meet.google.com'));
  const isTeamsInZoom = Boolean(
    item.zoomUrl &&
      (item.zoomUrl.toLowerCase().includes('teams.microsoft.com') ||
        item.zoomUrl.toLowerCase().includes('teams.live.com'))
  );

  const meetUrl = item.meetUrl?.trim() || (isMeetInZoom ? item.zoomUrl?.trim() : undefined);
  const teamsUrl = item.teamsUrl?.trim() || (isTeamsInZoom ? item.zoomUrl?.trim() : undefined);
  const zoomUrl = !isMeetInZoom && !isTeamsInZoom && item.zoomUrl?.trim() ? item.zoomUrl.trim() : undefined;

  const hasMeet = Boolean(meetUrl);
  const hasZoom = Boolean(zoomUrl);
  const hasTeams = Boolean(teamsUrl);

  const activeCount = (hasMeet ? 1 : 0) + (hasZoom ? 1 : 0) + (hasTeams ? 1 : 0);
  const hasMultiple = activeCount > 1;
  const hasBoth = hasMultiple;

  let primaryUrl: string | undefined;
  let primaryType: 'meet' | 'zoom' | 'teams' | undefined;

  if (hasTeams) {
    primaryUrl = teamsUrl;
    primaryType = 'teams';
  } else if (hasMeet) {
    primaryUrl = meetUrl;
    primaryType = 'meet';
  } else if (hasZoom) {
    primaryUrl = zoomUrl;
    primaryType = 'zoom';
  }

  return {
    hasMeet,
    meetUrl,
    hasZoom,
    zoomUrl,
    hasTeams,
    teamsUrl,
    primaryUrl,
    primaryType,
    hasMultiple,
    hasBoth,
    type: primaryType || 'none',
    url: primaryUrl || null,
  };
}
