import { TimeSlot, TimezoneInfo, TimezoneOption } from '../types';
import { UNIVERSITY_TIME_SLOTS as BASE_KYIV_SLOTS } from './scheduleConstants';

export const UKRAINE_TIMEZONE = 'Europe/Kyiv';

export const POPULAR_TIMEZONES: TimezoneOption[] = [
  { timeZone: 'Europe/Kyiv', label: 'Київ (Україна) — Базовий час', city: 'Київ', country: 'Україна', flag: '🇺🇦' },
  { timeZone: 'Europe/Warsaw', label: 'Варшава (Польща)', city: 'Варшава', country: 'Польща', flag: '🇵🇱' },
  { timeZone: 'Europe/Berlin', label: 'Берлін (Німеччина)', city: 'Берлін', country: 'Німеччина', flag: '🇩🇪' },
  { timeZone: 'Europe/Prague', label: 'Прага (Чехія)', city: 'Прага', country: 'Чехія', flag: '🇨🇿' },
  { timeZone: 'Europe/Bratislava', label: 'Братислава (Словаччина)', city: 'Братислава', country: 'Словаччина', flag: '🇸🇰' },
  { timeZone: 'Europe/Vienna', label: 'Відень (Австрія)', city: 'Відень', country: 'Австрія', flag: '🇦🇹' },
  { timeZone: 'Europe/Rome', label: 'Рим (Італія)', city: 'Рим', country: 'Італія', flag: '🇮🇹' },
  { timeZone: 'Europe/Paris', label: 'Париж (Франція)', city: 'Париж', country: 'Франція', flag: '🇫🇷' },
  { timeZone: 'Europe/Madrid', label: 'Мадрид (Іспанія)', city: 'Мадрид', country: 'Іспанія', flag: '🇪🇸' },
  { timeZone: 'Europe/London', label: 'Лондон (Велика Британія)', city: 'Лондон', country: 'Велика Британія', flag: '🇬🇧' },
  { timeZone: 'Europe/Dublin', label: 'Дублін (Ірландія)', city: 'Дублін', country: 'Ірландія', flag: '🇮🇪' },
  { timeZone: 'Europe/Bucharest', label: 'Бухарест (Румунія)', city: 'Бухарест', country: 'Румунія', flag: '🇷🇴' },
  { timeZone: 'Europe/Chisinau', label: 'Кишинів (Молдова)', city: 'Кишинів', country: 'Молдова', flag: '🇲🇩' },
  { timeZone: 'Europe/Vilnius', label: 'Вільнюс (Литва)', city: 'Вільнюс', country: 'Литва', flag: '🇱🇹' },
  { timeZone: 'Europe/Riga', label: 'Рига (Латвія)', city: 'Рига', country: 'Латвія', flag: '🇱🇻' },
  { timeZone: 'Europe/Tallinn', label: 'Таллінн (Естонія)', city: 'Таллінн', country: 'Естонія', flag: '🇪🇪' },
  { timeZone: 'Asia/Tbilisi', label: 'Тбілісі (Грузія)', city: 'Тбілісі', country: 'Грузія', flag: '🇬🇪' },
  { timeZone: 'Asia/Almaty', label: 'Алмати (Казахстан)', city: 'Алмати', country: 'Казахстан', flag: '🇰🇿' },
  { timeZone: 'America/New_York', label: 'Нью-Йорк, Торонто (США / Канада)', city: 'Нью-Йорк', country: 'США/Канада', flag: '🇺🇸' },
  { timeZone: 'America/Chicago', label: 'Чикаго (США / Канада)', city: 'Чикаго', country: 'США/Канада', flag: '🇺🇸' },
  { timeZone: 'America/Denver', label: 'Денвер (США / Канада)', city: 'Денвер', country: 'США/Канада', flag: '🇺🇸' },
  { timeZone: 'America/Los_Angeles', label: 'Лос-Анджелес (США / Канада)', city: 'Лос-Анджелес', country: 'США/Канада', flag: '🇺🇸' },
  { timeZone: 'UTC', label: 'UTC (Універсальний час)', city: 'UTC', country: 'Міжнародний', flag: '🌐' },
];

export function getSystemTimezone(): string {
  try {
    const tz = Intl.DateTimeFormat().resolvedOptions().timeZone;
    if (tz && typeof tz === 'string' && tz.length > 0) return tz;
  } catch {}
  return UKRAINE_TIMEZONE;
}

export function getTimezoneOffsetMinutes(timeZone: string, date: Date = new Date()): number {
  try {
    const parts = new Intl.DateTimeFormat('en-US', {
      timeZone,
      year: 'numeric',
      month: 'numeric',
      day: 'numeric',
      hour: 'numeric',
      minute: 'numeric',
      second: 'numeric',
      hourCycle: 'h23',
    }).formatToParts(date);

    const map: Record<string, string> = {};
    for (const p of parts) map[p.type] = p.value;

    const asUtc = Date.UTC(
      parseInt(map.year, 10),
      parseInt(map.month, 10) - 1,
      parseInt(map.day, 10),
      parseInt(map.hour, 10),
      parseInt(map.minute, 10),
      parseInt(map.second, 10)
    );
    return Math.round((asUtc - date.getTime()) / 60000);
  } catch {
    return 0;
  }
}

