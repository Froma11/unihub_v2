import { FastifyReply, FastifyRequest } from 'fastify';
import { query } from '../db.js';
import { AuthenticatedUser, resolveSessionUser } from './session.js';

export type GroupRole = 'member' | 'moderator' | 'owner';

const ROLE_WEIGHT: Record<GroupRole, number> = {
  member: 1,
  moderator: 2,
  owner: 3,
};

export function hasMinRole(actual: GroupRole, required: GroupRole): boolean {
  return (ROLE_WEIGHT[actual] ?? 0) >= (ROLE_WEIGHT[required] ?? 99);
}

export interface GroupContext {
  id: string;
  slug: string;
  name: string;
  institutionType: string;
  description: string;
  inviteCode: string;
  inviteEnabled: boolean;
  settings: Record<string, unknown>;
}

export interface MembershipContext {
  role: GroupRole;
  groupTitle: string;
  selectedSubgroupId: string | null;
  visitedPairIds: string[];
}

declare module 'fastify' {
  interface FastifyRequest {
    authUser?: AuthenticatedUser;
    groupCtx?: GroupContext;
    memberCtx?: MembershipContext;
  }
}

export async function requireAuth(req: FastifyRequest, reply: FastifyReply): Promise<AuthenticatedUser | null> {
  if (req.authUser) return req.authUser;
  const user = await resolveSessionUser(req);
  if (!user) {
    reply.code(401).send({ error: 'Потрібна авторизація' });
    return null;
  }
  req.authUser = user;
  return user;
}

const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export async function requireGroupRole(
  req: FastifyRequest,
  reply: FastifyReply,
  groupIdOrSlug: string,
  minRole: GroupRole = 'member'
): Promise<{ user: AuthenticatedUser; group: GroupContext; member: MembershipContext } | null> {
  const user = await requireAuth(req, reply);
  if (!user) return null;

  const isUuid = UUID_REGEX.test(groupIdOrSlug);
  const res = await query<{
    id: string;
    slug: string;
    name: string;
    institution_type: string;
    description: string;
    invite_code: string;
    invite_enabled: boolean;
    settings: Record<string, unknown>;
    role: GroupRole;
    group_title: string;
    selected_subgroup_id: string | null;
    visited_pair_ids: string[];
  }>(
    `SELECT g.id, g.slug, g.name, g.institution_type, g.description, g.invite_code, g.invite_enabled, g.settings,
            gm.role, gm.group_title, gm.selected_subgroup_id, gm.visited_pair_ids
     FROM groups g
     JOIN group_members gm ON gm.group_id = g.id AND gm.user_id = $1
     WHERE g.deleted_at IS NULL AND ${isUuid ? 'g.id = $2::uuid' : 'g.slug = $2'}`,
    [user.id, groupIdOrSlug]
  );

  const row = res.rows[0];
  if (!row) {
    reply.code(404).send({ error: 'Простір групи не знайдено або у вас немає доступу' });
    return null;
  }

  if (!hasMinRole(row.role, minRole)) {
    reply.code(403).send({ error: 'Недостатньо прав для цієї дії' });
    return null;
  }

  const group: GroupContext = {
    id: row.id,
    slug: row.slug,
    name: row.name,
    institutionType: row.institution_type,
    description: row.description,
    inviteCode: row.invite_code,
    inviteEnabled: row.invite_enabled,
    settings: row.settings || {},
  };

  const member: MembershipContext = {
    role: row.role,
    groupTitle: row.group_title || 'Студент',
    selectedSubgroupId: row.selected_subgroup_id,
    visitedPairIds: Array.isArray(row.visited_pair_ids) ? row.visited_pair_ids : [],
  };

  req.groupCtx = group;
  req.memberCtx = member;
  return { user, group, member };
}
