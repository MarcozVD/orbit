import assert from 'node:assert/strict';
import { createHash, createPublicKey, generateKeyPairSync, randomUUID, verify } from 'node:crypto';
import test from 'node:test';
import { createAgentTokenSigner } from '../src/agent-token.ts';
import { configuredApi } from '../src/config.ts';
import { newSecret } from '../src/crypto.ts';
import { gracePeriodMs } from '../src/plans.ts';
import { body, failure, fixture, origin } from './fixture.ts';

const { privateKey, publicKey } = generateKeyPairSync('rsa', {
  modulusLength: 2048,
  privateKeyEncoding: { format: 'pem', type: 'pkcs8' },
  publicKeyEncoding: { format: 'pem', type: 'spki' },
});
const signAgentToken = createAgentTokenSigner(privateKey);
type Fixture = Awaited<ReturnType<typeof fixture>>;

function requestToken(env: Fixture, token: string, data?: unknown) {
  return env.send('/v1/agent-token', { method: 'POST', token, data, ip: '192.0.2.200' });
}

function decode(segment: string) {
  return JSON.parse(Buffer.from(segment, 'base64url').toString('utf8'));
}

test('issues a short RS256 token with an opaque account ID and a stable key ID', async (t) => {
  const env = await fixture(t, undefined, signAgentToken);
  const user = await env.user('pro');
  const res = await requestToken(env, user.token);
  assert.equal(res.headers.get('cache-control'), 'no-store');
  const { token, expiresAt } = await body<'POST /v1/agent-token'>(res);
  const [header, payload, signature] = token.split('.');
  assert.ok(verify('RSA-SHA256', Buffer.from(`${header}.${payload}`), publicKey, Buffer.from(signature, 'base64url')));
  const keyDer = createPublicKey(publicKey).export({ format: 'der', type: 'spki' });
  const kid = createHash('sha256').update(keyDer).digest('base64url');
  assert.deepEqual(decode(header), { alg: 'RS256', typ: 'JWT', kid });

  const iat = env.now().getTime() / 1000;
  const { jti, ...claims } = decode(payload);
  assert.match(jti, /^[0-9a-f-]{36}$/);
  assert.deepEqual(claims, { iss: 'orbit', aud: 'agentd', sub: user.accountId, plan: 'pro', iat, exp: iat + 600 });
  assert.notEqual(claims.sub, user.loginId);
  assert.equal(Date.parse(expiresAt), claims.exp * 1000);

  const next = await body<'POST /v1/agent-token'>(await requestToken(env, user.token, {}));
  assert.equal(decode(next.token.split('.')[0]).kid, kid);
  assert.notEqual(decode(next.token.split('.')[1]).jti, jti);
});

test('rejects missing sessions, revoked sessions and a deleted account', async (t) => {
  const env = await fixture(t, undefined, signAgentToken);
  const user = await env.user('pro');
  await failure(await requestToken(env, ''), 401, 'unauthorized');
  await failure(await requestToken(env, newSecret()), 401, 'unauthorized');
  const logout = await env.send('/v1/auth/logout', { method: 'POST', token: user.token });
  assert.equal(logout.status, 204);
  await failure(await requestToken(env, user.token), 401, 'unauthorized');

  const deleted = await env.user();
  await env.database.transaction(async (tx) => {
    await tx.rows('DELETE FROM sessions WHERE account_id = $1', [deleted.accountId]);
    await tx.rows('DELETE FROM account_plans WHERE account_id = $1', [deleted.accountId]);
    await tx.rows('DELETE FROM accounts WHERE id = $1', [deleted.accountId]);
  });
  await failure(await requestToken(env, deleted.token), 401, 'unauthorized');
});

test('uses the effective plan at the downgrade boundary', async (t) => {
  const env = await fixture(t, undefined, signAgentToken);
  const user = await env.user('team');
  const free = await env.user();
  await failure(await requestToken(env, free.token), 403, 'model_unavailable');

  async function downgrade(plan: 'pro' | 'free') {
    assert.equal((await env.send('/v1/operator/plan', {
      method: 'POST', token: env.operatorKey, data: { accountId: user.accountId, plan },
    })).status, 200);
  }
  async function planInToken() {
    const { token } = await body<'POST /v1/agent-token'>(await requestToken(env, user.token));
    return decode(token.split('.')[1]).plan;
  }

  await downgrade('pro');
  env.advance(gracePeriodMs - 1);
  assert.equal(await planInToken(), 'team');
  env.advance(1);
  assert.equal(await planInToken(), 'pro');
  await downgrade('free');
  env.advance(gracePeriodMs);
  await failure(await requestToken(env, user.token), 403, 'model_unavailable');
});

