import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import test from 'node:test';
import { newSecret } from '../src/crypto.ts';
import { activePlan, entitlementsFor, gracePeriodMs, manualPlan, plans } from '../src/plans.ts';
import { fixture, body, failure, origin, start } from './fixture.ts';

test('catalog and deterministic plan transitions at the grace boundary', async (t) => {
  const env = await fixture(t);
  const catalog = await body<'GET /v1/plans'>(await env.send('/v1/plans'));
  assert.deepEqual(catalog, { plans, billingMode: 'manual' });
  assert.equal(plans.free.maxProfiles, 2);
  assert.equal(plans.pro.maxProfiles, null);
  assert.equal(plans.team.maxSeats, 5);
  const now = new Date(start);
  const pro = manualPlan(activePlan('free'), 'pro', now);
  const team = manualPlan(pro, 'team', now);
  const pending = manualPlan(team, 'free', now);
  const before = new Date(now.getTime() + gracePeriodMs - 1);
  const boundary = new Date(now.getTime() + gracePeriodMs);
  assert.equal(entitlementsFor(pending, before).plan, 'team');
  assert.equal(entitlementsFor(pending, boundary).plan, 'free');
  assert.deepEqual(manualPlan(pending, 'free', before), pending);
  assert.deepEqual(manualPlan(pending, 'team', before), team);
});

test('manual billing reports mode, denies self-upgrade and downgrades without touching account data', async (t) => {
  const env = await fixture(t);
  const user = await env.user('team');
  const auth = { token: user.token };
  await failure(await env.send('/v1/operator/plan', { method: 'POST', ...auth,
    data: { accountId: user.accountId, plan: 'pro' } }), 403, 'forbidden');
  await failure(await env.send('/v1/billing/checkout', { method: 'POST', ...auth,
    data: { plan: 'pro' } }), 409, 'billing_manual');
  const team = await body<'POST /v1/teams'>(await env.send('/v1/teams', { method: 'POST', ...auth,
    data: { name: 'Sample team' } }), 201);
  const changed = await body<'POST /v1/operator/plan'>(await env.send('/v1/operator/plan', {
    token: env.operatorKey, method: 'POST', data: { accountId: user.accountId, plan: 'pro' },
  }));
  assert.equal(changed.plan, 'team');
  assert.equal(changed.transition?.plan, 'pro');
  env.advance(gracePeriodMs);
  const rights = await body<'GET /v1/entitlements'>(await env.send(`/v1/entitlements?teamId=${team.id}`, auth));
  assert.equal(rights.plan, 'pro');
  assert.equal(rights.team?.active, false);
  assert.equal(rights.canUseIncludedModel, false);
  const roster = await body<'GET /v1/teams/{teamId}'>(await env.send(`/v1/teams/${team.id}`, auth));
  assert.equal(roster.name, 'Sample team');
  assert.equal(roster.active, false);
});

test('registration issues unique identifiers, login and recovery protect credentials and revoke sessions', async (t) => {
  const env = await fixture(t);
  const user = await env.user();
  const other = await env.user();
  assert.notEqual(user.accountId, other.accountId);
  assert.notEqual(user.accountId, user.loginId);
  assert.notEqual(other.recoveryCode, user.recoveryCode);
  for (const loginId of [user.loginId, randomUUID()]) {
    await failure(await env.send('/v1/auth/login', { method: 'POST',
      data: { loginId, password: 'A different password 123' } }), 401, 'invalid_credentials');
  }
  await failure(await env.send('/v1/auth/login', {
    method: 'POST', data: { loginId: user.accountId, password: user.password },
  }), 401, 'invalid_credentials');

  const replacement = 'My new sample password';
  const recovery = { method: 'POST', data: { loginId: user.loginId, password: replacement } };
  await failure(await env.send('/v1/auth/recover', {
    ...recovery, data: { ...recovery.data, recoveryCode: other.recoveryCode },
  }), 401, 'invalid_credentials');

  const redeem = () => env.send('/v1/auth/recover', {
    ...recovery, data: { ...recovery.data, recoveryCode: user.recoveryCode },
  });
  const responses = await Promise.all([redeem(), redeem()]);
  assert.deepEqual(responses.map((res) => res.status).sort(), [200, 401]);
  const success = responses.find((res) => res.ok);
  assert.ok(success);
  const rotated = await body<'POST /v1/auth/recover'>(success);
  assert.notEqual(rotated.recoveryCode, user.recoveryCode);

  await failure(await env.send('/v1/entitlements', { token: user.token }), 401, 'unauthorized');
  await failure(await env.send('/v1/auth/login', {
    method: 'POST', data: { loginId: user.loginId, password: user.password },
  }), 401, 'invalid_credentials');
  const login = () => env.send('/v1/auth/login', {
    method: 'POST', data: { loginId: user.loginId, password: replacement },
  });
  const loggedIn = await body<'POST /v1/auth/login'>(await login());
  assert.equal(loggedIn.accountId, user.accountId);
  assert.equal((await env.send('/v1/auth/logout', { method: 'POST', token: loggedIn.token })).status, 204);
  await failure(await env.send('/v1/entitlements', { token: loggedIn.token }), 401, 'unauthorized');

  const expiring = await body<'POST /v1/auth/login'>(await login());
  env.advance(Date.parse(expiring.expiresAt) - Date.parse(start));
  await failure(await env.send('/v1/entitlements', { token: expiring.token }), 401, 'unauthorized');
  const stored = JSON.stringify(await env.database.rows('SELECT * FROM accounts'));
  assert.ok(!stored.includes(user.password));
  assert.ok(!stored.includes(rotated.recoveryCode));
});

