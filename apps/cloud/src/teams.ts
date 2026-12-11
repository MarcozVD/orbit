import { randomUUID } from 'node:crypto';
import { accountPlan } from './account-plans.ts';
import { digest, newSecret } from './crypto.ts';
import { first, type Query } from './database.ts';
import { ApiError } from './errors.ts';
import { entitlementsFor, type PlanState } from './plans.ts';

export const roles = ['admin', 'member', 'viewer'] as const;
export type AssignableRole = typeof roles[number];
export type Role = 'owner' | AssignableRole;
type AuditAction = 'team_created' | 'member_invited' | 'invitation_revoked' | 'member_joined'
  | 'member_removed' | 'role_changed';

interface Team {
  id: string;
  name: string;
  owner_id: string;
  created_at: string;
}

interface Membership {
  accountId: string;
  role: AssignableRole;
}

interface Invitation {
  team_id: string;
  account_id: string;
  role: AssignableRole;
  expires_at: string;
}

export interface AuditEntry {
  id: string;
  actorId: string;
  subjectId: string | null;
  action: AuditAction;
  role: Role | null;
  at: string;
}

async function audit(tx: Query, teamId: string, actorId: string, action: AuditAction, now: Date,
  subjectId: string | null = null, role: Role | null = null) {
  await tx.rows(`
    INSERT INTO team_audit (id, team_id, actor_id, subject_id, action, role, at)
    VALUES ($1, $2, $3, $4, $5, $6, $7)
  `, [randomUUID(), teamId, actorId, subjectId, action, role, now.toISOString()]);
}

export async function teamAccess(tx: Query, teamId: string, actorId: string) {
  const team = await first<Team & { role: Role }>(tx, `
    SELECT t.*, CASE WHEN t.owner_id = $2 THEN 'owner' ELSE m.role END AS role
    FROM teams t LEFT JOIN memberships m ON m.team_id = t.id AND m.account_id = $2
    WHERE t.id = $1 AND (t.owner_id = $2 OR m.account_id IS NOT NULL)
  `, [teamId, actorId]);
  if (!team) throw new ApiError(404, 'not_found');
  return team;
}

function requireTeam(state: PlanState, now: Date) {
  const rights = entitlementsFor(state, now);
  if (!rights.features.sharedSpaces) throw new ApiError(403, 'team_required');
  return rights;
}

function requireManager(role: Role, subjectRole?: Role) {
  if (subjectRole === 'owner' || (role !== 'owner' && (role !== 'admin' || subjectRole === 'admin'))) {
    throw new ApiError(403, 'forbidden');
  }
}

function membership(tx: Query, teamId: string, accountId: string) {
  return first<Membership>(tx, `
    SELECT account_id AS "accountId", role FROM memberships WHERE team_id = $1 AND account_id = $2
  `, [teamId, accountId]);
}

export async function createTeam(tx: Query, actorId: string, name: string, now: Date) {
  requireTeam(await accountPlan(tx, actorId), now);
  const id = randomUUID();
  const createdAt = now.toISOString();
  const created = await first<{ id: string }>(tx, `
    INSERT INTO teams (id, owner_id, name, created_at) VALUES ($1, $2, $3, $4)
    ON CONFLICT (owner_id) DO NOTHING RETURNING id
  `, [id, actorId, name, createdAt]);
  if (!created) throw new ApiError(409, 'team_exists');
  await audit(tx, id, actorId, 'team_created', now, actorId, 'owner');
  return { id, name, ownerId: actorId, role: 'owner' as const, createdAt };
}

export async function listTeams(tx: Query, actorId: string) {
  return tx.rows<{ id: string; name: string; ownerId: string; role: Role; createdAt: string }>(`
    SELECT t.id, t.name, t.owner_id AS "ownerId", t.created_at AS "createdAt",
      CASE WHEN t.owner_id = $1 THEN 'owner' ELSE m.role END AS role
    FROM teams t LEFT JOIN memberships m ON m.team_id = t.id AND m.account_id = $1
    WHERE t.owner_id = $1 OR m.account_id IS NOT NULL ORDER BY t.created_at, t.id
  `, [actorId]);
}

export async function teamRoster(tx: Query, teamId: string, actorId: string, now: Date) {
  const team = await teamAccess(tx, teamId, actorId);
  const rights = entitlementsFor(await accountPlan(tx, team.owner_id), now);
  const members = await tx.rows<Membership>(`
    SELECT account_id AS "accountId", role FROM memberships WHERE team_id = $1 ORDER BY account_id
  `, [teamId]);
  return {
    id: team.id, name: team.name, ownerId: team.owner_id, role: team.role, createdAt: team.created_at,
    active: rights.features.sharedSpaces, maxSeats: rights.maxSeats, seatsUsed: members.length + 1,
    members: [{ accountId: team.owner_id, role: 'owner' as const }, ...members],
  };
}

