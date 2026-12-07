import { useState, useEffect, useRef, useCallback } from 'react';
import {
  AcademicPeriodMode,
  DayOfWeek,
  NotificationSettings,
  ActiveToastNotification,
  TimeSlot,
  SaturdayConfig,
  SubjectItem,
} from '../types';
import { UNIVERSITY_TIME_SLOTS } from '../utils/scheduleConstants';
import { getDayOfWeekKey, getDaySchedule } from '../utils/scheduleUtils';

const STORAGE_KEY = 'unihub_v2_notification_settings';

const DEFAULT_SETTINGS: NotificationSettings = {
  enabled: true,
  leadMinutes: 10,
  soundEnabled: true,
  browserNotificationEnabled: true,
};

let lastChimeTime = 0;

export function playNotificationChime() {
  const now = Date.now();
  if (now - lastChimeTime < 1500) return;
  lastChimeTime = now;

  try {
    const AudioContextClass =
      window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioContextClass) return;
    const ctx = new AudioContextClass();

    const tones = [
      { freq: 659.25, time: 0, duration: 0.25 },
      { freq: 830.61, time: 0.12, duration: 0.3 },
      { freq: 987.77, time: 0.24, duration: 0.45 },
    ];

    tones.forEach(({ freq, time, duration }) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, ctx.currentTime + time);
      gain.gain.setValueAtTime(0, ctx.currentTime + time);
      gain.gain.linearRampToValueAtTime(0.2, ctx.currentTime + time + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + time + duration);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(ctx.currentTime + time);
      osc.stop(ctx.currentTime + time + duration + 0.05);
    });
  } catch {}
}