test('CORS, malformed inputs, body limits and IP rate limits fail closed', async (t) => {
  const env = await fixture(t);
  const blocked = await env.send('/v1/plans', { headers: { origin: 'https://unrelated.example' } });
  await failure(blocked, 403, 'origin_forbidden');
  assert.equal(blocked.headers.get('access-control-allow-origin'), null);
  const allowed = await env.send('/v1/plans', { headers: { origin } });
  assert.equal(allowed.headers.get('access-control-allow-origin'), origin);
  assert.equal(allowed.headers.get('cache-control'), 'no-store');
  assert.equal(allowed.headers.get('x-content-type-options'), 'nosniff');
  const preflight = await env.send('/v1/entitlements', {
    method: 'OPTIONS', headers: { origin, 'access-control-request-method': 'GET',
      'access-control-request-headers': 'Authorization' },
  });
  assert.equal(preflight.status, 204);
  assert.equal(preflight.headers.get('access-control-allow-methods'), 'GET');
  await failure(await env.send('/v1/internal/usage/reserve', {
    method: 'OPTIONS', headers: { origin, 'access-control-request-method': 'POST',
      'access-control-request-headers': 'X-Orbit-Service-Key' },
  }), 403, 'origin_forbidden');

  const req = (raw: string, contentType = 'application/json') => env.send('/v1/auth/login', {
    method: 'POST', raw, headers: { 'content-type': contentType },
  });
  await failure(await req('{"loginId":'), 400, 'invalid_input');
  await failure(await req(JSON.stringify({ loginId: randomUUID(), password: 'a sample password', extra: true })),
    400, 'invalid_input');
  await failure(await req('[]', 'text/plain'), 400, 'invalid_input');
  await failure(await req(' '.repeat(8193)), 413, 'payload_too_large');
  await failure(await env.send('/v1/entitlements?teamId=a&teamId=b', { token: newSecret() }), 400, 'invalid_input');
  await failure(await env.send('/v1/teams/not-a-uuid', { token: newSecret() }), 400, 'invalid_input');
  assert.equal((await env.send('/api/orbit?__orbit_path=plans')).status, 200);

  for (let hit = 0; hit < 11; hit += 1) assert.equal((await req('{}')).status, 400);
  const limited = await env.send('/v1/auth/login', { method: 'POST', data: {},
    headers: { 'x-forwarded-for': '198.51.100.32' } });
  await failure(limited, 429, 'rate_limited');
  assert.equal(limited.headers.get('retry-after'), '60');
  assert.equal((await env.send('/v1/auth/login', { method: 'POST', data: {}, ip: '198.51.100.32' })).status, 400);
  env.advance(60_000);
  assert.equal((await req('{}')).status, 400);
});

test('authentication rate limits survive IP rotation and combine IPv6 addresses from the same network', async (t) => {
  const env = await fixture(t);
  const user = await env.user();
  const attempt = (ip: string, password: string, loginId = user.loginId) => env.send('/v1/auth/login', {
    method: 'POST', ip, data: { loginId, password },
  });
  for (let index = 1; index <= 7; index += 1) {
    await failure(await attempt(`198.51.100.${index}`, 'incorrect password'), 401, 'invalid_credentials');
  }
  await failure(await attempt('203.0.113.1', user.password), 429, 'rate_limited');
  const other = await env.user();
  assert.equal((await attempt('203.0.113.1', other.password, other.loginId)).status, 200);
  env.advance(60_000);
  assert.equal((await attempt('203.0.113.1', user.password)).status, 200);

  const invalid = (ip: string) => env.send('/v1/auth/login', { method: 'POST', ip, data: {} });
  for (let index = 1; index <= 15; index += 1) {
    assert.equal((await invalid(`2001:db8:1234:abcd::${index.toString(16)}`)).status, 400);
  }
  await failure(await invalid('2001:0db8:1234:abcd:ffff:0:0:1'), 429, 'rate_limited');
  assert.equal((await invalid('2001:db8:1234:abce::1')).status, 400);
});

test('login keeps at most ten sessions and the scheduled cleanup requires its own key', async (t) => {
  const env = await fixture(t);
  const user = await env.user();
  let latest = user.token;
  for (let index = 0; index < 10; index += 1) {
    env.advance(60_000);
    const login = await body<'POST /v1/auth/login'>(await env.send('/v1/auth/login', {
      method: 'POST', data: { loginId: user.loginId, password: user.password },
    }));
    latest = login.token;
  }
  await failure(await env.send('/v1/entitlements', { token: user.token }), 401, 'unauthorized');
  assert.equal((await env.send('/v1/entitlements', { token: latest })).status, 200);
  const sessions = await env.database.rows<{ count: number }>('SELECT CAST(COUNT(*) AS INTEGER) AS count FROM sessions');
  assert.equal(sessions[0].count, 10);

  env.advance(31 * 86_400_000);
  await failure(await env.send('/v1/internal/prune', { token: env.operatorKey }), 403, 'forbidden');
  assert.equal((await env.send('/v1/internal/prune', { token: env.cronKey })).status, 204);
  assert.deepEqual(await env.database.rows('SELECT token_hash FROM sessions'), []);
  assert.equal((await env.database.rows('SELECT id FROM accounts')).length, 1);
});
