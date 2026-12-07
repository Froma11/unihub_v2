import { describe, expect, it, vi } from 'vitest';

vi.hoisted(() => {
  process.env.DATABASE_URL = process.env.DATABASE_URL || 'postgresql://test:test@127.0.0.1:5432/test';
  process.env.SESSION_SECRET = process.env.SESSION_SECRET || 'test_session_secret_0123456789abcdef';
});

import { hashPassword, verifyPassword, generateInviteCode, slugifyGroupName } from '../src/auth/crypto.js';
import { hasMinRole } from '../src/auth/rbac.js';
import { evaluateCachedRegionStatus, parseUbillingAlertsPayload } from '../src/alerts.js';
import { buildDefaultGroupSettings } from '../src/defaults.js';
import { resolveInlineMimeType } from '../src/uploads.js';
import { evaluateKyivScheduleMoment } from '../src/telegramNotifier.js';
import { mapListingRow, sanitizeMarketplaceForBroadcast } from '../src/routes/marketplace.js';
import { sanitizeTeachersForBroadcast } from '../src/routes/teachers.js';
import { parseUserAgentLabel } from '../src/auth/session.js';
import {
  resolveActiveScheduleForDate,
  ScheduleExceptionRecord,
  ScheduleItemRecord,
} from '../src/scheduleResolver.js';

describe('crypto helpers', () => {
  it('hashes and verifies password with scrypt', async () => {
    const hash = await hashPassword('StrongPass123!');
    expect(hash.startsWith('scrypt$')).toBe(true);
    expect(await verifyPassword('StrongPass123!', hash)).toBe(true);
    expect(await verifyPassword('WrongPass', hash)).toBe(false);
  });

  it('generates URL-safe invite codes and slugs', () => {
    const code = generateInviteCode(8);
    expect(code).toMatch(/^[a-z2-9]{8}$/);
    expect(slugifyGroupName('КН-01 (4 курс)')).toBe('kn-01-4-kurs');
    expect(slugifyGroupName('   ')).toBe('group');
  });
});

describe('RBAC hierarchy', () => {
  it('enforces member < moderator < owner', () => {
    expect(hasMinRole('member', 'member')).toBe(true);
    expect(hasMinRole('member', 'moderator')).toBe(false);
    expect(hasMinRole('moderator', 'moderator')).toBe(true);
    expect(hasMinRole('moderator', 'owner')).toBe(false);
    expect(hasMinRole('owner', 'moderator')).toBe(true);
    expect(hasMinRole('owner', 'owner')).toBe(true);
  });
});

describe('multi-region air alert parser', () => {
  it('parses oblast and district alerts independently', () => {
    const map = parseUbillingAlertsPayload({
      raw: {
        'м. Київ': { enabled: true, enabled_at: '2026-12-05T10:00:00Z', districts: {} },
        'Львівська область': {
          enabled: false,
          enabled_at: null,
          districts: {
            'Львівський район': { enabled: true, enabled_at: '2026-12-05T10:05:00Z' },
          },
        },
        'Одеська область': { enabled: false, enabled_at: null, districts: {} },
      },
    });

    expect(map.get('м. Київ')?.isOblastAlert).toBe(true);
    expect(evaluateCachedRegionStatus(map.get('м. Київ'), 'м. Київ').isAlert).toBe(true);
    expect(map.get('Львівська область')?.isOblastAlert).toBe(false);
    expect(map.get('Львівська область')?.activeDistricts).toEqual(['Львівський район']);
    expect(evaluateCachedRegionStatus(map.get('Львівська область'), 'Львівська область', 'Львівський район').isAlert).toBe(true);
    expect(evaluateCachedRegionStatus(map.get('Львівська область'), 'Львівська область', 'Стрийський район').isAlert).toBe(false);
    expect(evaluateCachedRegionStatus(map.get('Одеська область'), 'Одеська область').isAlert).toBe(false);
  });
});

