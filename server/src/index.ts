import fs from 'node:fs/promises';
import Fastify from 'fastify';
import cookie from '@fastify/cookie';
import cors from '@fastify/cors';
import helmet from '@fastify/helmet';
import rateLimit from '@fastify/rate-limit';
import { config } from './config.js';
import { pool, query } from './db.js';
import { realtimeHub } from './sse.js';
import { startAlertsPolling } from './alerts.js';
import { startTelegramNotificationsLoop } from './telegramNotifier.js';
import { startTelegramBotIntegration } from './telegramBot.js';
import { authRoutes } from './routes/auth.js';
import { groupRoutes } from './routes/groups.js';
import { scheduleRoutes } from './routes/schedule.js';
import { notesRoutes } from './routes/notes.js';
import { teacherRoutes } from './routes/teachers.js';
import { marketplaceRoutes } from './routes/marketplace.js';
import { announcementRoutes } from './routes/announcements.js';
import { realtimeRoutes } from './routes/realtime.js';
import { demoRoutes } from './routes/demo.js';

async function bootstrap() {
  await fs.mkdir(config.uploadDir, { recursive: true });

  const app = Fastify({
    logger: true,
    bodyLimit: 12 * 1024 * 1024, // 12 MB for file & image uploads
    trustProxy: true,
  });

  app.addContentTypeParser('application/octet-stream', { parseAs: 'buffer' }, (_req, body, done) => {
    done(null, body);
  });

  await app.register(helmet, {
    contentSecurityPolicy: false,
    crossOriginEmbedderPolicy: false,
  });

  await app.register(cors, {
    origin: [config.appUrl, 'http://localhost:5173', 'http://localhost:3000'],
    credentials: true,
  });

  await app.register(cookie, {
    secret: config.sessionSecret,
  });

  await app.register(rateLimit, {
    max: 180,
    timeWindow: '1 minute',
  });

  app.get('/api/health', async (_req, reply) => {
    try {
      await query('SELECT 1');
      return { ok: true, db: 'connected', version: '2.0.0' };
    } catch (err) {
      return reply.code(503).send({ ok: false, db: 'disconnected', error: String(err) });
    }
  });

  await app.register(authRoutes);
  await app.register(groupRoutes);
  await app.register(scheduleRoutes);
  await app.register(notesRoutes);
  await app.register(teacherRoutes);
  await app.register(marketplaceRoutes);
  await app.register(announcementRoutes);
  await app.register(realtimeRoutes);
  await app.register(demoRoutes);

  const alertsTimer = startAlertsPolling();
  const telegramTimer = startTelegramNotificationsLoop();
  const stopTelegramBot = startTelegramBotIntegration();
  const sessionCleanupTimer = setInterval(() => {
    query('DELETE FROM sessions WHERE expires_at < now()').catch(() => {});
    query('DELETE FROM oauth_states WHERE expires_at < now()').catch(() => {});
  }, 60 * 60 * 1000);

  const shutdown = async () => {
    clearInterval(alertsTimer);
    if (telegramTimer) clearInterval(telegramTimer);
    stopTelegramBot();
    clearInterval(sessionCleanupTimer);
    realtimeHub.closeAll();
    if (typeof app.server.closeAllConnections === 'function') {
      app.server.closeAllConnections();
    }
    await app.close();
    await pool.end();
    process.exit(0);
  };

  process.on('SIGINT', shutdown);
  process.on('SIGTERM', shutdown);

  await app.listen({ port: config.port, host: config.host });
}

bootstrap().catch((err) => {
  console.error('Fatal server startup error:', err);
  process.exit(1);
});
