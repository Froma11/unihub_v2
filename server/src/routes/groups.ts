import { FastifyInstance } from 'fastify';
import { z } from 'zod';
import { query, withTx } from '../db.js';
import { generateInviteCode, slugifyGroupName } from '../auth/crypto.js';
import { requireAuth, requireGroupRole } from '../auth/rbac.js';
import {
  buildDefaultGroupSettings,
  COLLEGE_TIME_SLOTS,
  GroupSettings,
  SCHOOL_TIME_SLOTS,
  UNIVERSITY_TIME_SLOTS,
} from '../defaults.js';
import { realtimeHub } from '../sse.js';

const TimeSlotSchema = z.object({
  id: z.number().int().min(1).max(20),
  label: z.string().trim().min(1).max(40),
  start: z.string().regex(/^\d{2}:\d{2}$/),
  end: z.string().regex(/^\d{2}:\d{2}$/),
  startMinutes: z.number().int().min(0).max(1440),
  endMinutes: z.number().int().min(0).max(1440),
});

const SubgroupSchema = z.object({
  id: z.string().trim().min(1).max(60),
  name: z.string().trim().min(1).max(80),
  shortName: z.string().trim().max(40).optional(),
});

const GroupSettingsPatchSchema = z.object({
  timeSlots: z.array(TimeSlotSchema).min(1).max(12).optional(),
  dayTimeSlots: z.record(z.array(TimeSlotSchema).max(12)).optional(),
  parityEnabled: z.boolean().optional(),
  anchorMonday: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).nullable().optional(),
  anchorWeekType: z.enum(['num', 'denom']).optional(),
  academicMode: z.enum(['study', 'session', 'vacation']).optional(),
  saturdayConfig: z
    .object({
      enabled: z.boolean().optional(),
      mode: z.enum(['own', 'duplicate']).optional(),
      overrideDay: z.enum(['auto', 'off', 'mon', 'tue', 'wed', 'thu', 'fri']).optional(),
    })
    .optional(),
  discordUrl: z.string().trim().max(500).optional(),
  alertRegion: z.string().trim().max(120).optional(),
  alertDistrict: z.string().trim().max(120).optional(),
  notesPolicy: z.enum(['all', 'moderators']).optional(),
  features: z
    .object({
      schedule: z.boolean().optional(),
      links: z.boolean().optional(),
      announcements: z.boolean().optional(),
      teachers: z.boolean().optional(),
      marketplace: z.boolean().optional(),
      notes: z.boolean().optional(),
      airAlerts: z.boolean().optional(),
    })
    .optional(),
  subgroups: z.array(SubgroupSchema).max(20).optional(),
  disciplines: z.array(z.record(z.unknown())).max(200).optional(),
});

const CreateGroupSchema = z.object({
  name: z.string().trim().min(2, 'Назва групи мінімум 2 символи').max(60),
  institutionType: z.enum(['university', 'college', 'school', 'custom']).default('university'),
  bellsPreset: z.enum(['university', 'college', 'school']).optional(),
  description: z.string().trim().max(300).optional(),
  alertRegion: z.string().trim().max(80).optional(),
  alertDistrict: z.string().trim().max(120).optional(),
  parityEnabled: z.boolean().optional(),
  features: z
    .object({
      schedule: z.boolean().optional(),
      links: z.boolean().optional(),
      announcements: z.boolean().optional(),
      teachers: z.boolean().optional(),
      marketplace: z.boolean().optional(),
      notes: z.boolean().optional(),
      airAlerts: z.boolean().optional(),
    })
    .optional(),
});

const UpdateGroupSettingsSchema = z.object({
  name: z.string().trim().min(2).max(60).optional(),
  description: z.string().trim().max(300).optional(),
  institutionType: z.enum(['university', 'college', 'school', 'custom']).optional(),
  inviteEnabled: z.boolean().optional(),
  settings: GroupSettingsPatchSchema.optional(),
});

const UpdateMembershipSchema = z.object({
  groupTitle: z.string().trim().min(1).max(32).optional(),
  selectedSubgroupId: z.string().trim().max(64).nullable().optional(),
  visitedPairIds: z.array(z.string()).max(500).optional(),
});

const RoleChangeSchema = z.object({
  role: z.enum(['member', 'moderator', 'owner']),
});