export function useClassNotifications(
  schedule: SubjectItem[],
  effectiveDate: Date,
  currentWeekType: 'num' | 'denom',
  timeSlots: TimeSlot[] = UNIVERSITY_TIME_SLOTS,
  saturdayConfig?: SaturdayConfig,
  saturdayMappedDay?: DayOfWeek | null,
  isParityEnabled = true,
  selectedSubgroupId?: string | null,
  academicMode: AcademicPeriodMode = 'study'
) {
  const [settings, setSettings] = useState<NotificationSettings>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      if (saved) return { ...DEFAULT_SETTINGS, ...JSON.parse(saved) };
    } catch {}
    return DEFAULT_SETTINGS;
  });

  const [permission, setPermission] = useState<NotificationPermission | 'unsupported'>(() => {
    if (typeof window === 'undefined' || !('Notification' in window)) return 'unsupported';
    return Notification.permission;
  });

  const [activeToast, setActiveToast] = useState<ActiveToastNotification | null>(null);
  const notifiedKeysRef = useRef<Set<string>>(new Set());
  const toastTimerRef = useRef<number | null>(null);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(settings));
    } catch {}
  }, [settings]);

  const requestPermission = useCallback(async () => {
    if (typeof window === 'undefined' || !('Notification' in window)) {
      alert('Ваш браузер не підтримує системні веб-сповіщення.');
      return 'unsupported';
    }
    try {
      const res = await Notification.requestPermission();
      setPermission(res);
      if (res === 'granted') {
        new Notification('UniHub: Сповіщення увімкнено!', {
          body: `Ви отримуватимете нагадування за ${settings.leadMinutes} хв до початку кожної пари.`,
          icon: '/favicon.ico',
        });
      }
      return res;
    } catch {
      return 'denied';
    }
  }, [settings.leadMinutes]);

  const triggerNotification = useCallback(
    (subject: SubjectItem, slot: TimeSlot, leadMinutes: number, isTest = false) => {
      if (settings.soundEnabled) playNotificationChime();

      const title = isTest
        ? `Тестове сповіщення: ${leadMinutes} хв до пари!`
        : `Через ${leadMinutes} хв розпочнеться пара!`;
      const bodyText = `${subject.name}\n${slot.label} (${slot.start} – ${slot.end})${subject.teacher ? ' • ' + subject.teacher : ''}`;

      if (settings.browserNotificationEnabled && permission === 'granted' && typeof window !== 'undefined' && 'Notification' in window) {
        try {
          const notif = new Notification(title, {
            body: bodyText,
            icon: '/favicon.ico',
            tag: `unihub-slot-${slot.id}-${leadMinutes}`,
          });
          notif.onclick = () => {
            window.focus();
            const targetUrl = subject.teamsUrl || subject.meetUrl || subject.zoomUrl || subject.classroomUrl;
            if (targetUrl) {
              try {
                const parsed = new URL(targetUrl, window.location.href);
                if (parsed.protocol === 'http:' || parsed.protocol === 'https:') {
                  window.open(parsed.href, '_blank', 'noopener,noreferrer');
                }
              } catch {}
            }
          };
        } catch {}
      }

      setActiveToast({
        id: 'toast-' + Date.now(),
        title,
        subjectName: subject.name,
        teacher: subject.teacher,
        slotLabel: slot.label,
        timeRange: `${slot.start} – ${slot.end}`,
        zoomUrl: subject.zoomUrl,
        meetUrl: subject.meetUrl,
        teamsUrl: subject.teamsUrl,
        classroomUrl: subject.classroomUrl,
        leadMinutes,
      });

      if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
      toastTimerRef.current = window.setTimeout(() => setActiveToast(null), 15_000);
    },
    [settings.soundEnabled, settings.browserNotificationEnabled, permission]
  );

  const testNotification = useCallback(() => {
    const dummySlot = timeSlots[0] || UNIVERSITY_TIME_SLOTS[0];
    const dummySubject: SubjectItem = {
      id: 'test-subject',
      day: 'mon',
      slotId: dummySlot.id,
      weekType: 'all',
      name: 'Демонстраційна пара (Тест)',
      teacher: 'Викладач',
      zoomUrl: 'https://zoom.us',
    };
    triggerNotification(dummySubject, dummySlot, settings.leadMinutes, true);
  }, [triggerNotification, settings.leadMinutes, timeSlots]);

  useEffect(() => {
    if (!settings.enabled || academicMode === 'vacation') return;
    const dayKey = getDayOfWeekKey(effectiveDate, saturdayConfig);
    if (dayKey === 'weekend') return;

    const currentMinutes = effectiveDate.getHours() * 60 + effectiveDate.getMinutes();
    const dateStr = `${effectiveDate.getFullYear()}-${String(effectiveDate.getMonth() + 1).padStart(2, '0')}-${String(effectiveDate.getDate()).padStart(2, '0')}`;

    const todayClasses = getDaySchedule(
      schedule,
      dayKey,
      currentWeekType,
      saturdayMappedDay,
      isParityEnabled,
      selectedSubgroupId
    ).filter((item) => !item.isHoliday);

    const slotsMap = new Map<number, SubjectItem[]>();
    for (const item of todayClasses) {
      const list = slotsMap.get(item.slotId) || [];
      list.push(item);
      slotsMap.set(item.slotId, list);
    }

    slotsMap.forEach((itemsInSlot, slotId) => {
      const slot = timeSlots.find((s) => s.id === slotId);
      if (!slot) return;
      const diff = slot.startMinutes - currentMinutes;
      if (diff >= Math.max(0, settings.leadMinutes - 1) && diff <= settings.leadMinutes) {
        const slotKey = `${dateStr}-slot-${slot.id}-${settings.leadMinutes}`;
        if (!notifiedKeysRef.current.has(slotKey)) {
          notifiedKeysRef.current.add(slotKey);
          const match =
            selectedSubgroupId && selectedSubgroupId !== 'all'
              ? itemsInSlot.find((it) => it.subgroupId === selectedSubgroupId)
              : undefined;
          triggerNotification(match || itemsInSlot[0], slot, settings.leadMinutes);
        }
      }
    });
  }, [effectiveDate, schedule, currentWeekType, timeSlots, settings, triggerNotification, saturdayConfig, saturdayMappedDay, isParityEnabled, selectedSubgroupId, academicMode]);

  const updateSettings = (updates: Partial<NotificationSettings>) => {
    setSettings((prev) => ({ ...prev, ...updates }));
  };

  const dismissToast = () => {
    if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    setActiveToast(null);
  };

  return {
    settings,
    updateSettings,
    permission,
    requestPermission,
    activeToast,
    dismissToast,
    testNotification,
  };
}