describe('default group features', () => {
  it('includes all 7 workspace modules in default settings', () => {
    const uni = buildDefaultGroupSettings('university');
    expect(uni.features).toEqual({
      schedule: true,
      links: true,
      announcements: true,
      teachers: true,
      marketplace: true,
      notes: true,
      airAlerts: true,
    });

    const school = buildDefaultGroupSettings('school');
    expect(school.features).toEqual({
      schedule: true,
      links: true,
      announcements: true,
      teachers: false,
      marketplace: false,
      notes: true,
      airAlerts: true,
    });
  });
});

describe('inline upload MIME resolution', () => {
  it('allows safe document and media MIME types while blocking active HTML/SVG', () => {
    expect(resolveInlineMimeType('referat.pdf')).toBe('application/pdf');
    expect(resolveInlineMimeType('lab.docx')).toBe(
      'application/vnd.openxmlformats-officedocument.wordprocessingml.document'
    );
    expect(resolveInlineMimeType('notes.txt')).toBe('text/plain; charset=utf-8');
    expect(resolveInlineMimeType('xss.html')).toBeNull();
    expect(resolveInlineMimeType('vector.svg')).toBeNull();
    expect(resolveInlineMimeType('installer.exe')).toBeNull();
  });
});

describe('Kyiv schedule moment evaluator for Telegram reminders', () => {
  it('computes Kyiv weekday, minutes, week parity, and slots accurately', () => {
    // 2026-09-07 is Monday (denom anchor), 06:20 UTC = 09:20 Europe/Kyiv (UTC+3 in September)
    const d = new Date('2026-09-07T06:20:00Z');
    const res = evaluateKyivScheduleMoment(d, {
      anchorMonday: '2026-09-07',
      anchorWeekType: 'denom',
      timeSlots: [
        { id: 1, label: '1 пара', start: '08:00', end: '09:20', startMinutes: 480, endMinutes: 560 },
        { id: 2, label: '2 пара', start: '09:30', end: '10:50', startMinutes: 570, endMinutes: 650 },
      ],
    });
    expect(res.kyivDateStr).toBe('2026-09-07');
    expect(res.effectiveDay).toBe('mon');
    expect(res.currentWeekType).toBe('denom');
    expect(res.nowMinutes).toBe(9 * 60 + 20);
    expect(res.activeSlots).toHaveLength(2);
  });
});

describe('anonymity sanitization', () => {
  it('hides authorId and real authorName for anonymous marketplace listings and strips isMine on SSE', () => {
    const anonRow = {
      id: 'm1',
      author_id: 'user-secret-123',
      type: 'order',
      title: 'Лаба 1',
      subjects: ['АСД'],
      work_type: 'lab',
      description: 'Опис',
      price: '200',
      is_negotiable: false,
      deadline: 'Завтра',
      telegram_username: 'helper',
      author_name: 'Реальне Ім’я',
      is_anonymous: true,
      status: 'open',
      created_at: new Date('2026-10-01T10:00:00Z'),
    };

    const forOwner = mapListingRow(anonRow, 'user-secret-123');
    expect(forOwner.authorName).toBe('Анонімний студент');
    expect(forOwner.authorId).toBeUndefined();
    expect(forOwner.isMine).toBe(true);

    const forOther = mapListingRow(anonRow, 'user-other-456');
    expect(forOther.authorName).toBe('Анонімний студент');
    expect(forOther.authorId).toBeUndefined();
    expect(forOther.isMine).toBe(false);

    const broadcast = sanitizeMarketplaceForBroadcast([forOwner]);
    expect(broadcast[0].authorId).toBeUndefined();
    expect((broadcast[0] as Record<string, unknown>).isMine).toBeUndefined();
  });

  it('strips isMine from teacher comments before SSE broadcast', () => {
    const sanitized = sanitizeTeachersForBroadcast([
      {
        id: 't1',
        name: 'Викладач',
        comments: [
          { id: 'c1', authorNickname: 'Анонімний студент', isAnonymous: true, isMine: true, text: 'Добре', rating: 'like' },
        ],
      },
    ]);
    const comment = (sanitized[0].comments as Array<Record<string, unknown>>)[0];
    expect(comment.isMine).toBeUndefined();
    expect(comment.authorNickname).toBe('Анонімний студент');
  });
});

