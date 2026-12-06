export interface TimeSlot {
  id: number;
  label: string;
  start: string;
  end: string;
  startMinutes: number;
  endMinutes: number;
}

export interface GroupSubgroup {
  id: string;
  name: string;
  shortName?: string;
}

export interface GroupFeatures {
  schedule: boolean;
  links: boolean;
  announcements: boolean;
  teachers: boolean;
  marketplace: boolean;
  notes: boolean;
  airAlerts: boolean;
}

export type AcademicPeriodMode = 'study' | 'session' | 'vacation';

export interface GroupSettings {
  timeSlots: TimeSlot[];
  dayTimeSlots: Record<string, TimeSlot[]>;
  parityEnabled: boolean;
  anchorMonday: string | null;
  anchorWeekType: 'num' | 'denom';
  academicMode?: AcademicPeriodMode;
  saturdayConfig: {
    enabled: boolean;
    mode?: 'own' | 'duplicate';
    overrideDay: 'auto' | 'off' | 'mon' | 'tue' | 'wed' | 'thu' | 'fri';
  };
  discordUrl: string;
  alertRegion: string;
  alertDistrict?: string;
  notesPolicy: 'all' | 'moderators';
  features: GroupFeatures;
  subgroups: GroupSubgroup[];
  disciplines: Array<Record<string, unknown>>;
}

function slot(id: number, label: string, start: string, end: string): TimeSlot {
  const [sh, sm] = start.split(':').map(Number);
  const [eh, em] = end.split(':').map(Number);
  return {
    id,
    label,
    start,
    end,
    startMinutes: sh * 60 + sm,
    endMinutes: eh * 60 + em,
  };
}

export const UNIVERSITY_TIME_SLOTS: TimeSlot[] = [
  slot(1, '1 пара', '08:00', '09:20'),
  slot(2, '2 пара', '09:30', '10:50'),
  slot(3, '3 пара', '11:00', '12:20'),
  slot(4, '4 пара', '13:00', '14:20'),
  slot(5, '5 пара', '14:30', '15:50'),
];

export const COLLEGE_TIME_SLOTS: TimeSlot[] = [
  slot(1, '1 пара', '08:15', '09:35'),
  slot(2, '2 пара', '09:45', '11:05'),
  slot(3, '3 пара', '11:35', '12:55'),
  slot(4, '4 пара', '13:05', '14:25'),
  slot(5, '5 пара', '14:35', '15:55'),
];

export const SCHOOL_TIME_SLOTS: TimeSlot[] = [
  slot(1, '1 урок', '08:30', '09:15'),
  slot(2, '2 урок', '09:25', '10:10'),
  slot(3, '3 урок', '10:30', '11:15'),
  slot(4, '4 урок', '11:35', '12:20'),
  slot(5, '5 урок', '12:30', '13:15'),
  slot(6, '6 урок', '13:25', '14:10'),
];

export function buildDefaultGroupSettings(
  institutionType: 'university' | 'college' | 'school' | 'custom',
  overrides?: Partial<GroupSettings>
): GroupSettings {
  const baseSlots =
    institutionType === 'college'
      ? COLLEGE_TIME_SLOTS
      : institutionType === 'school'
        ? SCHOOL_TIME_SLOTS
        : UNIVERSITY_TIME_SLOTS;

  const base: GroupSettings = {
    timeSlots: baseSlots,
    dayTimeSlots: {},
    parityEnabled: institutionType === 'university',
    anchorMonday: null,
    anchorWeekType: 'denom',
    academicMode: 'study',
    saturdayConfig: {
      enabled: false,
      mode: 'own',
      overrideDay: 'auto',
    },
    discordUrl: '',
    alertRegion: 'м. Київ',
    alertDistrict: '',
    notesPolicy: 'all',
    features: {
      schedule: true,
      links: true,
      announcements: true,
      teachers: institutionType !== 'school',
      marketplace: institutionType === 'university' || institutionType === 'college',
      notes: true,
      airAlerts: true,
    },
    subgroups: [],
    disciplines: [],
  };

  return {
    ...base,
    ...overrides,
    features: { ...base.features, ...(overrides?.features || {}) },
    saturdayConfig: { ...base.saturdayConfig, ...(overrides?.saturdayConfig || {}) },
  };
}
