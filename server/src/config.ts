import 'dotenv/config';
import path from 'node:path';

function required(name: string, fallback?: string): string {
  const val = process.env[name] ?? fallback;
  if (!val) {
    throw new Error(`Missing required environment variable: ${name}`);
  }
  return val;
}

export const config = {
  port: Number(process.env.PORT ?? 5050),
  host: process.env.HOST ?? '127.0.0.1',
  appUrl: (process.env.APP_URL ?? 'http://localhost:5173').replace(/\/+$/, ''),
  databaseUrl: required('DATABASE_URL'),
  migrationDatabaseUrl: process.env.MIGRATION_DATABASE_URL || required('DATABASE_URL'),
  sessionSecret: required('SESSION_SECRET'),
  uploadDir: path.resolve(process.env.UPLOAD_DIR ?? path.join(process.cwd(), 'uploads')),
  googleClientId: (process.env.GOOGLE_CLIENT_ID ?? '').trim(),
  googleClientSecret: (process.env.GOOGLE_CLIENT_SECRET ?? '').trim(),
  telegramBotToken: (process.env.TELEGRAM_BOT_TOKEN ?? '').trim(),
  telegramBotUsername: (process.env.TELEGRAM_BOT_USERNAME ?? '').trim().replace(/^@/, ''),
};

export const isHttpsApp = config.appUrl.startsWith('https://');
export const hasGoogleAuth = Boolean(config.googleClientId && config.googleClientSecret);
export const hasTelegramAuth = Boolean(config.telegramBotToken && config.telegramBotUsername);
