import { randomUUID } from 'node:crypto';
import { accountPlan } from './account-plans.ts';
import { first, type Query } from './database.ts';
import { ApiError } from './errors.ts';
import { entitlementsFor } from './plans.ts';
import { teamAccess } from './teams.ts';

interface Receipt {
  id: string;
  account_id: string;
  request_id: string;
  team_id: string | null;
  day: string;
  reserved: number;
  actual: number | null;
}

export interface ReservationRequest {
  requestId: string;
  teamId?: string;
  maxTokens: number;
}

function receipt(tx: Query, accountId: string, requestId: string) {
  return first<Receipt>(tx, `
    SELECT * FROM usage_receipts
    WHERE account_id = $1 AND request_id = $2
  `, [accountId, requestId]);
}

function report(saved: Receipt, replayed: boolean) {
  return {
    reservationId: saved.id, requestId: saved.request_id, teamId: saved.team_id, day: saved.day,
    reserved: saved.reserved, actual: saved.actual, replayed,
  };
}

export async function rightsFor(tx: Query, accountId: string, now: Date, teamId?: string) {
  const team = teamId ? await teamAccess(tx, teamId, accountId) : null;
  const rights = entitlementsFor(await accountPlan(tx, team?.owner_id ?? accountId), now);
  return { rights, team };
}

function quotaExceeded(day: string, scope: 'account' | 'team') {
  return new ApiError(429, 'quota_exhausted', {
    scope, resetsAt: new Date(Date.parse(day) + 86_400_000).toISOString(),
  });
}

type Scope = 'account' | 'team';

async function addUsage(tx: Query, scope: Scope, id: string, day: string, tokens: number, limit: number) {
  const table = scope === 'account' ? 'account_usage' : 'team_usage';
  const column = scope === 'account' ? 'account_id' : 'team_id';
  if (tokens > limit) throw quotaExceeded(day, scope);
  const updated = await first<{ tokens: number }>(tx, `
    INSERT INTO ${table} (${column}, day, tokens) VALUES ($1, $2, $3)
    ON CONFLICT (${column}, day) DO UPDATE SET tokens = ${table}.tokens + excluded.tokens
      WHERE ${table}.tokens + excluded.tokens <= $4
    RETURNING tokens
  `, [id, day, tokens, limit]);
  if (!updated) throw quotaExceeded(day, scope);
}

export async function includedModelRights(tx: Query, accountId: string, now: Date, teamId?: string) {
  const { rights, team } = await rightsFor(tx, accountId, now, teamId);
  if (team?.role === 'viewer') throw new ApiError(403, 'forbidden');
  if (team && !rights.features.sharedSpaces) throw new ApiError(403, 'team_required');
  if (!rights.features.modelIncluded) throw new ApiError(403, 'model_unavailable');
  return { rights, team };
}

export async function reserveUsage(tx: Query, accountId: string, input: ReservationRequest, now: Date) {
  const { rights } = await includedModelRights(tx, accountId, now, input.teamId);
  const teamId = input.teamId ?? null;
  const prior = await receipt(tx, accountId, input.requestId);
  if (prior) {
    if (prior.team_id !== teamId || prior.reserved !== input.maxTokens) throw new ApiError(409, 'usage_conflict');
    return report(prior, true);
  }

  const day = now.toISOString().slice(0, 10);
  await addUsage(tx, 'account', accountId, day, input.maxTokens, rights.accountTokensPerDay);
  if (teamId) await addUsage(tx, 'team', teamId, day, input.maxTokens, rights.teamTokensPerDay);
  const id = randomUUID();
  await tx.rows(`
    INSERT INTO usage_receipts (id, account_id, request_id, team_id, day, reserved)
    VALUES ($1, $2, $3, $4, $5, $6)
  `, [id, accountId, input.requestId, teamId, day, input.maxTokens]);

  return report({
    id, account_id: accountId, request_id: input.requestId, team_id: teamId, day, reserved: input.maxTokens, actual: null,
  }, false);
}

export async function settleUsage(tx: Query, reservationId: string, actualTokens: number) {
  const saved = await first<Receipt>(tx, 'SELECT * FROM usage_receipts WHERE id = $1', [reservationId]);
  if (!saved) throw new ApiError(404, 'not_found');
  if (actualTokens > saved.reserved || (saved.actual !== null && saved.actual !== actualTokens)) {
    throw new ApiError(409, 'usage_conflict');
  }
  if (saved.actual !== null) return report(saved, true);

  const refund = saved.reserved - actualTokens;
  await tx.rows('UPDATE account_usage SET tokens = tokens - $3 WHERE account_id = $1 AND day = $2',
    [saved.account_id, saved.day, refund]);
  if (saved.team_id) {
    await tx.rows('UPDATE team_usage SET tokens = tokens - $3 WHERE team_id = $1 AND day = $2',
      [saved.team_id, saved.day, refund]);
  }
  await tx.rows('UPDATE usage_receipts SET actual = $2 WHERE id = $1', [reservationId, actualTokens]);
  return report({ ...saved, actual: actualTokens }, false);
}
