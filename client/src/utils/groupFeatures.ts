import { GroupFeatures } from '../types';

export type WorkspaceFeatureKey = keyof Required<GroupFeatures>;

export interface WorkspaceModuleMeta {
  key: WorkspaceFeatureKey;
  label: string;
  desc: string;
}

export const WORKSPACE_MODULES: WorkspaceModuleMeta[] = [
  {
    key: 'schedule',
    label: 'Розклад пар',
    desc: 'Тижнева сітка пар, поточна пара та таймлайн дня',
  },
  {
    key: 'links',
    label: 'Дисципліни та посилання',
    desc: 'Каталог предметів, Zoom, Meet, Teams і Classroom',
  },
  {
    key: 'announcements',
    label: 'Оголошення',
    desc: 'Стрічка важливих повідомлень від старости та модераторів',
  },
  {
    key: 'notes',
    label: 'Замітки & Контакти',
    desc: 'Спільні конспекти, файли, Wi-Fi та номери деканату',
  },
  {
    key: 'teachers',
    label: 'База викладачів',
    desc: 'Рейтинги, коментарі та контакти викладачів',
  },
  {
    key: 'marketplace',
    label: 'Студентська біржа',
    desc: 'Допомога з лабораторними та курсовими',
  },
  {
    key: 'airAlerts',
    label: 'Тривоги (Україна)',
    desc: 'Віджет повітряних тривог для вашої області',
  },
];

export function normalizeGroupFeatures(raw?: Partial<GroupFeatures> | null): Required<GroupFeatures> {
  return {
    schedule: raw?.schedule !== false,
    links: raw?.links !== false,
    announcements: raw?.announcements !== false,
    notes: raw?.notes !== false,
    teachers: raw?.teachers !== false,
    marketplace: raw?.marketplace !== false,
    airAlerts: raw?.airAlerts !== false,
  };
}
