import crypto from 'node:crypto';
import { FastifyInstance } from 'fastify';
import { z } from 'zod';
import { config, hasGoogleAuth, hasTelegramAuth, isHttpsApp } from '../config.js';
import { query, withTx } from '../db.js';
import { generateToken, hashPassword, verifyPassword } from '../auth/crypto.js';
import {
  createUserSession,
  destroyUserSession,
  extractRequestSessionTokenHash,
  normalizeTelegramNotificationPrefs,
  parseUserAgentLabel,
  resolveSessionUser,
  SESSION_COOKIE_NAME,
} from '../auth/session.js';
import { requireAuth } from '../auth/rbac.js';
import { realtimeHub } from '../sse.js';
import { sendTelegramBotMessage } from '../telegramNotifier.js';
import { deleteUploadedUrl, saveBase64Image, saveRemoteAvatar, saveTelegramBotProfileAvatar } from '../uploads.js';

const RegisterSchema = z.object({
  email: z.string().trim().email('Введіть коректний email').max(180),
  password: z.string().min(8, 'Пароль має містити мінімум 8 символів').max(128),
  nickname: z.string().trim().min(2, 'Ім’я має містити мінімум 2 символи').max(40),
  inviteCode: z.string().trim().max(32).optional(),
});

const LoginSchema = z.object({
  email: z.string().trim().email('Введіть коректний email'),
  password: z.string().min(1, 'Введіть пароль').max(128),
  inviteCode: z.string().trim().max(32).optional(),
});

const UpdateMeSchema = z.object({
  nickname: z.string().trim().min(2).max(40).optional(),
  avatarFrame: z.string().trim().max(30).optional(),
  telegramNotifications: z
    .object({
      enabled: z.boolean().optional(),
      leadMinutes: z.number().int().min(1).max(120).optional(),
    })
    .optional(),
});

const TelegramWidgetSchema = z.object({
  id: z.union([z.number(), z.string()]),
  first_name: z.string().optional(),
  last_name: z.string().optional(),
  username: z.string().optional(),
  photo_url: z.string().optional(),
  auth_date: z.union([z.number(), z.string()]),
  hash: z.string(),
  inviteCode: z.string().trim().max(32).optional(),
});

const TelegramWebAppSchema = z.object({
  initData: z.string().min(10),
  inviteCode: z.string().trim().max(32).optional(),
  linkToken: z.string().trim().max(128).optional(),
});

const CredentialsSchema = z.object({
  email: z.string().trim().email('Введіть коректний email').max(180).optional(),
  currentPassword: z.string().max(128).optional(),
  newPassword: z.string().min(8, 'Пароль має містити мінімум 8 символів').max(128).optional(),
});

const RevokeSessionsSchema = z.object({
  includeCurrent: z.boolean().optional(),
});

const DeleteAccountSchema = z.object({
  confirmText: z.string().trim().min(1).max(32),
});

function sanitizeRelativeRedirect(raw?: string | null, fallback = '/workspaces'): string {
  const val = (raw || '').trim();
  if (!val || !val.startsWith('/') || val.startsWith('//') || /[\r\n]/.test(val)) {
    return fallback;
  }
  return val;
}

function appendQueryParams(relativePath: string, params: Record<string, string>): string {
  const safePath = sanitizeRelativeRedirect(relativePath);
  const url = new URL(safePath, 'https://unihub.local');
  for (const [k, v] of Object.entries(params)) {
    url.searchParams.set(k, v);
  }
  return `${url.pathname}${url.search}${url.hash}`;
}

function hasOtherLoginMethod(
  row: { email: string | null; password_hash: string | null; google_sub: string | null; telegram_id: string | null },
  excluding: 'telegram' | 'google'
): boolean {
  const hasEmailPassword = Boolean(row.email && row.password_hash);
  const hasGoogle = excluding !== 'google' && Boolean(row.google_sub);
  const hasTelegram = excluding !== 'telegram' && Boolean(row.telegram_id);
  return hasEmailPassword || hasGoogle || hasTelegram;
}

async function linkTelegramIdentityToUser(
  userId: string,
  tgId: string,
  username?: string | null,
  photoUrl?: string | null,
  hasAvatarAlready = false
): Promise<{ ok: true; telegramUsername: string | null } | { ok: false; status: number; error: string }> {
  const existingOwner = await query<{ id: string }>('SELECT id FROM users WHERE telegram_id = $1', [tgId]);
  if (existingOwner.rows[0] && existingOwner.rows[0].id !== userId) {
    return { ok: false, status: 409, error: 'Цей Telegram-акаунт вже привʼязаний до іншого профілю' };
  }

  let nextAvatarUrl: string | null = null;
  if (!hasAvatarAlready) {
    nextAvatarUrl =
      (await saveRemoteAvatar(photoUrl)) ||
      (await saveTelegramBotProfileAvatar(tgId, config.telegramBotToken));
  }

  const updated = await query<{ telegram_username: string | null }>(
    `UPDATE users
     SET telegram_id = $1,
         telegram_username = COALESCE($2, telegram_username),
         avatar_url = COALESCE(avatar_url, $3),
         updated_at = now()
     WHERE id = $4
     RETURNING telegram_username`,
    [tgId, username || null, nextAvatarUrl, userId]
  );

  return {
    ok: true,
    telegramUsername: updated.rows[0]?.telegram_username || username || null,
  };
}

async function joinGroupByInviteIfValid(userId: string, inviteCode?: string | null): Promise<string | null> {
  const cleanCode = (inviteCode || '').trim().toLowerCase();
  if (!cleanCode) return null;

  const groupRes = await query<{ id: string; slug: string; invite_enabled: boolean }>(
    `SELECT id, slug, invite_enabled FROM groups WHERE invite_code = $1 AND deleted_at IS NULL`,
    [cleanCode]
  );
  const group = groupRes.rows[0];
  if (!group || !group.invite_enabled) return null;

  await query(
    `INSERT INTO group_members (group_id, user_id, role, group_title)
     VALUES ($1, $2, 'member', 'Студент')
     ON CONFLICT (group_id, user_id) DO NOTHING`,
    [group.id, userId]
  );

  return group.slug;
}

