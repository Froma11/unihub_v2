import fs from 'node:fs/promises';
import { FastifyInstance } from 'fastify';
import { requireGroupRole } from '../auth/rbac.js';
import { getAvailableRegions, getDistrictsByRegion, getRegionAlertStatus } from '../alerts.js';
import { realtimeHub } from '../sse.js';
import { isInlineImageExtension, resolveSafeUploadPath } from '../uploads.js';

export async function realtimeRoutes(app: FastifyInstance) {
  // Public air alert regions & status
  app.get('/api/alerts/regions', async () => {
    return {
      regions: getAvailableRegions(),
      districtsByRegion: getDistrictsByRegion(),
    };
  });

  app.get('/api/alerts', async (req) => {
    const q = req.query as { region?: string; district?: string };
    return getRegionAlertStatus(q.region, q.district);
  });

  // Safe uploaded image & attachment serving
  app.get('/api/uploads/:scope/:filename', async (req, reply) => {
    const { scope, filename } = req.params as { scope: string; filename: string };
    const { name, download } = req.query as { name?: string; download?: string };
    const fullPath = resolveSafeUploadPath(scope, filename);
    if (!fullPath) {
      return reply.code(400).send({ error: 'Невірний шлях файлу' });
    }

    try {
      const buf = await fs.readFile(fullPath);
      const ext = filename.split('.').pop()?.toLowerCase() || '';
      const forceDownload = download === '1' || !isInlineImageExtension(filename);

      reply.header('X-Content-Type-Options', 'nosniff');
      reply.header('Cache-Control', 'public, max-age=31536000, immutable');

      if (!forceDownload) {
        const ct =
          ext === 'png'
            ? 'image/png'
            : ext === 'webp'
              ? 'image/webp'
              : ext === 'gif'
                ? 'image/gif'
                : 'image/jpeg';
        reply.header('Content-Type', ct);
      } else {
        const cleanDownloadName = (name || filename).replace(/[\r\n"/\\<>]/g, '_').slice(0, 180) || filename;
        reply.header('Content-Type', 'application/octet-stream');
        reply.header(
          'Content-Disposition',
          `attachment; filename="file.${ext || 'bin'}"; filename*=UTF-8''${encodeURIComponent(cleanDownloadName)}`
        );
      }
      return reply.send(buf);
    } catch {
      return reply.code(404).send({ error: 'Файл не знайдено' });
    }
  });

  // Group Presence Heartbeat
  app.post('/api/groups/:groupId/presence/heartbeat', async (req, reply) => {
    const { groupId } = req.params as { groupId: string };
    const ctx = await requireGroupRole(req, reply, groupId, 'member');
    if (!ctx) return;

    const peers = realtimeHub.upsertPeer(ctx.group.id, {
      userId: ctx.user.id,
      nickname: ctx.user.nickname,
      avatarUrl: ctx.user.avatarUrl,
      avatarFrame: ctx.user.avatarFrame,
      role: ctx.member.role,
      groupTitle: ctx.member.groupTitle,
      stats: ctx.user.stats,
    });

    return { peers, count: peers.length };
  });

  app.post('/api/groups/:groupId/presence/leave', async (req, reply) => {
    const { groupId } = req.params as { groupId: string };
    const ctx = await requireGroupRole(req, reply, groupId, 'member');
    if (!ctx) return;

    realtimeHub.removePeer(ctx.group.id, ctx.user.id);
    return { success: true };
  });

  // Per-group SSE stream
  app.get('/api/groups/:groupId/events', async (req, reply) => {
    const { groupId } = req.params as { groupId: string };
    const ctx = await requireGroupRole(req, reply, groupId, 'member');
    if (!ctx) return;

    reply.hijack();
    const res = reply.raw;
    res.writeHead(200, {
      'Content-Type': 'text/event-stream; charset=utf-8',
      'Cache-Control': 'no-cache, no-transform',
      Connection: 'keep-alive',
      'X-Accel-Buffering': 'no',
    });

    const alertRegion = String(ctx.group.settings.alertRegion || 'м. Київ');
    const alertDistrict = String(ctx.group.settings.alertDistrict || '');
    const initSnapshot = {
      groupId: ctx.group.id,
      presence: realtimeHub.getActivePeers(ctx.group.id),
      alerts: getRegionAlertStatus(alertRegion, alertDistrict),
    };
    res.write(`event: init\ndata: ${JSON.stringify(initSnapshot)}\n\n`);

    realtimeHub.subscribe(ctx.group.id, res);

    const keepalive = setInterval(() => {
      try {
        if (!res.writableEnded) {
          res.write(': keepalive\n\n');
        }
      } catch {
        clearInterval(keepalive);
      }
    }, 15_000);

    req.raw.on('close', () => {
      clearInterval(keepalive);
      realtimeHub.unsubscribe(ctx.group.id, res);
    });
  });
}