export function getTimezoneDifferenceFromKyiv(targetTimeZone: string, date: Date = new Date()): number {
  return getTimezoneOffsetMinutes(targetTimeZone, date) - getTimezoneOffsetMinutes(UKRAINE_TIMEZONE, date);
}

export function formatTimezoneDiffLabel(diffMinutes: number): string {
  if (diffMinutes === 0) return 'однаковий з Києвом';
  const sign = diffMinutes > 0 ? '+' : '-';
  const abs = Math.abs(diffMinutes);
  const hours = Math.floor(abs / 60);
  const mins = abs % 60;
  if (mins === 0) return `${sign}${hours} год від Києва`;
  return `${sign}${hours} год ${mins} хв від Києва`;
}

export function getUtcOffsetString(timeZone: string, date: Date = new Date()): string {
  const offsetMin = getTimezoneOffsetMinutes(timeZone, date);
  const sign = offsetMin >= 0 ? '+' : '-';
  const abs = Math.abs(offsetMin);
  const hours = Math.floor(abs / 60);
  const mins = abs % 60;
  if (mins === 0) return `UTC${sign}${hours}`;
  return `UTC${sign}${hours}:${String(mins).padStart(2, '0')}`;
}

export function getDateInTimezone(date: Date, timeZone: string): Date {
  try {
    const parts = new Intl.DateTimeFormat('en-US', {
      timeZone,
      year: 'numeric',
      month: 'numeric',
      day: 'numeric',
      hour: 'numeric',
      minute: 'numeric',
      second: 'numeric',
      hourCycle: 'h23',
    }).formatToParts(date);

    const map: Record<string, string> = {};
    for (const p of parts) map[p.type] = p.value;

    return new Date(
      parseInt(map.year, 10),
      parseInt(map.month, 10) - 1,
      parseInt(map.day, 10),
      parseInt(map.hour, 10),
      parseInt(map.minute, 10),
      parseInt(map.second, 10)
    );
  } catch {
    return date;
  }
}

export function convertSlotsToTimezone(
  baseSlots: TimeSlot[] = BASE_KYIV_SLOTS,
  targetTimeZone: string,
  date: Date = new Date()
): TimeSlot[] {
  const diffMinutes = getTimezoneDifferenceFromKyiv(targetTimeZone, date);
  const norm = (m: number) => ((m % 1440) + 1440) % 1440;
  const formatMin = (m: number) => {
    const nm = norm(m);
    const h = Math.floor(nm / 60);
    const min = nm % 60;
    return `${String(h).padStart(2, '0')}:${String(min).padStart(2, '0')}`;
  };

  return baseSlots.map((slot) => {
    const startMin = slot.startMinutes + diffMinutes;
    const endMin = slot.endMinutes + diffMinutes;
    return {
      id: slot.id,
      label: slot.label,
      start: formatMin(startMin),
      end: formatMin(endMin),
      startMinutes: norm(startMin),
      endMinutes: norm(endMin),
      kyivStart: slot.start,
      kyivEnd: slot.end,
      diffMinutes,
    };
  });
}

export function getTimezoneMetadata(
  timeZone: string,
  mode: 'auto' | 'manual' = 'auto',
  systemTimeZone: string = getSystemTimezone(),
  date: Date = new Date()
): TimezoneInfo {
  const matched = POPULAR_TIMEZONES.find((t) => t.timeZone === timeZone);
  const diffMinutesFromKyiv = getTimezoneDifferenceFromKyiv(timeZone, date);
  const diffLabel = formatTimezoneDiffLabel(diffMinutesFromKyiv);
  const utcOffsetString = getUtcOffsetString(timeZone, date);

  let cityName = matched?.city || '';
  let countryName = matched?.country || '';
  const flag = matched?.flag || '🌐';

  if (!cityName) {
    const parts = timeZone.split('/');
    cityName = parts[parts.length - 1].replace(/_/g, ' ');
    countryName = parts[0] || 'Міжнародний';
  }

  return {
    timeZone,
    mode,
    systemTimeZone,
    diffMinutesFromKyiv,
    diffLabel,
    cityName,
    countryName,
    flag,
    displayLabel: `${flag} ${cityName} (${utcOffsetString})`,
    utcOffsetString,
  };
}

export function formatTimeInTimezone(date: Date, timeZone: string): { timeString: string; shortTimeString: string } {
  try {
    const d = getDateInTimezone(date, timeZone);
    const hours = String(d.getHours()).padStart(2, '0');
    const minutes = String(d.getMinutes()).padStart(2, '0');
    const seconds = String(d.getSeconds()).padStart(2, '0');
    return {
      timeString: `${hours}:${minutes}:${seconds}`,
      shortTimeString: `${hours}:${minutes}`,
    };
  } catch {
    return { timeString: '00:00:00', shortTimeString: '00:00' };
  }
}