async function listUserGroups(userId: string) {
  const res = await query<{
    id: string;
    slug: string;
    name: string;
    institution_type: string;
    description: string;
    invite_code: string;
    invite_enabled: boolean;
    settings: Record<string, unknown>;
    role: string;
    group_title: string;
    selected_subgroup_id: string | null;
    member_count: string;
  }>(
    `SELECT g.id, g.slug, g.name, g.institution_type, g.description, g.invite_code, g.invite_enabled, g.settings,
            gm.role, gm.group_title, gm.selected_subgroup_id,
            (SELECT COUNT(*) FROM group_members gm2 WHERE gm2.group_id = g.id) AS member_count
     FROM group_members gm
     JOIN groups g ON g.id = gm.group_id
     WHERE gm.user_id = $1 AND g.deleted_at IS NULL
     ORDER BY gm.joined_at ASC`,
    [userId]
  );

  return res.rows.map((r) => ({
    id: r.id,
    slug: r.slug,
    name: r.name,
    institutionType: r.institution_type,
    description: r.description,
    inviteCode: r.invite_code,
    inviteEnabled: r.invite_enabled,
    settings: r.settings || {},
    myRole: r.role,
    groupTitle: r.group_title,
    selectedSubgroupId: r.selected_subgroup_id,
    memberCount: Number(r.member_count || 1),
  }));
}

function verifyTelegramWidgetHash(data: Record<string, unknown>, botToken: string): boolean {
  const hash = String(data.hash || '');
  if (!hash || !botToken) return false;

  const authDate = Number(data.auth_date || 0);
  const nowSec = Math.floor(Date.now() / 1000);
  if (!authDate || Math.abs(nowSec - authDate) > 86400) return false;

  const entries: string[] = [];
  for (const [k, v] of Object.entries(data)) {
    if (k === 'hash' || k === 'inviteCode' || v === undefined || v === null || v === '') continue;
    entries.push(`${k}=${v}`);
  }
  entries.sort();
  const dataCheckString = entries.join('\n');

  const secretKey = crypto.createHash('sha256').update(botToken).digest();
  const computed = crypto.createHmac('sha256', secretKey).update(dataCheckString).digest('hex');

  try {
    return crypto.timingSafeEqual(Buffer.from(computed, 'hex'), Buffer.from(hash, 'hex'));
  } catch {
    return false;
  }
}

function verifyTelegramWebAppInitData(initData: string, botToken: string): {
  valid: boolean;
  user?: { id: number; first_name?: string; last_name?: string; username?: string; photo_url?: string };
} {
  if (!initData || !botToken) return { valid: false };
  const params = new URLSearchParams(initData);
  const hash = params.get('hash');
  if (!hash) return { valid: false };

  const authDate = Number(params.get('auth_date') || 0);
  const nowSec = Math.floor(Date.now() / 1000);
  if (!authDate || Math.abs(nowSec - authDate) > 86400) return { valid: false };

  const pairs: string[] = [];
  for (const [k, v] of params.entries()) {
    if (k !== 'hash') pairs.push(`${k}=${v}`);
  }
  pairs.sort();
  const dataCheckString = pairs.join('\n');

  const secretKey = crypto.createHmac('sha256', 'WebAppData').update(botToken).digest();
  const computed = crypto.createHmac('sha256', secretKey).update(dataCheckString).digest('hex');

  try {
    if (!crypto.timingSafeEqual(Buffer.from(computed, 'hex'), Buffer.from(hash, 'hex'))) {
      return { valid: false };
    }
  } catch {
    return { valid: false };
  }

  const userJson = params.get('user');
  if (!userJson) return { valid: false };
  try {
    const user = JSON.parse(userJson);
    if (!user || !user.id) return { valid: false };
    return { valid: true, user };
  } catch {
    return { valid: false };
  }
}