export async function invite(tx: Query, teamId: string, actorId: string, targetId: string,
  role: AssignableRole, now: Date) {
  const team = await teamAccess(tx, teamId, actorId);
  requireManager(team.role, role);
  requireTeam(await accountPlan(tx, team.owner_id), now);

  const target = await first<{ id: string }>(tx, 'SELECT id FROM accounts WHERE id = $1', [targetId]);
  if (!target) throw new ApiError(404, 'not_found');
  if (targetId === team.owner_id || await membership(tx, teamId, targetId)) {
    throw new ApiError(409, 'already_member');
  }

  const existing = await first<Invitation>(tx,
    'SELECT role FROM invitations WHERE team_id = $1 AND account_id = $2', [teamId, targetId]);
  if (existing) requireManager(team.role, existing.role);

  const token = newSecret();
  const expiresAt = new Date(now.getTime() + 72 * 3_600_000).toISOString();
  await tx.rows(`
    INSERT INTO invitations (team_id, account_id, token_hash, role, expires_at)
    VALUES ($1, $2, $3, $4, $5)
    ON CONFLICT (team_id, account_id) DO UPDATE SET
      token_hash = excluded.token_hash, role = excluded.role, expires_at = excluded.expires_at
  `, [teamId, targetId, digest(token), role, expiresAt]);
  await audit(tx, teamId, actorId, 'member_invited', now, targetId, role);
  return { token, expiresAt };
}

export async function acceptInvite(tx: Query, actorId: string, token: string, now: Date) {
  const invitation = await first<Invitation>(tx, `
    SELECT team_id, account_id, role, expires_at FROM invitations
    WHERE token_hash = $1 AND account_id = $2 AND expires_at > $3
  `, [digest(token), actorId, now.toISOString()]);
  if (!invitation) throw new ApiError(404, 'not_found');

  const { team_id: teamId, role } = invitation;
  const team = await first<Team>(tx, 'SELECT * FROM teams WHERE id = $1', [teamId]);
  if (!team) throw new ApiError(404, 'not_found');
  const rights = requireTeam(await accountPlan(tx, team.owner_id), now);
  const count = await first<{ seats: number }>(tx,
    'SELECT CAST(COUNT(*) AS INTEGER) AS seats FROM memberships WHERE team_id = $1', [teamId]);
  if ((count?.seats ?? 0) + 1 >= rights.maxSeats) throw new ApiError(409, 'seats_full');

  await tx.rows('INSERT INTO memberships (team_id, account_id, role) VALUES ($1, $2, $3)', [teamId, actorId, role]);
  await tx.rows('DELETE FROM invitations WHERE team_id = $1 AND account_id = $2', [teamId, actorId]);
  await audit(tx, teamId, actorId, 'member_joined', now, actorId, role);
  return { teamId, role };
}

export async function revokeInvite(tx: Query, teamId: string, actorId: string, targetId: string, now: Date) {
  const team = await teamAccess(tx, teamId, actorId);
  requireManager(team.role);
  const invitation = await first<Invitation>(tx,
    'SELECT role FROM invitations WHERE team_id = $1 AND account_id = $2', [teamId, targetId]);
  if (!invitation) throw new ApiError(404, 'not_found');
  requireManager(team.role, invitation.role);
  await tx.rows('DELETE FROM invitations WHERE team_id = $1 AND account_id = $2', [teamId, targetId]);
  await audit(tx, teamId, actorId, 'invitation_revoked', now, targetId, invitation.role);
}

export async function changeMember(tx: Query, teamId: string, actorId: string, targetId: string,
  role: AssignableRole | null, now: Date) {
  const team = await teamAccess(tx, teamId, actorId);
  if (role !== null || actorId !== targetId) requireManager(team.role);
  if (targetId === team.owner_id) throw new ApiError(403, 'forbidden');
  const subject = await membership(tx, teamId, targetId);
  if (!subject) throw new ApiError(404, 'not_found');
  if (role !== null || actorId !== targetId) requireManager(team.role, subject.role);

  if (role === null) {
    await tx.rows('DELETE FROM memberships WHERE team_id = $1 AND account_id = $2', [teamId, targetId]);
    await audit(tx, teamId, actorId, 'member_removed', now, targetId, subject.role);
    return;
  }

  requireManager(team.role, role);
  requireTeam(await accountPlan(tx, team.owner_id), now);
  if (subject.role === role) return;
  await tx.rows('UPDATE memberships SET role = $3 WHERE team_id = $1 AND account_id = $2', [teamId, targetId, role]);
  await audit(tx, teamId, actorId, 'role_changed', now, targetId, role);
}

export async function teamAudit(tx: Query, teamId: string, actorId: string, limit: number, before?: string) {
  const team = await teamAccess(tx, teamId, actorId);
  requireManager(team.role);
  // Cursor is scoped by the validated team ID as well as by the entry ID.
  const cursor = before && await first<{ at: string; id: string }>(tx,
    'SELECT at, id FROM team_audit WHERE team_id = $1 AND id = $2', [teamId, before]);
  if (before && !cursor) throw new ApiError(404, 'not_found');
  const params = [teamId, limit];
  const result = await tx.rows<AuditEntry>(`
    SELECT id, actor_id AS "actorId", subject_id AS "subjectId", action, role, at
    FROM team_audit WHERE team_id = $1
      ${cursor ? 'AND (at < $3 OR (at = $3 AND id < $4))' : ''}
    ORDER BY at DESC, id DESC LIMIT $2
  `, cursor ? [...params, cursor.at, cursor.id] : params);
  return { entries: result, cursor: result.length === limit ? result.at(-1)?.id ?? null : null };
}
