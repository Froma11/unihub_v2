import { FastifyReply, FastifyRequest } from 'fastify';
import { query } from '../db.js';
import { isHttpsApp } from '../config.js';
import { generateToken, sha256Hex } from './crypto.js';

export const SESSION_COOKIE_NAME = 'unihub_v2_session';
const SESSION_TTL_DAYS = 30;

export interface TelegramNotificationPrefs {
  enabled: boolean;
  leadMinutes: number;
}

export interface AuthenticatedUser {
  id: string;
  email: string | null;
  nickname: string;
  avatarUrl: string | null;
  avatarFrame: string;
  googleLinked: boolean;
  telegramLinked: boolean;
  telegramUsername: string | null;
  telegramNotifications: TelegramNotificationPrefs;
  stats: Record<string, unknown>;
  createdAt: string;
}

export function normalizeTelegramNotificationPrefs(raw: unknown): TelegramNotificationPrefs {
  const obj = raw && typeof raw === 'object' ? (raw as Record<string, unknown>) : {};
  const rawLead = Number(obj.leadMinutes);
  const leadMinutes = Number.isFinite(rawLead) ? Math.max(1, Math.min(120, Math.round(rawLead))) : 10;
  return {
    enabled: Boolean(obj.enabled),
    leadMinutes,
  };
}

export async function createUserSession(userId: string, reply: FastifyReply): Promise<string> {
  const rawToken = generateToken(32);
  const tokenHash = sha256Hex(rawToken);
  const expiresAt = new Date(Date.now() + SESSION_TTL_DAYS * 86400 * 1000);

  await query(
    `INSERT INTO sessions (user_id, token_hash, expires_at) VALUES ($1, $2, $3)`,
    [userId, tokenHash, expiresAt.toISOString()]
  );

  reply.setCookie(SESSION_COOKIE_NAME, rawToken, {
    path: '/',
    httpOnly: true,
    secure: isHttpsApp,
    sameSite: 'lax',
    maxAge: SESSION_TTL_DAYS * 86400,
  });

  return rawToken;
}

export async function destroyUserSession(req: FastifyRequest, reply: FastifyReply): Promise<void> {
  const rawToken = req.cookies?.[SESSION_COOKIE_NAME];
  if (rawToken) {
    await query(`DELETE FROM sessions WHERE token_hash = $1`, [sha256Hex(rawToken)]).catch(() => {});
  }
  reply.clearCookie(SESSION_COOKIE_NAME, {
    path: '/',
    httpOnly: true,
    secure: isHttpsApp,
    sameSite: 'lax',
  });
}

export async function resolveSessionUser(req: FastifyRequest): Promise<AuthenticatedUser | null> {
  const rawToken = req.cookies?.[SESSION_COOKIE_NAME];
  if (!rawToken || typeof rawToken !== 'string' || rawToken.length < 20) {
    return null;
  }

  const tokenHash = sha256Hex(rawToken);
  const res = await query<{
    id: string;
    email: string | null;
    nickname: string;
    avatar_url: string | null;
    avatar_frame: string;
    google_sub: string | null;
    telegram_id: string | null;
    telegram_username: string | null;
    telegram_notifications: Record<string, unknown> | null;
    stats: Record<string, unknown>;
    created_at: Date;
    session_id: string;
  }>(
    `SELECT u.id, u.email, u.nickname, u.avatar_url, u.avatar_frame, u.google_sub,
            u.telegram_id, u.telegram_username, u.telegram_notifications, u.stats, u.created_at, s.id AS session_id
     FROM sessions s
     JOIN users u ON u.id = s.user_id
     WHERE s.token_hash = $1 AND s.expires_at > now()`,
    [tokenHash]
  );

  const row = res.rows[0];
  if (!row) return null;

  // Non-blocking touch of last_seen_at
  query(`UPDATE sessions SET last_seen_at = now() WHERE id = $1`, [row.session_id]).catch(() => {});

  return {
    id: row.id,
    email: row.email,
    nickname: row.nickname,
    avatarUrl: row.avatar_url,
    avatarFrame: row.avatar_frame || 'none',
    googleLinked: Boolean(row.google_sub),
    telegramLinked: Boolean(row.telegram_id),
    telegramUsername: row.telegram_username,
    telegramNotifications: normalizeTelegramNotificationPrefs(row.telegram_notifications),
    stats: row.stats || {},
    createdAt: row.created_at.toISOString(),
  };
}
