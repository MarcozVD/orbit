import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import test from 'node:test';
import { body, failure, fixture } from './fixture.ts';

type Fixture = Awaited<ReturnType<typeof fixture>>;
type User = Awaited<ReturnType<Fixture['user']>>;

async function createTeam(env: Fixture, owner: User, name: string) {
  return body<'POST /v1/teams'>(await env.send('/v1/teams', {
    token: owner.token, method: 'POST', data: { name },
  }), 201);
}

async function invite(env: Fixture, sender: User, target: User, teamId: string, role: 'member' | 'admin' | 'viewer') {
  return body<'POST /v1/teams/{teamId}/invitations'>(await env.send(`/v1/teams/${teamId}/invitations`, {
    token: sender.token, method: 'POST', data: { accountId: target.accountId, role },
  }), 201);
}

function join(env: Fixture, user: User, token: string) {
  return env.send('/v1/invitations/accept', { token: user.token, method: 'POST', data: { token } });
}

test('invitations are user-bound, single-use, expiring and scoped to the team', async (t) => {
  const env = await fixture(t);
  const owner = await env.user('team');
  const otherOwner = await env.user('team');
  const invited = await env.user();
  const team = await createTeam(env, owner, 'Main');
  const other = await createTeam(env, otherOwner, 'Other');
  const first = await invite(env, owner, invited, team.id, 'member');

  for (const path of [`/v1/teams/${team.id}`, `/v1/teams/${team.id}/audit`, `/v1/entitlements?teamId=${team.id}`]) {
    await failure(await env.send(path, { token: otherOwner.token }), 404, 'not_found');
  }
  await failure(await env.send(`/v1/teams/${team.id}/invitations/${invited.accountId}`, {
    token: otherOwner.token, method: 'DELETE',
  }), 404, 'not_found');
  await failure(await join(env, otherOwner, first.token), 404, 'not_found');

  const next = await invite(env, owner, invited, team.id, 'viewer');
  await failure(await join(env, invited, first.token), 404, 'not_found');
  const revocation = () => env.send(`/v1/teams/${team.id}/invitations/${invited.accountId}`, {
    token: owner.token, method: 'DELETE',
  });
  assert.equal((await revocation()).status, 204);
  await failure(await join(env, invited, next.token), 404, 'not_found');

  const expiration = await invite(env, owner, invited, team.id, 'viewer');
  env.advance(Date.parse(expiration.expiresAt) - env.now().getTime());
  await failure(await join(env, invited, expiration.token), 404, 'not_found');
  const final = await invite(env, owner, invited, team.id, 'viewer');
  const result = await body<'POST /v1/invitations/accept'>(await join(env, invited, final.token));
  assert.deepEqual(result, { teamId: team.id, role: 'viewer' });
  await failure(await join(env, invited, final.token), 404, 'not_found');

  const list = await body<'GET /v1/teams'>(await env.send('/v1/teams', { token: invited.token }));
  assert.deepEqual(list.teams.map((entry) => entry.id), [team.id]);
  await failure(await env.send(`/v1/teams/${other.id}`, { token: invited.token }), 404, 'not_found');
  await failure(await env.send(`/v1/teams/${team.id}/audit`, { token: invited.token }), 403, 'forbidden');

  const pageOne = await body<'GET /v1/teams/{teamId}/audit'>(await env.send(`/v1/teams/${team.id}/audit?limit=2`, {
    token: owner.token,
  }));
  assert.equal(pageOne.entries.length, 2);
  assert.ok(pageOne.cursor);
  const pageTwo = await body<'GET /v1/teams/{teamId}/audit'>(await env.send(
    `/v1/teams/${team.id}/audit?limit=2&before=${pageOne.cursor}`, { token: owner.token },
  ));
  assert.equal(pageTwo.entries.length, 2);
  assert.ok(!pageTwo.entries.some((entry) => pageOne.entries.some((previous) => previous.id === entry.id)));
  await failure(await env.send(`/v1/teams/${other.id}/audit?before=${pageOne.cursor}`, {
    token: otherOwner.token,
  }), 404, 'not_found');
});

test('team roles protect owners, admins and audit trail', async (t) => {
  const env = await fixture(t);
  const owner = await env.user('team');
  const admin = await env.user();
  const peer = await env.user();
  const member = await env.user();
  const team = await createTeam(env, owner, 'Team');
  await join(env, admin, (await invite(env, owner, admin, team.id, 'admin')).token);
  await join(env, peer, (await invite(env, owner, peer, team.id, 'admin')).token);
  await join(env, member, (await invite(env, admin, member, team.id, 'member')).token);

  const memberRoute = (user: User) => `/v1/teams/${team.id}/members/${user.accountId}`;
  const remove = (actor: User, target: User) => env.send(memberRoute(target), { token: actor.token, method: 'DELETE' });
  await failure(await remove(owner, owner), 403, 'forbidden');
  await failure(await remove(admin, owner), 403, 'forbidden');
  await failure(await remove(admin, peer), 403, 'forbidden');
  await failure(await remove(member, peer), 403, 'forbidden');
  await failure(await env.send(memberRoute(member), {
    token: admin.token, method: 'PATCH', data: { role: 'admin' },
  }), 403, 'forbidden');

  assert.equal((await env.send(memberRoute(member), {
    token: owner.token, method: 'PATCH', data: { role: 'viewer' },
  })).status, 204);
  assert.equal((await remove(admin, member)).status, 204);
  await failure(await env.send(`/v1/teams/${team.id}`, { token: member.token }), 404, 'not_found');
  const audit = await body<'GET /v1/teams/{teamId}/audit'>(await env.send(`/v1/teams/${team.id}/audit`, {
    token: admin.token,
  }));
  const removal = audit.entries.find((entry) => entry.action === 'member_removed');
  assert.equal(removal?.actorId, admin.accountId);
  assert.equal(removal?.subjectId, member.accountId);
  assert.equal(removal?.role, 'viewer');
  assert.equal(removal?.at, env.now().toISOString());
});

