import { DayOfWeek, TimeSlot } from '../types';

export const DAYS: { id: DayOfWeek; name: string; shortName: string; dayIndex: number }[] = [
  { id: 'mon', name: 'Понеділок', shortName: 'Пн', dayIndex: 1 },
  { id: 'tue', name: 'Вівторок', shortName: 'Вт', dayIndex: 2 },
  { id: 'wed', name: 'Середа', shortName: 'Ср', dayIndex: 3 },
  { id: 'thu', name: 'Четвер', shortName: 'Чт', dayIndex: 4 },
  { id: 'fri', name: 'П\'ятниця', shortName: 'Пт', dayIndex: 5 },
  { id: 'sat', name: 'Субота', shortName: 'Сб', dayIndex: 6 },
];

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

export const TIME_SLOTS = UNIVERSITY_TIME_SLOTS;