describe('session device label parser', () => {
  it('parses browser and OS cleanly', () => {
    expect(parseUserAgentLabel('Mozilla/5.0 (Windows NT 10.0; Win64; x64) Chrome/130.0.0.0 Safari/537.36')).toBe(
      'Chrome • Windows'
    );
    expect(parseUserAgentLabel('Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) Safari/604.1')).toBe(
      'Safari • iOS'
    );
    expect(parseUserAgentLabel('')).toBe('Невідомий пристрій');
  });
});

describe('single-date schedule exceptions resolver', () => {
  const itemA: ScheduleItemRecord = {
    id: 's-1',
    slot_id: 1,
    week_type: 'all',
    name: 'Матан',
    teacher: 'Іванов',
    room: '101',
    zoom_url: 'https://zoom.us/1',
    meet_url: null,
    teams_url: null,
    subgroup_id: null,
    is_holiday: false,
  };
  const itemB: ScheduleItemRecord = {
    id: 's-2',
    slot_id: 2,
    week_type: 'num',
    name: 'Фізика',
    teacher: 'Петров',
    room: '202',
    zoom_url: null,
    meet_url: 'https://meet.google.com/abc-defg-hij',
    teams_url: null,
    subgroup_id: 'sub-1',
    is_holiday: false,
  };
  const allById = new Map<string, ScheduleItemRecord>([
    [itemA.id, itemA],
    [itemB.id, itemB],
  ]);

  it('cancels on target date, moves cross-day with original metadata, and keeps extra one-offs', () => {
    const exceptions: ScheduleExceptionRecord[] = [
      {
        id: 'ex-cancel',
        kind: 'cancel',
        exception_date: '2026-12-07',
        target_schedule_item_id: 's-1',
        new_date: null,
        slot_id: null,
        name: null,
        teacher: null,
        zoom_url: null,
        meet_url: null,
        teams_url: null,
        classroom_url: null,
        notes: null,
        room: null,
        subgroup_id: null,
        reason: 'Хвороба викладача',
      },
      {
        id: 'ex-move',
        kind: 'reschedule',
        exception_date: '2026-12-07',
        target_schedule_item_id: 's-2',
        new_date: '2026-12-09',
        slot_id: 4,
        name: null,
        teacher: null,
        zoom_url: null,
        meet_url: null,
        teams_url: null,
        classroom_url: null,
        notes: null,
        room: '305',
        subgroup_id: null,
        reason: 'Перенос',
      },
      {
        id: 'ex-extra',
        kind: 'extra',
        exception_date: '2026-12-07',
        target_schedule_item_id: null,
        new_date: null,
        slot_id: 3,
        name: 'Консультація перед іспитом',
        teacher: 'Сидорова',
        zoom_url: 'https://zoom.us/extra',
        meet_url: null,
        teams_url: null,
        classroom_url: null,
        notes: null,
        room: null,
        subgroup_id: null,
        reason: 'Залік',
      },
    ];

    // Source Monday 2026-12-07: s-1 cancelled, s-2 moved away, extra appears at slot 3
    const monResolved = resolveActiveScheduleForDate([itemA, itemB], allById, exceptions, '2026-12-07', 'num', true);
    expect(monResolved).toHaveLength(1);
    expect(monResolved[0].name).toBe('Консультація перед іспитом');
    expect(monResolved[0].exception_id).toBe('ex-extra');
    expect(monResolved[0].schedule_item_id).toBeNull();

    // Destination Wednesday 2026-12-09: incoming rescheduled s-2 appears at slot 4 with room 305 & inherited Meet link
    const wedResolved = resolveActiveScheduleForDate([], allById, exceptions, '2026-12-09', 'num', true);
    expect(wedResolved).toHaveLength(1);
    expect(wedResolved[0].name).toBe('Фізика');
    expect(wedResolved[0].slot_id).toBe(4);
    expect(wedResolved[0].room).toBe('305');
    expect(wedResolved[0].meet_url).toBe('https://meet.google.com/abc-defg-hij');
    expect(wedResolved[0].rescheduledFrom).toBe('2026-12-07');
  });
});
