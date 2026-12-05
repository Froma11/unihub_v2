import { useState, useMemo, useCallback } from 'react';
import { TimeSlot, TimezoneInfo, DayOfWeek, DayTimeSlots } from '../types';
import { UNIVERSITY_TIME_SLOTS as BASE_KYIV_SLOTS } from '../utils/scheduleConstants';
import {
  UKRAINE_TIMEZONE,
  getSystemTimezone,
  convertSlotsToTimezone,
  getTimezoneMetadata,
  getDateInTimezone,
  formatTimeInTimezone,
} from '../utils/timezoneUtils';

const TIMEZONE_MODE_KEY = 'unihub_v2_timezone_mode';
const TIMEZONE_CUSTOM_KEY = 'unihub_v2_custom_timezone';

export interface UseTimezoneReturn {
  activeTimeZone: string;
  mode: 'auto' | 'manual';
  systemTimeZone: string;
  isKyivTimezone: boolean;
  timeSlots: TimeSlot[];
  dayTimeSlots?: DayTimeSlots;
  baseKyivSlots: TimeSlot[];
  metadata: TimezoneInfo;
  kyivMetadata: TimezoneInfo;
  setTimeZone: (tz: string) => void;
  setAutoMode: () => void;
  targetEffectiveDate: Date;
  kyivDate: Date;
  currentLocalTimeStr: string;
  currentKyivTimeStr: string;
}

export function useTimezone(
  effectiveDate: Date,
  baseSlots?: TimeSlot[],
  baseDaySlots?: DayTimeSlots
): UseTimezoneReturn {
  const [systemTimeZone] = useState<string>(() => getSystemTimezone());

  const activeBaseSlots = useMemo(() => {
    return baseSlots && baseSlots.length > 0 ? baseSlots : BASE_KYIV_SLOTS;
  }, [baseSlots]);

  const [mode, setMode] = useState<'auto' | 'manual'>(() => {
    try {
      const savedMode = localStorage.getItem(TIMEZONE_MODE_KEY);
      if (savedMode === 'manual' || savedMode === 'auto') return savedMode;
    } catch {}
    return 'auto';
  });

  const [customTimeZone, setCustomTimeZone] = useState<string>(() => {
    try {
      return localStorage.getItem(TIMEZONE_CUSTOM_KEY) || '';
    } catch {
      return '';
    }
  });

  const activeTimeZone = useMemo(() => {
    if (mode === 'auto' || !customTimeZone) return systemTimeZone;
    return customTimeZone;
  }, [mode, customTimeZone, systemTimeZone]);

  const isKyivTimezone = useMemo(() => {
    return (
      activeTimeZone === UKRAINE_TIMEZONE ||
      activeTimeZone === 'Europe/Uzhgorod' ||
      activeTimeZone === 'Europe/Zaporozhye'
    );
  }, [activeTimeZone]);

  const setTimeZone = useCallback((tz: string) => {
    const trimmed = tz.trim();
    if (!trimmed) return;
    setCustomTimeZone(trimmed);
    setMode('manual');
    try {
      localStorage.setItem(TIMEZONE_MODE_KEY, 'manual');
      localStorage.setItem(TIMEZONE_CUSTOM_KEY, trimmed);
    } catch {}
  }, []);

  const setAutoMode = useCallback(() => {
    setMode('auto');
    try {
      localStorage.setItem(TIMEZONE_MODE_KEY, 'auto');
      localStorage.removeItem(TIMEZONE_CUSTOM_KEY);
    } catch {}
  }, []);

  const timeSlots = useMemo(
    () => convertSlotsToTimezone(activeBaseSlots, activeTimeZone, effectiveDate),
    [activeBaseSlots, activeTimeZone, effectiveDate]
  );

  const dayTimeSlots = useMemo(() => {
    if (!baseDaySlots) return undefined;
    const res: DayTimeSlots = {};
    for (const [day, slots] of Object.entries(baseDaySlots)) {
      if (Array.isArray(slots) && slots.length > 0) {
        res[day as DayOfWeek] = convertSlotsToTimezone(slots, activeTimeZone, effectiveDate);
      }
    }
    return res;
  }, [baseDaySlots, activeTimeZone, effectiveDate]);

  const targetEffectiveDate = useMemo(() => getDateInTimezone(effectiveDate, activeTimeZone), [effectiveDate, activeTimeZone]);
  const kyivDate = useMemo(() => getDateInTimezone(effectiveDate, UKRAINE_TIMEZONE), [effectiveDate]);

  const { timeString: currentLocalTimeStr } = useMemo(
    () => formatTimeInTimezone(effectiveDate, activeTimeZone),
    [effectiveDate, activeTimeZone]
  );
  const { timeString: currentKyivTimeStr } = useMemo(
    () => formatTimeInTimezone(effectiveDate, UKRAINE_TIMEZONE),
    [effectiveDate]
  );

  const metadata = useMemo(
    () => getTimezoneMetadata(activeTimeZone, mode, systemTimeZone, effectiveDate),
    [activeTimeZone, mode, systemTimeZone, effectiveDate]
  );
  const kyivMetadata = useMemo(
    () => getTimezoneMetadata(UKRAINE_TIMEZONE, 'manual', systemTimeZone, effectiveDate),
    [systemTimeZone, effectiveDate]
  );

  return {
    activeTimeZone,
    mode,
    systemTimeZone,
    isKyivTimezone,
    timeSlots,
    dayTimeSlots,
    baseKyivSlots: activeBaseSlots,
    metadata,
    kyivMetadata,
    setTimeZone,
    setAutoMode,
    targetEffectiveDate,
    kyivDate,
    currentLocalTimeStr,
    currentKyivTimeStr,
  };
}