export async function groupRoutes(app: FastifyInstance) {
  // List all groups current user belongs to
  app.get('/api/groups', async (req, reply) => {
    const user = await requireAuth(req, reply);
    if (!user) return;

    const res = await query<{
      id: string;
      slug: string;
      name: string;
      institution_type: string;
      description: string;
      invite_code: string;
      invite_enabled: boolean;
      settings: GroupSettings;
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
      [user.id]
    );

    return {
      groups: res.rows.map((r) => ({
        id: r.id,
        slug: r.slug,
        name: r.name,
        institutionType: r.institution_type,
        description: r.description,
        inviteCode: r.invite_code,
        inviteEnabled: r.invite_enabled,
        settings: r.settings,
        myRole: r.role,
        groupTitle: r.group_title,
        selectedSubgroupId: r.selected_subgroup_id,
        memberCount: Number(r.member_count || 1),
      })),
    };
  });

  // Create new group space (creator becomes 'owner')
  app.post('/api/groups', async (req, reply) => {
    const user = await requireAuth(req, reply);
    if (!user) return;

    const parsed = CreateGroupSchema.safeParse(req.body);
    if (!parsed.success) {
      return reply.code(400).send({ error: parsed.error.issues[0]?.message || 'Невірні дані групи' });
    }

    const baseSlug = slugifyGroupName(parsed.data.name);
    const presetSlots =
      parsed.data.bellsPreset === 'college'
        ? COLLEGE_TIME_SLOTS
        : parsed.data.bellsPreset === 'school'
          ? SCHOOL_TIME_SLOTS
          : parsed.data.bellsPreset === 'university'
            ? UNIVERSITY_TIME_SLOTS
            : undefined;
    const settings = buildDefaultGroupSettings(parsed.data.institutionType, {
      ...(presetSlots ? { timeSlots: presetSlots } : {}),
      ...(parsed.data.alertRegion ? { alertRegion: parsed.data.alertRegion } : {}),
      ...(parsed.data.alertDistrict !== undefined ? { alertDistrict: parsed.data.alertDistrict } : {}),
      ...(parsed.data.parityEnabled !== undefined ? { parityEnabled: parsed.data.parityEnabled } : {}),
      ...(parsed.data.features ? { features: parsed.data.features as GroupSettings['features'] } : {}),
    });

    const created = await withTx(async (client) => {
      let slug = baseSlug;
      const slugExists = await client.query('SELECT 1 FROM groups WHERE slug = $1', [slug]);
      if (slugExists.rows.length > 0) {
        slug = `${baseSlug}-${generateInviteCode(4)}`;
      }
      const inviteCode = generateInviteCode(8);

      const gRes = await client.query<{
        id: string;
        slug: string;
        name: string;
        institution_type: string;
        description: string;
        invite_code: string;
        invite_enabled: boolean;
        settings: GroupSettings;
      }>(
        `INSERT INTO groups (slug, name, institution_type, description, invite_code, settings, created_by)
         VALUES ($1, $2, $3, $4, $5, $6, $7)
         RETURNING id, slug, name, institution_type, description, invite_code, invite_enabled, settings`,
        [
          slug,
          parsed.data.name,
          parsed.data.institutionType,
          parsed.data.description || '',
          inviteCode,
          JSON.stringify(settings),
          user.id,
        ]
      );
      const grp = gRes.rows[0];

      await client.query(
        `INSERT INTO group_members (group_id, user_id, role, group_title)
         VALUES ($1, $2, 'owner', 'Творець')`,
        [grp.id, user.id]
      );

      return grp;
    });

    return reply.code(201).send({
      group: {
        id: created.id,
        slug: created.slug,
        name: created.name,
        institutionType: created.institution_type,
        description: created.description,
        inviteCode: created.invite_code,
        inviteEnabled: created.invite_enabled,
        settings: created.settings,
        myRole: 'owner',
        groupTitle: 'Творець',
        selectedSubgroupId: null,
        memberCount: 1,
      },
    });
  });

  // Public invite preview (no auth required)
  app.get('/api/invites/:code', async (req, reply) => {
    const { code } = req.params as { code: string };
    const clean = code.trim().toLowerCase();

    const res = await query<{
      id: string;
      slug: string;
      name: string;
      institution_type: string;
      description: string;
      invite_enabled: boolean;
      member_count: string;
    }>(
      `SELECT g.id, g.slug, g.name, g.institution_type, g.description, g.invite_enabled,
              (SELECT COUNT(*) FROM group_members gm WHERE gm.group_id = g.id) AS member_count
       FROM groups g
       WHERE g.invite_code = $1 AND g.deleted_at IS NULL`,
      [clean]
    );

    const grp = res.rows[0];
    if (!grp) {
      return reply.code(404).send({ error: 'Запрошення не знайдено або група видалена' });
    }

    return {
      invite: {
        code: clean,
        groupId: grp.id,
        slug: grp.slug,
        name: grp.name,
        institutionType: grp.institution_type,
        description: grp.description,
        inviteEnabled: grp.invite_enabled,
        memberCount: Number(grp.member_count || 1),
      },
    };
  });

  // Join group by invite code
  app.post('/api/invites/:code/join', async (req, reply) => {
    const user = await requireAuth(req, reply);
    if (!user) return;

    const { code } = req.params as { code: string };
    const clean = code.trim().toLowerCase();

    const res = await query<{ id: string; slug: string; name: string; invite_enabled: boolean }>(
      `SELECT id, slug, name, invite_enabled FROM groups WHERE invite_code = $1 AND deleted_at IS NULL`,
      [clean]
    );
    const grp = res.rows[0];
    if (!grp) {
      return reply.code(404).send({ error: 'Запрошення недійсне або група видалена' });
    }
    if (!grp.invite_enabled) {
      return reply.code(403).send({ error: 'Вхід за запрошенням тимчасово вимкнено адміністратором групи' });
    }

    await query(
      `INSERT INTO group_members (group_id, user_id, role, group_title)
       VALUES ($1, $2, 'member', 'Студент')
       ON CONFLICT (group_id, user_id) DO NOTHING`,
      [grp.id, user.id]
    );

    realtimeHub.broadcast(grp.id, 'members_changed', { targetUserId: user.id, joined: true });
    return { success: true, slug: grp.slug, groupId: grp.id, name: grp.name };
  });

  // Get single group detail
  app.get('/api/groups/:groupId', async (req, reply) => {
    const { groupId } = req.params as { groupId: string };
    const ctx = await requireGroupRole(req, reply, groupId, 'member');
    if (!ctx) return;

    const countRes = await query<{ cnt: string }>('SELECT COUNT(*) AS cnt FROM group_members WHERE group_id = $1', [
      ctx.group.id,
    ]);

    return {
      group: {
        ...ctx.group,
        myRole: ctx.member.role,
        groupTitle: ctx.member.groupTitle,
        selectedSubgroupId: ctx.member.selectedSubgroupId,
        visitedPairIds: ctx.member.visitedPairIds,
        memberCount: Number(countRes.rows[0]?.cnt || 1),
      },
    };
  });

  // Update group settings (moderator or owner)
  app.patch('/api/groups/:groupId/settings', async (req, reply) => {
    const { groupId } = req.params as { groupId: string };
    const ctx = await requireGroupRole(req, reply, groupId, 'moderator');
    if (!ctx) return;

    const parsed = UpdateGroupSettingsSchema.safeParse(req.body);
    if (!parsed.success) {
      return reply.code(400).send({ error: parsed.error.issues[0]?.message || 'Невірні налаштування' });
    }

    const incomingSettings = parsed.data.settings || {};
    // Validate URL fields if present
    for (const urlKey of ['discordUrl'] as const) {
      const val = incomingSettings[urlKey];
      if (typeof val === 'string' && val.trim() && !/^https?:\/\//i.test(val.trim())) {
        return reply.code(400).send({ error: `Неприпустима адреса ${urlKey}: дозволені лише http:// або https://` });
      }
    }

    const mergedSettings = {
      ...ctx.group.settings,
      ...incomingSettings,
      features: {
        ...((ctx.group.settings.features as Record<string, unknown>) || {}),
        ...((incomingSettings.features as Record<string, unknown>) || {}),
      },
      saturdayConfig: {
        ...((ctx.group.settings.saturdayConfig as Record<string, unknown>) || {}),
        ...((incomingSettings.saturdayConfig as Record<string, unknown>) || {}),
      },
    };

    const nextName = parsed.data.name ?? ctx.group.name;
    const nextDesc = parsed.data.description ?? ctx.group.description;
    const nextType = parsed.data.institutionType ?? ctx.group.institutionType;
    const nextInviteEnabled = parsed.data.inviteEnabled ?? ctx.group.inviteEnabled;

    await query(
      `UPDATE groups
       SET name = $1, description = $2, institution_type = $3, invite_enabled = $4, settings = $5, updated_at = now()
       WHERE id = $6`,
      [nextName, nextDesc, nextType, nextInviteEnabled, JSON.stringify(mergedSettings), ctx.group.id]
    );

    const updatedGroup = {
      ...ctx.group,
      name: nextName,
      description: nextDesc,
      institutionType: nextType,
      inviteEnabled: nextInviteEnabled,
      settings: mergedSettings,
    };

    realtimeHub.broadcast(ctx.group.id, 'settings', updatedGroup);
    return { group: updatedGroup };
  });

  // Update own membership preferences (subgroup, role label, visited pairs)
  app.patch('/api/groups/:groupId/membership', async (req, reply) => {
    const { groupId } = req.params as { groupId: string };
    const ctx = await requireGroupRole(req, reply, groupId, 'member');
    if (!ctx) return;

    const parsed = UpdateMembershipSchema.safeParse(req.body);
    if (!parsed.success) {
      return reply.code(400).send({ error: 'Невірні дані учасника' });
    }

    const nextTitle = parsed.data.groupTitle ?? ctx.member.groupTitle;
    const nextSubgroup =
      parsed.data.selectedSubgroupId !== undefined ? parsed.data.selectedSubgroupId : ctx.member.selectedSubgroupId;
    const nextVisited = parsed.data.visitedPairIds ?? ctx.member.visitedPairIds;

    await query(
      `UPDATE group_members
       SET group_title = $1, selected_subgroup_id = $2, visited_pair_ids = $3
       WHERE group_id = $4 AND user_id = $5`,
      [nextTitle, nextSubgroup, JSON.stringify(nextVisited), ctx.group.id, ctx.user.id]
    );

    realtimeHub.broadcast(ctx.group.id, 'members_changed', { targetUserId: ctx.user.id, updated: true });

    return {
      groupTitle: nextTitle,
      selectedSubgroupId: nextSubgroup,
      visitedPairIds: nextVisited,
    };
  });

  // Regenerate invite code (moderator or owner)
  app.post('/api/groups/:groupId/invite/regenerate', async (req, reply) => {
    const { groupId } = req.params as { groupId: string };
    const ctx = await requireGroupRole(req, reply, groupId, 'moderator');
    if (!ctx) return;

    const newCode = generateInviteCode(8);
    await query(`UPDATE groups SET invite_code = $1, updated_at = now() WHERE id = $2`, [newCode, ctx.group.id]);
    realtimeHub.broadcast(ctx.group.id, 'settings', { id: ctx.group.id, inviteCode: newCode });
    return { inviteCode: newCode };
  });

  // List members of the group
  app.get('/api/groups/:groupId/members', async (req, reply) => {
    const { groupId } = req.params as { groupId: string };
    const ctx = await requireGroupRole(req, reply, groupId, 'member');
    if (!ctx) return;

    const res = await query<{
      user_id: string;
      nickname: string;
      avatar_url: string | null;
      avatar_frame: string;
      role: string;
      group_title: string;
      selected_subgroup_id: string | null;
      joined_at: Date;
      stats: Record<string, unknown>;
    }>(
      `SELECT u.id AS user_id, u.nickname, u.avatar_url, u.avatar_frame, u.stats,
              gm.role, gm.group_title, gm.selected_subgroup_id, gm.joined_at
       FROM group_members gm
       JOIN users u ON u.id = gm.user_id
       WHERE gm.group_id = $1
       ORDER BY CASE gm.role WHEN 'owner' THEN 0 WHEN 'moderator' THEN 1 ELSE 2 END, gm.joined_at ASC`,
      [ctx.group.id]
    );

    return {
      members: res.rows.map((r) => ({
        userId: r.user_id,
        nickname: r.nickname,
        avatarUrl: r.avatar_url,
        avatarFrame: r.avatar_frame || 'none',
        role: r.role,
        groupTitle: r.group_title || 'Студент',
        selectedSubgroupId: r.selected_subgroup_id,
        joinedAt: r.joined_at.toISOString(),
        stats: r.stats || {},
      })),
    };
  });

  // Change member role or transfer ownership (OWNER ONLY)
  app.patch('/api/groups/:groupId/members/:targetUserId/role', async (req, reply) => {
    const { groupId, targetUserId } = req.params as { groupId: string; targetUserId: string };
    const ctx = await requireGroupRole(req, reply, groupId, 'owner');
    if (!ctx) return;

    const parsed = RoleChangeSchema.safeParse(req.body);
    if (!parsed.success) {
      return reply.code(400).send({ error: 'Невірна роль' });
    }

    if (targetUserId === ctx.user.id && parsed.data.role !== 'owner') {
      return reply.code(400).send({ error: 'Спочатку передайте права творця іншому учаснику' });
    }

    await withTx(async (client) => {
      const targetRes = await client.query<{ role: string }>(
        'SELECT role FROM group_members WHERE group_id = $1 AND user_id = $2',
        [ctx.group.id, targetUserId]
      );
      if (targetRes.rows.length === 0) {
        throw Object.assign(new Error('Учасника не знайдено у групі'), { statusCode: 404 });
      }

      if (parsed.data.role === 'owner' && targetUserId !== ctx.user.id) {
        // Atomic ownership transfer
        await client.query(`UPDATE group_members SET role = 'moderator' WHERE group_id = $1 AND user_id = $2`, [
          ctx.group.id,
          ctx.user.id,
        ]);
        await client.query(`UPDATE group_members SET role = 'owner' WHERE group_id = $1 AND user_id = $2`, [
          ctx.group.id,
          targetUserId,
        ]);
      } else {
        await client.query(`UPDATE group_members SET role = $1 WHERE group_id = $2 AND user_id = $3`, [
          parsed.data.role,
          ctx.group.id,
          targetUserId,
        ]);
      }
    }).catch((err: Error & { statusCode?: number }) => {
      if (err.statusCode === 404) {
        reply.code(404).send({ error: err.message });
        return null;
      }
      throw err;
    });

    if (!reply.sent) {
      realtimeHub.broadcast(ctx.group.id, 'members_changed', { targetUserId, role: parsed.data.role });
      return { success: true };
    }
  });

  // Kick member or leave group
  app.delete('/api/groups/:groupId/members/:targetUserId', async (req, reply) => {
    const { groupId, targetUserId } = req.params as { groupId: string; targetUserId: string };
    const ctx = await requireGroupRole(req, reply, groupId, 'member');
    if (!ctx) return;

    const isSelf = targetUserId === ctx.user.id;
    if (isSelf) {
      if (ctx.member.role === 'owner') {
        return reply.code(400).send({ error: 'Творець не може покинути групу. Передайте права або видаліть простір.' });
      }
      await query('DELETE FROM group_members WHERE group_id = $1 AND user_id = $2', [ctx.group.id, ctx.user.id]);
      realtimeHub.broadcast(ctx.group.id, 'members_changed', { targetUserId: ctx.user.id, removed: true });
      return { success: true };
    }

    // Kicking another user requires moderator or owner
    if (ctx.member.role === 'member') {
      return reply.code(403).send({ error: 'Недостатньо прав' });
    }

    const targetRes = await query<{ role: string }>(
      'SELECT role FROM group_members WHERE group_id = $1 AND user_id = $2',
      [ctx.group.id, targetUserId]
    );
    const target = targetRes.rows[0];
    if (!target) {
      return reply.code(404).send({ error: 'Учасника не знайдено' });
    }
    if (target.role === 'owner') {
      return reply.code(403).send({ error: 'Неможливо видалити творця групи' });
    }
    if (target.role === 'moderator' && ctx.member.role !== 'owner') {
      return reply.code(403).send({ error: 'Модератора може видалити лише творець групи' });
    }

    await query('DELETE FROM group_members WHERE group_id = $1 AND user_id = $2', [ctx.group.id, targetUserId]);
    realtimeHub.broadcast(ctx.group.id, 'members_changed', { targetUserId, removed: true });
    return { success: true };
  });

  // Soft-delete group (OWNER ONLY)
  app.delete('/api/groups/:groupId', async (req, reply) => {
    const { groupId } = req.params as { groupId: string };
    const ctx = await requireGroupRole(req, reply, groupId, 'owner');
    if (!ctx) return;

    await query('UPDATE groups SET deleted_at = now(), updated_at = now() WHERE id = $1', [ctx.group.id]);
    realtimeHub.broadcast(ctx.group.id, 'group_deleted', { groupId: ctx.group.id });
    return { success: true };
  });
}
