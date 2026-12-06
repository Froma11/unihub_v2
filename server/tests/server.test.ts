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