test('competing invite accepts never overbook the last seat', async (t) => {
  const env = await fixture(t);
  const owner = await env.user('team');
  const team = await createTeam(env, owner, 'Seats');
  for (let index = 0; index < 3; index += 1) {
    const member = await env.user();
    assert.equal((await join(env, member, (await invite(env, owner, member, team.id, 'member')).token)).status, 200);
  }
  const a = await env.user();
  const b = await env.user();
  const inviteA = await invite(env, owner, a, team.id, 'member');
  const inviteB = await invite(env, owner, b, team.id, 'member');
  const results = await Promise.all([join(env, a, inviteA.token), join(env, b, inviteB.token)]);
  assert.deepEqual(results.map((res) => res.status).sort(), [200, 409]);
  for (const result of results) if (!result.ok) await failure(result, 409, 'seats_full');
  const roster = await body<'GET /v1/teams/{teamId}'>(await env.send(`/v1/teams/${team.id}`, { token: owner.token }));
  assert.equal(roster.seatsUsed, roster.maxSeats);
});

test('meter is account- and team-scoped, atomic, idempotent and resets at UTC midnight', async (t) => {
  const env = await fixture(t);
  const owner = await env.user('team');
  const members = [];
  const team = await createTeam(env, owner, 'Meter');
  for (let index = 0; index < 4; index += 1) {
    const member = await env.user('pro');
    const role = index === 3 ? 'viewer' : 'member';
    assert.equal((await join(env, member, (await invite(env, owner, member, team.id, role)).token)).status, 200);
    members.push(member);
  }

  const reserve = (user: User, maxTokens: number, teamId?: string, requestId = randomUUID()) =>
    env.send('/v1/internal/usage/reserve', { token: user.token, method: 'POST',
      headers: { 'x-orbit-service-key': env.serviceKey },
      data: { maxTokens, teamId, requestId },
    });
  const settle = (reservationId: string, actualTokens: number) =>
    env.send('/v1/internal/usage/settle', { method: 'POST', headers: { 'x-orbit-service-key': env.serviceKey },
      data: { reservationId, actualTokens },
    });

  const outsider = await env.user();
  await failure(await reserve(outsider, 1, team.id), 404, 'not_found');
  await failure(await reserve(outsider, 1), 403, 'model_unavailable');
  await failure(await reserve(members[3], 1, team.id), 403, 'forbidden');
  await failure(await env.send('/v1/internal/usage/reserve', {
    method: 'POST', token: owner.token, data: { maxTokens: 1, requestId: randomUUID() },
  }), 403, 'forbidden');

  const sharedRequest = randomUUID();
  const receipt = await body<'POST /v1/internal/usage/reserve'>(await reserve(owner, 100_000, team.id, sharedRequest));
  const replay = await body<'POST /v1/internal/usage/reserve'>(await reserve(owner, 100_000, team.id, sharedRequest));
  assert.equal(replay.replayed, true);
  assert.equal(replay.reservationId, receipt.reservationId);
  await failure(await reserve(owner, 99_999, team.id, sharedRequest), 409, 'usage_conflict');
  const accountLimit = await failure(await reserve(owner, 1), 429, 'quota_exhausted');
  assert.equal(accountLimit.code === 'quota_exhausted' && accountLimit.scope, 'account');
  assert.equal(accountLimit.code === 'quota_exhausted' && accountLimit.resetsAt, '2026-12-12T00:00:00.000Z');

  // Same request UUID belongs to an independent account ledger.
  const otherReceipt = await body<'POST /v1/internal/usage/reserve'>(await reserve(members[0], 100_000, team.id, sharedRequest));
  assert.notEqual(otherReceipt.reservationId, receipt.reservationId);
  assert.equal((await reserve(members[1], 100_000, team.id)).status, 200);
  const teamLimit = await failure(await reserve(members[2], 1, team.id), 429, 'quota_exhausted');
  assert.equal(teamLimit.code === 'quota_exhausted' && teamLimit.scope, 'team');
  await failure(await settle(sharedRequest, 0), 404, 'not_found');

  const results = await Promise.all([reserve(members[2], 100_000), reserve(members[2], 100_000)]);
  assert.deepEqual(results.map((res) => res.status).sort(), [200, 429]);
  await failure(await settle(receipt.reservationId, 100_001), 409, 'usage_conflict');
  const settled = await body<'POST /v1/internal/usage/settle'>(await settle(receipt.reservationId, 70_000));
  assert.equal(settled.actual, 70_000);
  const settledAgain = await body<'POST /v1/internal/usage/settle'>(await settle(receipt.reservationId, 70_000));
  assert.equal(settledAgain.replayed, true);
  assert.equal((await reserve(owner, 30_000, team.id)).status, 200);
  await failure(await reserve(owner, 1, team.id), 429, 'quota_exhausted');

  env.advance(5 * 3_600_000);
  assert.equal((await reserve(owner, 100_000, team.id)).status, 200);
});