export async function authRoutes(app: FastifyInstance) {
  app.get('/api/auth/providers', async () => {
    const botId = hasTelegramAuth ? config.telegramBotToken.split(':')[0] || null : null;
    return {
      email: true,
      google: hasGoogleAuth,
      telegram: hasTelegramAuth,
      telegramBotUsername: hasTelegramAuth ? config.telegramBotUsername : null,
      telegramBotId: botId,
    };
  });

  app.post('/api/auth/register', { config: { rateLimit: { max: 10, timeWindow: '1 minute' } } }, async (req, reply) => {
    const parsed = RegisterSchema.safeParse(req.body);
    if (!parsed.success) {
      return reply.code(400).send({ error: parsed.error.issues[0]?.message || 'Невірні дані' });
    }

    const email = parsed.data.email.toLowerCase();
    const passwordHash = await hashPassword(parsed.data.password);

    const existing = await query('SELECT id FROM users WHERE email = $1', [email]);
    if (existing.rows.length > 0) {
      return reply.code(409).send({ error: 'Користувач з таким email вже зареєстрований' });
    }

    const userRes = await query<{ id: string }>(
      `INSERT INTO users (email, password_hash, nickname, stats)
       VALUES ($1, $2, $3, $4)
       RETURNING id`,
      [email, passwordHash, parsed.data.nickname, JSON.stringify({ registeredAt: Date.now(), siteVisitsCount: 1 })]
    );
    const userId = userRes.rows[0].id;

    const joinedSlug = await joinGroupByInviteIfValid(userId, parsed.data.inviteCode);
    await createUserSession(userId, reply, req);

    const groups = await listUserGroups(userId);
    req.cookies = req.cookies || {};
    const user = await query(
      `SELECT id, email, (password_hash IS NOT NULL) AS has_password, nickname, avatar_url, avatar_frame, google_sub, telegram_id, telegram_username, telegram_notifications, stats, created_at FROM users WHERE id = $1`,
      [userId]
    );
    const u = user.rows[0];
    return {
      user: {
        id: u.id,
        email: u.email,
        hasPassword: Boolean(u.has_password),
        nickname: u.nickname,
        avatarUrl: u.avatar_url,
        avatarFrame: u.avatar_frame,
        googleLinked: Boolean(u.google_sub),
        telegramLinked: Boolean(u.telegram_id),
        telegramUsername: u.telegram_username,
        telegramNotifications: normalizeTelegramNotificationPrefs(u.telegram_notifications),
        stats: u.stats || {},
        createdAt: u.created_at.toISOString(),
      },
      groups,
      joinedGroupSlug: joinedSlug,
    };
  });

  app.post('/api/auth/login', { config: { rateLimit: { max: 15, timeWindow: '2 minutes' } } }, async (req, reply) => {
    const parsed = LoginSchema.safeParse(req.body);
    if (!parsed.success) {
      return reply.code(400).send({ error: parsed.error.issues[0]?.message || 'Невірні дані' });
    }

    const email = parsed.data.email.toLowerCase();
    const res = await query<{
      id: string;
      email: string;
      password_hash: string | null;
      nickname: string;
      avatar_url: string | null;
      avatar_frame: string;
      google_sub: string | null;
      telegram_id: string | null;
      telegram_username: string | null;
      telegram_notifications: Record<string, unknown> | null;
      stats: Record<string, unknown>;
      created_at: Date;
    }>(
      `SELECT id, email, password_hash, nickname, avatar_url, avatar_frame, google_sub, telegram_id, telegram_username, telegram_notifications, stats, created_at
       FROM users WHERE email = $1`,
      [email]
    );

    const u = res.rows[0];
    if (!u || !u.password_hash) {
      return reply.code(401).send({ error: 'Невірний email або пароль' });
    }

    const valid = await verifyPassword(parsed.data.password, u.password_hash);
    if (!valid) {
      return reply.code(401).send({ error: 'Невірний email або пароль' });
    }

    const joinedSlug = await joinGroupByInviteIfValid(u.id, parsed.data.inviteCode);
    await createUserSession(u.id, reply, req);
    const groups = await listUserGroups(u.id);

    return {
      user: {
        id: u.id,
        email: u.email,
        hasPassword: Boolean(u.password_hash),
        nickname: u.nickname,
        avatarUrl: u.avatar_url,
        avatarFrame: u.avatar_frame || 'none',
        googleLinked: Boolean(u.google_sub),
        telegramLinked: Boolean(u.telegram_id),
        telegramUsername: u.telegram_username,
        telegramNotifications: normalizeTelegramNotificationPrefs(u.telegram_notifications),
        stats: u.stats || {},
        createdAt: u.created_at.toISOString(),
      },
      groups,
      joinedGroupSlug: joinedSlug,
    };
  });

  app.post('/api/auth/logout', async (req, reply) => {
    await destroyUserSession(req, reply);
    return { success: true };
  });

  app.get('/api/auth/me', async (req) => {
    const user = await resolveSessionUser(req);
    if (!user) {
      return { user: null, groups: [] };
    }
    const groups = await listUserGroups(user.id);
    return { user, groups };
  });

  app.patch('/api/auth/me', async (req, reply) => {
    const user = await requireAuth(req, reply);
    if (!user) return;

    const parsed = UpdateMeSchema.safeParse(req.body);
    if (!parsed.success) {
      return reply.code(400).send({ error: 'Невірні дані профілю' });
    }

    const nextNick = parsed.data.nickname ?? user.nickname;
    const nextFrame = parsed.data.avatarFrame ?? user.avatarFrame;
    const nextTgNotif = parsed.data.telegramNotifications
      ? normalizeTelegramNotificationPrefs({
          ...user.telegramNotifications,
          ...parsed.data.telegramNotifications,
        })
      : user.telegramNotifications;

    await query(
      `UPDATE users
       SET nickname = $1, avatar_frame = $2, telegram_notifications = $3, updated_at = now()
       WHERE id = $4`,
      [nextNick, nextFrame, JSON.stringify(nextTgNotif), user.id]
    );

    const groups = await listUserGroups(user.id);
    return {
      user: {
        ...user,
        nickname: nextNick,
        avatarFrame: nextFrame,
        telegramNotifications: nextTgNotif,
      },
      groups,
    };
  });

  app.post('/api/auth/me/track-click', async (req, reply) => {
    const user = await requireAuth(req, reply);
    if (!user) return;

    const updated = await query<{ stats: Record<string, unknown> }>(
      `UPDATE users
       SET stats = jsonb_set(COALESCE(stats, '{}'::jsonb), '{pairClicksCount}', to_jsonb(COALESCE((stats->>'pairClicksCount')::int, 0) + 1)),
           updated_at = now()
       WHERE id = $1
       RETURNING stats`,
      [user.id]
    );

    return { stats: updated.rows[0]?.stats || user.stats };
  });

  app.post('/api/auth/me/time', async (req, reply) => {
    const user = await requireAuth(req, reply);
    if (!user) return;

    const body = req.body as { deltaSeconds?: number } | string | null;
    let rawDelta = 0;
    if (typeof body === 'string') {
      try {
        rawDelta = Number((JSON.parse(body) as { deltaSeconds?: number })?.deltaSeconds || 0);
      } catch {}
    } else {
      rawDelta = Number(body?.deltaSeconds || 0);
    }

    const delta = Math.max(0, Math.min(120, Math.round(rawDelta)));
    if (delta <= 0) {
      return { stats: user.stats };
    }

    const updated = await query<{ stats: Record<string, unknown> }>(
      `UPDATE users
       SET stats = jsonb_set(COALESCE(stats, '{}'::jsonb), '{timeSpentSeconds}', to_jsonb(COALESCE((stats->>'timeSpentSeconds')::int, 0) + $1)),
           updated_at = now()
       WHERE id = $2
       RETURNING stats`,
      [delta, user.id]
    );

    return { stats: updated.rows[0]?.stats || user.stats };
  });

  app.post('/api/auth/me/avatar', async (req, reply) => {
    const user = await requireAuth(req, reply);
    if (!user) return;

    const body = req.body as { image?: string; clear?: boolean } | null;
    if (body?.clear) {
      await deleteUploadedUrl(user.avatarUrl);
      await query(`UPDATE users SET avatar_url = NULL, updated_at = now() WHERE id = $1`, [user.id]);
      return { avatarUrl: null };
    }

    const rawImage = String(body?.image || '');
    if (!rawImage) {
      return reply.code(400).send({ error: 'Зображення не надано' });
    }

    try {
      const url = await saveBase64Image('avatars', rawImage, 1.5 * 1024 * 1024);
      await deleteUploadedUrl(user.avatarUrl);
      await query(`UPDATE users SET avatar_url = $1, updated_at = now() WHERE id = $2`, [url, user.id]);
      return { avatarUrl: url };
    } catch (err) {
      return reply.code(400).send({ error: err instanceof Error ? err.message : 'Помилка завантаження аватара' });
    }
  });

  // Google OAuth 2.0 Redirect Start (Login / Register)
  app.get('/api/auth/google', async (req, reply) => {
    if (!hasGoogleAuth) {
      return reply.code(501).send({ error: 'Google OAuth ще не налаштований на сервері' });
    }
    const q = req.query as { invite?: string; redirect?: string };
    const state = generateToken(24);
    const expiresAt = new Date(Date.now() + 10 * 60 * 1000);
    const safeRedirect = sanitizeRelativeRedirect(q.redirect, '/workspaces');

    await query(
      `INSERT INTO oauth_states (state, provider, invite_code, redirect_to, expires_at) VALUES ($1, 'google', $2, $3, $4)`,
      [state, q.invite || null, safeRedirect, expiresAt.toISOString()]
    );

    const params = new URLSearchParams({
      client_id: config.googleClientId,
      redirect_uri: `${config.appUrl}/api/auth/google/callback`,
      response_type: 'code',
      scope: 'openid email profile',
      state,
      prompt: 'select_account',
    });

    return reply.redirect(`https://accounts.google.com/o/oauth2/v2/auth?${params.toString()}`);
  });

  // Google OAuth 2.0 Link to Existing Authenticated User
  app.get('/api/auth/google/link', async (req, reply) => {
    const q = req.query as { redirect?: string };
    const safeRedirect = sanitizeRelativeRedirect(q.redirect, '/workspaces');

    const user = await resolveSessionUser(req);
    if (!user) {
      return reply.redirect(`${config.appUrl}/auth?error=auth_required`);
    }
    if (!hasGoogleAuth) {
      return reply.redirect(`${config.appUrl}${appendQueryParams(safeRedirect, { authError: 'google_not_configured' })}`);
    }

    const state = generateToken(24);
    const expiresAt = new Date(Date.now() + 10 * 60 * 1000);
    await query(
      `INSERT INTO oauth_states (state, provider, redirect_to, link_user_id, expires_at)
       VALUES ($1, 'google_link', $2, $3, $4)`,
      [state, safeRedirect, user.id, expiresAt.toISOString()]
    );

    const params = new URLSearchParams({
      client_id: config.googleClientId,
      redirect_uri: `${config.appUrl}/api/auth/google/callback`,
      response_type: 'code',
      scope: 'openid email profile',
      state,
      prompt: 'select_account',
    });

    return reply.redirect(`https://accounts.google.com/o/oauth2/v2/auth?${params.toString()}`);
  });

  // Google OAuth 2.0 Callback
  app.get('/api/auth/google/callback', async (req, reply) => {
    if (!hasGoogleAuth) {
      return reply.redirect(`${config.appUrl}/auth?error=google_not_configured`);
    }
    const q = req.query as { code?: string; state?: string; error?: string };
    if (q.error || !q.code || !q.state) {
      return reply.redirect(`${config.appUrl}/auth?error=google_cancelled`);
    }

    const stateRes = await query<{
      provider: string;
      invite_code: string | null;
      redirect_to: string | null;
      link_user_id: string | null;
    }>(
      `DELETE FROM oauth_states WHERE state = $1 AND provider IN ('google', 'google_link') AND expires_at > now()
       RETURNING provider, invite_code, redirect_to, link_user_id`,
      [q.state]
    );
    const st = stateRes.rows[0];
    if (!st) {
      return reply.redirect(`${config.appUrl}/auth?error=invalid_state`);
    }

    const fallbackBack = sanitizeRelativeRedirect(st.redirect_to, '/workspaces');

    try {
      const tokenRes = await fetch('https://oauth2.googleapis.com/token', {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        body: new URLSearchParams({
          code: q.code,
          client_id: config.googleClientId,
          client_secret: config.googleClientSecret,
          redirect_uri: `${config.appUrl}/api/auth/google/callback`,
          grant_type: 'authorization_code',
        }),
      });
      if (!tokenRes.ok) {
        return reply.redirect(
          st.provider === 'google_link'
            ? `${config.appUrl}${appendQueryParams(fallbackBack, { authError: 'google_token_failed' })}`
            : `${config.appUrl}/auth?error=google_token_failed`
        );
      }
      const tokenData = (await tokenRes.json()) as { access_token?: string };
      if (!tokenData.access_token) {
        return reply.redirect(
          st.provider === 'google_link'
            ? `${config.appUrl}${appendQueryParams(fallbackBack, { authError: 'google_token_missing' })}`
            : `${config.appUrl}/auth?error=google_token_missing`
        );
      }

      const profileRes = await fetch('https://www.googleapis.com/oauth2/v3/userinfo', {
        headers: { Authorization: `Bearer ${tokenData.access_token}` },
      });
      if (!profileRes.ok) {
        return reply.redirect(
          st.provider === 'google_link'
            ? `${config.appUrl}${appendQueryParams(fallbackBack, { authError: 'google_profile_failed' })}`
            : `${config.appUrl}/auth?error=google_profile_failed`
        );
      }
      const profile = (await profileRes.json()) as {
        sub: string;
        email?: string;
        email_verified?: boolean;
        name?: string;
        picture?: string;
      };

      const savedPicture = await saveRemoteAvatar(profile.picture);
      const email = profile.email_verified && profile.email ? profile.email.toLowerCase() : null;

      // Flow 1: Linking Google to an existing account
      if (st.provider === 'google_link' && st.link_user_id) {
        const linkResult = await withTx(async (client) => {
          const targetRes = await client.query<{ id: string; email: string | null; avatar_url: string | null }>(
            'SELECT id, email, avatar_url FROM users WHERE id = $1',
            [st.link_user_id]
          );
          const targetUser = targetRes.rows[0];
          if (!targetUser) {
            return { ok: false as const, code: 'user_not_found' };
          }

          const existingOwner = await client.query<{ id: string }>(
            'SELECT id FROM users WHERE google_sub = $1',
            [profile.sub]
          );
          if (existingOwner.rows[0] && existingOwner.rows[0].id !== targetUser.id) {
            return { ok: false as const, code: 'google_already_linked' };
          }

          let nextEmail = targetUser.email;
          if (!nextEmail && email) {
            const emailOwner = await client.query<{ id: string }>(
              'SELECT id FROM users WHERE email = $1 AND id <> $2',
              [email, targetUser.id]
            );
            if (emailOwner.rows.length === 0) {
              nextEmail = email;
            }
          }

          await client.query(
            `UPDATE users
             SET google_sub = $1,
                 email = COALESCE(email, $2),
                 avatar_url = COALESCE(avatar_url, $3),
                 updated_at = now()
             WHERE id = $4`,
            [profile.sub, nextEmail, savedPicture, targetUser.id]
          );
          return { ok: true as const };
        });

        if (!linkResult.ok) {
          return reply.redirect(
            `${config.appUrl}${appendQueryParams(fallbackBack, { authError: linkResult.code })}`
          );
        }
        return reply.redirect(
          `${config.appUrl}${appendQueryParams(fallbackBack, { authLinked: 'google' })}`
        );
      }

      // Flow 2: Normal Login / Register via Google
      const userId = await withTx(async (client) => {
        const bySub = await client.query<{ id: string; avatar_url: string | null }>(
          'SELECT id, avatar_url FROM users WHERE google_sub = $1',
          [profile.sub]
        );
        if (bySub.rows[0]) {
          const curAvatar = bySub.rows[0].avatar_url;
          if ((!curAvatar || !curAvatar.startsWith('/api/uploads/')) && savedPicture !== curAvatar) {
            await client.query(`UPDATE users SET avatar_url = $1, updated_at = now() WHERE id = $2`, [
              savedPicture,
              bySub.rows[0].id,
            ]);
          }
          return bySub.rows[0].id;
        }
        if (email) {
          const byEmail = await client.query<{ id: string; avatar_url: string | null }>(
            'SELECT id, avatar_url FROM users WHERE email = $1',
            [email]
          );
          if (byEmail.rows[0]) {
            const curAvatar = byEmail.rows[0].avatar_url;
            const nextAvatar = curAvatar && curAvatar.startsWith('/api/uploads/') ? curAvatar : savedPicture;
            await client.query(
              `UPDATE users SET google_sub = $1, avatar_url = $2, updated_at = now() WHERE id = $3`,
              [profile.sub, nextAvatar, byEmail.rows[0].id]
            );
            return byEmail.rows[0].id;
          }
        }
        const nick = (profile.name || email?.split('@')[0] || 'Студент').slice(0, 40);
        const inserted = await client.query<{ id: string }>(
          `INSERT INTO users (email, google_sub, nickname, avatar_url, stats)
           VALUES ($1, $2, $3, $4, $5)
           RETURNING id`,
          [email, profile.sub, nick, savedPicture, JSON.stringify({ registeredAt: Date.now(), siteVisitsCount: 1 })]
        );
        return inserted.rows[0].id;
      });

      const joinedSlug = await joinGroupByInviteIfValid(userId, st.invite_code);
      await createUserSession(userId, reply, req);

      const safeRedirect = joinedSlug ? `/g/${joinedSlug}` : fallbackBack;
      return reply.redirect(`${config.appUrl}${safeRedirect}`);
    } catch (err) {
      req.log.error(err, 'Google OAuth error');
      return reply.redirect(
        st.provider === 'google_link'
          ? `${config.appUrl}${appendQueryParams(fallbackBack, { authError: 'google_internal' })}`
          : `${config.appUrl}/auth?error=google_internal`
      );
    }
  });

  // Telegram Login Widget
  app.post('/api/auth/telegram/widget', async (req, reply) => {
    if (!hasTelegramAuth) {
      return reply.code(501).send({ error: 'Telegram авторизація не налаштована на сервері' });
    }
    const parsed = TelegramWidgetSchema.safeParse(req.body);
    if (!parsed.success) {
      return reply.code(400).send({ error: 'Невірні дані Telegram' });
    }

    if (!verifyTelegramWidgetHash(parsed.data as unknown as Record<string, unknown>, config.telegramBotToken)) {
      return reply.code(401).send({ error: 'Недійсний підпис Telegram' });
    }

    const tgId = String(parsed.data.id);
    const fullName = [parsed.data.first_name, parsed.data.last_name].filter(Boolean).join(' ').trim();
    const nickname = (fullName || parsed.data.username || `tg_${tgId}`).slice(0, 40);
    let savedAvatar = await saveRemoteAvatar(parsed.data.photo_url);
    if (!savedAvatar) {
      savedAvatar = await saveTelegramBotProfileAvatar(tgId, config.telegramBotToken);
    }
    req.log.info(
      { tgId, hadPhotoUrl: Boolean(parsed.data.photo_url), savedAvatar: Boolean(savedAvatar) },
      'Telegram widget avatar check'
    );

    const userId = await withTx(async (client) => {
      const existing = await client.query<{ id: string; avatar_url: string | null }>(
        'SELECT id, avatar_url FROM users WHERE telegram_id = $1',
        [tgId]
      );
      if (existing.rows[0]) {
        const curAvatar = existing.rows[0].avatar_url;
        const nextAvatar =
          curAvatar && curAvatar.startsWith('/api/uploads/') ? curAvatar : savedAvatar;
        await client.query(
          `UPDATE users
           SET telegram_username = COALESCE($1, telegram_username),
               avatar_url = $2,
               updated_at = now()
           WHERE id = $3`,
          [parsed.data.username || null, nextAvatar, existing.rows[0].id]
        );
        return existing.rows[0].id;
      }
      const inserted = await client.query<{ id: string }>(
        `INSERT INTO users (telegram_id, telegram_username, nickname, avatar_url, stats)
         VALUES ($1, $2, $3, $4, $5)
         RETURNING id`,
        [
          tgId,
          parsed.data.username || null,
          nickname,
          savedAvatar,
          JSON.stringify({ registeredAt: Date.now(), siteVisitsCount: 1 }),
        ]
      );
      return inserted.rows[0].id;
    });

    const joinedSlug = await joinGroupByInviteIfValid(userId, parsed.data.inviteCode);
    await createUserSession(userId, reply, req);
    const groups = await listUserGroups(userId);
    return { success: true, joinedGroupSlug: joinedSlug, groups };
  });

  // Telegram Mini App initData auth
  app.post('/api/auth/telegram/webapp', async (req, reply) => {
    if (!hasTelegramAuth) {
      return reply.code(501).send({ error: 'Telegram авторизація не налаштована на сервері' });
    }
    const parsed = TelegramWebAppSchema.safeParse(req.body);
    if (!parsed.success) {
      return reply.code(400).send({ error: 'Невірні дані Telegram WebApp' });
    }

    const verified = verifyTelegramWebAppInitData(parsed.data.initData, config.telegramBotToken);
    if (!verified.valid || !verified.user) {
      return reply.code(401).send({ error: 'Недійсні дані Telegram WebApp' });
    }

    const tgUser = verified.user;
    const tgId = String(tgUser.id);

    // If a linkToken was supplied (user opened Mini App from their Email/Google profile), link & log into that profile
    if (parsed.data.linkToken) {
      const tokenRes = await query<{ redirect_to: string | null }>(
        `DELETE FROM oauth_states WHERE state = $1 AND provider = 'tg_link' AND expires_at > now()
         RETURNING redirect_to`,
        [`tglink:${parsed.data.linkToken}`]
      );
      const targetUserId = tokenRes.rows[0]?.redirect_to;
      if (targetUserId) {
        const userCheck = await query<{ id: string; avatar_url: string | null }>(
          'SELECT id, avatar_url FROM users WHERE id = $1',
          [targetUserId]
        );
        if (userCheck.rows[0]) {
          const linkRes = await linkTelegramIdentityToUser(
            targetUserId,
            tgId,
            tgUser.username,
            tgUser.photo_url,
            Boolean(userCheck.rows[0].avatar_url)
          );
          if (!linkRes.ok) {
            return reply.code(linkRes.status).send({ error: linkRes.error });
          }
          const joinedSlug = await joinGroupByInviteIfValid(targetUserId, parsed.data.inviteCode);
          await createUserSession(targetUserId, reply, req);
          const groups = await listUserGroups(targetUserId);
          return { success: true, linked: true, joinedGroupSlug: joinedSlug, groups };
        }
      }
    }

    const fullName = [tgUser.first_name, tgUser.last_name].filter(Boolean).join(' ').trim();
    const nickname = (fullName || tgUser.username || `tg_${tgId}`).slice(0, 40);
    let savedAvatar = await saveRemoteAvatar(tgUser.photo_url);
    if (!savedAvatar) {
      savedAvatar = await saveTelegramBotProfileAvatar(tgId, config.telegramBotToken);
    }

    const userId = await withTx(async (client) => {
      const existing = await client.query<{ id: string; avatar_url: string | null }>(
        'SELECT id, avatar_url FROM users WHERE telegram_id = $1',
        [tgId]
      );
      if (existing.rows[0]) {
        const curAvatar = existing.rows[0].avatar_url;
        const nextAvatar =
          curAvatar && curAvatar.startsWith('/api/uploads/') ? curAvatar : savedAvatar;
        await client.query(
          `UPDATE users
           SET telegram_username = COALESCE($1, telegram_username),
               avatar_url = $2,
               updated_at = now()
           WHERE id = $3`,
          [tgUser.username || null, nextAvatar, existing.rows[0].id]
        );
        return existing.rows[0].id;
      }
      const inserted = await client.query<{ id: string }>(
        `INSERT INTO users (telegram_id, telegram_username, nickname, avatar_url, stats)
         VALUES ($1, $2, $3, $4, $5)
         RETURNING id`,
        [
          tgId,
          tgUser.username || null,
          nickname,
          savedAvatar,
          JSON.stringify({ registeredAt: Date.now(), siteVisitsCount: 1 }),
        ]
      );
      return inserted.rows[0].id;
    });

    const joinedSlug = await joinGroupByInviteIfValid(userId, parsed.data.inviteCode);
    await createUserSession(userId, reply, req);
    const groups = await listUserGroups(userId);
    return { success: true, joinedGroupSlug: joinedSlug, groups };
  });

  // Auto-link Telegram inside Mini App for an already-authenticated session
  app.post('/api/auth/telegram/webapp/link', async (req, reply) => {
    const user = await requireAuth(req, reply);
    if (!user) return;
    if (!hasTelegramAuth) {
      return reply.code(501).send({ error: 'Telegram авторизація не налаштована на сервері' });
    }
    const parsed = TelegramWebAppSchema.safeParse(req.body);
    if (!parsed.success) {
      return reply.code(400).send({ error: 'Невірні дані Telegram WebApp' });
    }
    const verified = verifyTelegramWebAppInitData(parsed.data.initData, config.telegramBotToken);
    if (!verified.valid || !verified.user) {
      return reply.code(401).send({ error: 'Недійсні дані Telegram WebApp' });
    }

    const linkRes = await linkTelegramIdentityToUser(
      user.id,
      String(verified.user.id),
      verified.user.username,
      verified.user.photo_url,
      Boolean(user.avatarUrl)
    );
    if (!linkRes.ok) {
      return reply.code(linkRes.status).send({ error: linkRes.error });
    }

    return {
      success: true,
      telegramLinked: true,
      telegramUsername: linkRes.telegramUsername || user.telegramUsername,
    };
  });

  // Generate one-time link token to open Telegram bot Mini App and bind Telegram to current profile
  app.post(
    '/api/auth/telegram/link-token',
    { config: { rateLimit: { max: 20, timeWindow: '1 minute' } } },
    async (req, reply) => {
      const user = await requireAuth(req, reply);
      if (!user) return;
      if (!hasTelegramAuth) {
        return reply.code(501).send({ error: 'Telegram авторизація не налаштована на сервері' });
      }

      const token = generateToken(20);
      const expiresAt = new Date(Date.now() + 10 * 60 * 1000);
      await query(
        `INSERT INTO oauth_states (state, provider, redirect_to, expires_at)
         VALUES ($1, 'tg_link', $2, $3)`,
        [`tglink:${token}`, user.id, expiresAt.toISOString()]
      );

      const botUrl = `https://t.me/${config.telegramBotUsername}?start=link_${encodeURIComponent(token)}`;
      return { token, botUrl };
    }
  );

  // Link Telegram account to currently authenticated user (for Email/Google users)
  app.post('/api/auth/telegram/link', async (req, reply) => {
    const user = await requireAuth(req, reply);
    if (!user) return;
    if (!hasTelegramAuth) {
      return reply.code(501).send({ error: 'Telegram авторизація не налаштована на сервері' });
    }
    const parsed = TelegramWidgetSchema.safeParse(req.body);
    if (!parsed.success) {
      return reply.code(400).send({ error: 'Невірні дані Telegram' });
    }
    if (!verifyTelegramWidgetHash(parsed.data as unknown as Record<string, unknown>, config.telegramBotToken)) {
      return reply.code(401).send({ error: 'Недійсний підпис Telegram' });
    }

    const linkRes = await linkTelegramIdentityToUser(
      user.id,
      String(parsed.data.id),
      parsed.data.username,
      parsed.data.photo_url,
      Boolean(user.avatarUrl)
    );
    if (!linkRes.ok) {
      return reply.code(linkRes.status).send({ error: linkRes.error });
    }

    return {
      success: true,
      telegramLinked: true,
      telegramUsername: linkRes.telegramUsername || user.telegramUsername,
    };
  });

  // Unlink Google account (only if another login method remains)
  app.post('/api/auth/google/unlink', async (req, reply) => {
    const user = await requireAuth(req, reply);
    if (!user) return;

    const rowRes = await query<{
      email: string | null;
      password_hash: string | null;
      google_sub: string | null;
      telegram_id: string | null;
    }>('SELECT email, password_hash, google_sub, telegram_id FROM users WHERE id = $1', [user.id]);
    const row = rowRes.rows[0];
    if (!row || !hasOtherLoginMethod(row, 'google')) {
      return reply.code(400).send({
        error: 'Не можна відвʼязати Google, якщо це єдиний спосіб входу. Спочатку привʼяжіть Telegram або задайте email і пароль.',
      });
    }

    await query(`UPDATE users SET google_sub = NULL, updated_at = now() WHERE id = $1`, [user.id]);
    return { success: true };
  });

  // Set or update Email & Password (supports adding email+password to Telegram/Google accounts)
  app.post(
    '/api/auth/credentials',
    { config: { rateLimit: { max: 10, timeWindow: '5 minutes' } } },
    async (req, reply) => {
      const user = await requireAuth(req, reply);
      if (!user) return;

      const parsed = CredentialsSchema.safeParse(req.body);
      if (!parsed.success) {
        return reply.code(400).send({ error: parsed.error.issues[0]?.message || 'Невірні облікові дані' });
      }

      const rowRes = await query<{
        id: string;
        email: string | null;
        password_hash: string | null;
      }>('SELECT id, email, password_hash FROM users WHERE id = $1', [user.id]);
      const row = rowRes.rows[0];
      if (!row) {
        return reply.code(404).send({ error: 'Користувача не знайдено' });
      }

      const incomingEmail = parsed.data.email?.toLowerCase();
      const { currentPassword, newPassword } = parsed.data;

      if (!incomingEmail && !newPassword) {
        return reply.code(400).send({ error: 'Вкажіть email або новий пароль' });
      }

      if (row.password_hash) {
        if (!currentPassword) {
          return reply.code(400).send({ error: 'Введіть поточний пароль для підтвердження зміни' });
        }
        const ok = await verifyPassword(currentPassword, row.password_hash);
        if (!ok) {
          return reply.code(401).send({ error: 'Невірний поточний пароль' });
        }
      }

      const nextEmail = incomingEmail ?? row.email;
      if (!nextEmail) {
        return reply.code(400).send({ error: 'Вкажіть email для входу' });
      }
      if (!row.password_hash && !newPassword) {
        return reply.code(400).send({ error: 'Задайте пароль мінімум із 8 символів' });
      }

      if (incomingEmail && incomingEmail !== row.email) {
        const taken = await query<{ id: string }>('SELECT id FROM users WHERE email = $1 AND id <> $2', [
          incomingEmail,
          user.id,
        ]);
        if (taken.rows.length > 0) {
          return reply.code(409).send({ error: 'Цей email вже використовується іншим акаунтом' });
        }
      }

      const nextPasswordHash = newPassword ? await hashPassword(newPassword) : row.password_hash;

      await query(
        `UPDATE users
         SET email = $1, password_hash = $2, updated_at = now()
         WHERE id = $3`,
        [nextEmail, nextPasswordHash, user.id]
      );

      return {
        success: true,
        user: {
          ...user,
          email: nextEmail,
          hasPassword: Boolean(nextPasswordHash),
        },
      };
    }
  );

  // List active sessions for current user
  app.get('/api/auth/sessions', async (req, reply) => {
    const user = await requireAuth(req, reply);
    if (!user) return;

    const currentTokenHash = extractRequestSessionTokenHash(req);
    const res = await query<{
      id: string;
      token_hash: string;
      user_agent: string | null;
      ip_address: string | null;
      created_at: Date;
      last_seen_at: Date;
      expires_at: Date;
    }>(
      `SELECT id, token_hash, user_agent, ip_address, created_at, last_seen_at, expires_at
       FROM sessions
       WHERE user_id = $1 AND expires_at > now()
       ORDER BY (token_hash = $2) DESC, last_seen_at DESC`,
      [user.id, currentTokenHash || '']
    );

    return {
      sessions: res.rows.map((s) => ({
        id: s.id,
        deviceLabel: parseUserAgentLabel(s.user_agent),
        userAgent: s.user_agent || null,
        ipAddress: s.ip_address || null,
        createdAt: s.created_at.toISOString(),
        lastSeenAt: s.last_seen_at.toISOString(),
        expiresAt: s.expires_at.toISOString(),
        isCurrent: Boolean(currentTokenHash && s.token_hash === currentTokenHash),
      })),
    };
  });

  // Revoke a single active session
  app.delete('/api/auth/sessions/:sessionId', async (req, reply) => {
    const user = await requireAuth(req, reply);
    if (!user) return;

    const { sessionId } = req.params as { sessionId: string };
    const idCheck = z.string().uuid().safeParse(sessionId);
    if (!idCheck.success) {
      return reply.code(400).send({ error: 'Невірний ідентифікатор сесії' });
    }

    const currentTokenHash = extractRequestSessionTokenHash(req);
    const del = await query<{ token_hash: string }>(
      `DELETE FROM sessions WHERE id = $1 AND user_id = $2 RETURNING token_hash`,
      [sessionId, user.id]
    );
    if (del.rows.length === 0) {
      return reply.code(404).send({ error: 'Сесію не знайдено' });
    }

    const revokedCurrent = Boolean(currentTokenHash && del.rows[0].token_hash === currentTokenHash);
    if (revokedCurrent) {
      reply.clearCookie(SESSION_COOKIE_NAME, {
        path: '/',
        httpOnly: true,
        secure: isHttpsApp,
        sameSite: 'lax',
      });
    }

    return { success: true, revokedCurrent };
  });

  // Revoke all sessions (optionally keeping only current session)
  app.post('/api/auth/sessions/revoke-all', async (req, reply) => {
    const user = await requireAuth(req, reply);
    if (!user) return;

    const parsed = RevokeSessionsSchema.safeParse(req.body ?? {});
    const includeCurrent = parsed.success ? parsed.data.includeCurrent !== false : true;
    const currentTokenHash = extractRequestSessionTokenHash(req);

    if (includeCurrent || !currentTokenHash) {
      await query('DELETE FROM sessions WHERE user_id = $1', [user.id]);
      reply.clearCookie(SESSION_COOKIE_NAME, {
        path: '/',
        httpOnly: true,
        secure: isHttpsApp,
        sameSite: 'lax',
      });
      return { success: true, signedOutCurrent: true };
    }

    await query('DELETE FROM sessions WHERE user_id = $1 AND token_hash <> $2', [user.id, currentTokenHash]);
    return { success: true, signedOutCurrent: false };
  });

  // Permanently delete own account
  app.delete(
    '/api/auth/me',
    { config: { rateLimit: { max: 5, timeWindow: '5 minutes' } } },
    async (req, reply) => {
      const user = await requireAuth(req, reply);
      if (!user) return;

      const parsed = DeleteAccountSchema.safeParse(req.body);
      const confirmUpper = parsed.success ? parsed.data.confirmText.trim().toUpperCase() : '';
      if (confirmUpper !== 'ВИДАЛИТИ' && confirmUpper !== 'DELETE') {
        return reply.code(400).send({ error: 'Для підтвердження введіть слово ВИДАЛИТИ' });
      }

      const ownedRes = await query<{ id: string; name: string; member_count: string }>(
        `SELECT g.id, g.name,
                (SELECT COUNT(*) FROM group_members gm2 WHERE gm2.group_id = g.id) AS member_count
         FROM group_members gm
         JOIN groups g ON g.id = gm.group_id
         WHERE gm.user_id = $1 AND gm.role = 'owner' AND g.deleted_at IS NULL`,
        [user.id]
      );

      const multiMemberOwned = ownedRes.rows.filter((g) => Number(g.member_count || 0) > 1);
      if (multiMemberOwned.length > 0) {
        const names = multiMemberOwned.map((g) => `«${g.name}»`).join(', ');
        return reply.code(409).send({
          error: `Ви є творцем груп із іншими учасниками (${names}). Спочатку передайте права творця або видаліть ці групи в налаштуваннях.`,
        });
      }

      const soloOwnedIds = ownedRes.rows.filter((g) => Number(g.member_count || 0) <= 1).map((g) => g.id);

      const affectedGroups = await withTx(async (client) => {
        if (soloOwnedIds.length > 0) {
          await client.query(
            `UPDATE groups SET deleted_at = now(), updated_at = now() WHERE id = ANY($1::uuid[])`,
            [soloOwnedIds]
          );
        }

        const memberGroupsRes = await client.query<{ group_id: string }>(
          `SELECT gm.group_id
           FROM group_members gm
           JOIN groups g ON g.id = gm.group_id
           WHERE gm.user_id = $1 AND g.deleted_at IS NULL`,
          [user.id]
        );

        await client.query('DELETE FROM users WHERE id = $1', [user.id]);
        return memberGroupsRes.rows.map((r) => r.group_id);
      });

      await deleteUploadedUrl(user.avatarUrl);
      reply.clearCookie(SESSION_COOKIE_NAME, {
        path: '/',
        httpOnly: true,
        secure: isHttpsApp,
        sameSite: 'lax',
      });

      for (const gid of affectedGroups) {
        realtimeHub.removePeer(gid, user.id);
        realtimeHub.broadcast(gid, 'members_changed', { targetUserId: user.id, removed: true });
      }

      return { success: true };
    }
  );

  // Unlink Telegram account (only if user has email+password or Google login available)
  app.post('/api/auth/telegram/unlink', async (req, reply) => {
    const user = await requireAuth(req, reply);
    if (!user) return;

    const rowRes = await query<{
      email: string | null;
      password_hash: string | null;
      google_sub: string | null;
      telegram_id: string | null;
    }>('SELECT email, password_hash, google_sub, telegram_id FROM users WHERE id = $1', [user.id]);
    const row = rowRes.rows[0];
    if (!row || !hasOtherLoginMethod(row, 'telegram')) {
      return reply.code(400).send({
        error: 'Не можна відвʼязати Telegram, якщо це єдиний спосіб входу. Спочатку привʼяжіть Google або задайте email і пароль.',
      });
    }

    await query(
      `UPDATE users
       SET telegram_id = NULL,
           telegram_username = NULL,
           telegram_notifications = jsonb_set(COALESCE(telegram_notifications, '{"enabled":false,"leadMinutes":10}'::jsonb), '{enabled}', 'false'::jsonb),
           updated_at = now()
       WHERE id = $1`,
      [user.id]
    );

    return { success: true };
  });

  // Send a test Telegram class reminder to the current user
  app.post(
    '/api/auth/telegram/test',
    { config: { rateLimit: { max: 10, timeWindow: '1 minute' } } },
    async (req, reply) => {
      const user = await requireAuth(req, reply);
      if (!user) return;
      if (!hasTelegramAuth) {
        return reply.code(501).send({ error: 'Telegram-бот не налаштований на сервері' });
      }

      const rowRes = await query<{ telegram_id: string | null }>('SELECT telegram_id FROM users WHERE id = $1', [user.id]);
      const tgId = rowRes.rows[0]?.telegram_id;
      if (!tgId) {
        return reply.code(400).send({ error: 'Спочатку привʼяжіть Telegram-акаунт у профілі або увійдіть через Telegram' });
      }

      const lead = user.telegramNotifications.leadMinutes || 10;
      const result = await sendTelegramBotMessage(
        tgId,
        [
          `✅ <b>UniHub 2.0: Тестове сповіщення!</b>`,
          ``,
          `Telegram-нагадування працюють. Ви отримуватимете повідомлення за <b>${lead} хв</b> до початку кожної пари.`,
          `🌐 <a href="${config.appUrl}">Відкрити UniHub</a>`,
        ].join('\n')
      );

      if (!result.ok) {
        return reply.code(400).send({ error: result.error || 'Не вдалося надіслати повідомлення у Telegram' });
      }
      return { success: true };
    }
  );
}