test('allows team context only for members with active model rights', async (t) => {
  const env = await fixture(t, undefined, signAgentToken);
  const owner = await env.user('team');
  const invited = await env.user();
  const { id: teamId } = await body<'POST /v1/teams'>(await env.send('/v1/teams', {
    method: 'POST', token: owner.token, data: { name: 'Team' },
  }), 201);
  await failure(await requestToken(env, invited.token, { teamId }), 404, 'not_found');
  await failure(await requestToken(env, owner.token, { teamId: randomUUID() }), 404, 'not_found');

  const invitation = await body<'POST /v1/teams/{teamId}/invitations'>(await env.send(`/v1/teams/${teamId}/invitations`, {
    method: 'POST', token: owner.token, data: { accountId: invited.accountId, role: 'viewer' },
  }), 201);
  assert.equal((await env.send('/v1/invitations/accept', {
    method: 'POST', token: invited.token, data: { token: invitation.token },
  })).status, 200);
  await failure(await requestToken(env, invited.token, { teamId }), 403, 'forbidden');
  assert.equal((await env.send(`/v1/teams/${teamId}/members/${invited.accountId}`, {
    method: 'PATCH', token: owner.token, data: { role: 'member' },
  })).status, 204);

  const { token } = await body<'POST /v1/agent-token'>(await requestToken(env, invited.token, { teamId }));
  const claims = decode(token.split('.')[1]);
  assert.equal(claims.sub, invited.accountId);
  assert.equal(claims.plan, 'team');
  assert.equal(claims.teamId, teamId);
  await failure(await requestToken(env, invited.token), 403, 'model_unavailable');

  assert.equal((await env.send('/v1/operator/plan', {
    method: 'POST', token: env.operatorKey, data: { accountId: owner.accountId, plan: 'pro' },
  })).status, 200);
  env.advance(gracePeriodMs);
  await failure(await requestToken(env, invited.token, { teamId }), 403, 'team_required');
});

test('validates the request, supports the Vercel rewrite and limits issuance by network', async (t) => {
  const env = await fixture(t, undefined, signAgentToken);
  const user = await env.user('pro');
  await failure(await requestToken(env, user.token, { teamId: 'invalid' }), 400, 'invalid_input');
  await failure(await requestToken(env, user.token, { plan: 'team' }), 400, 'invalid_input');
  for (let i = 0; i < 13; i++) {
    assert.equal((await env.send('/api/orbit?__orbit_path=agent-token', {
      method: 'POST', token: user.token, ip: '192.0.2.200',
    })).status, 200);
  }
  const denied = await requestToken(env, user.token);
  assert.equal(denied.headers.get('retry-after'), '60');
  await failure(denied, 429, 'rate_limited');
});

test('startup rejects absent, malformed, public, weak RSA and non-RSA signing keys', () => {
  const env = {
    ORBIT_RATE_KEY: newSecret(), ORBIT_SERVICE_KEY: newSecret(), ORBIT_OPERATOR_KEY: newSecret(), CRON_SECRET: newSecret(),
    ORBIT_ALLOWED_ORIGINS: origin, DATABASE_URL: 'postgres://orbit:example@localhost/orbit',
  };
  const privateKeyEncoding = { format: 'pem', type: 'pkcs8' } as const;
  const weak = generateKeyPairSync('rsa', { modulusLength: 1024 }).privateKey.export(privateKeyEncoding).toString();
  const other = generateKeyPairSync('ed25519').privateKey.export(privateKeyEncoding).toString();
  for (const key of [undefined, 'invalid', publicKey, weak, other]) {
    assert.throws(() => configuredApi({ ...env, ORBIT_AGENT_JWT_PRIVATE_KEY: key }));
  }
  assert.equal(typeof configuredApi({ ...env, ORBIT_AGENT_JWT_PRIVATE_KEY: privateKey }), 'function');
});
