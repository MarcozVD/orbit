import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { createHmac, generateKeyPairSync, randomBytes, sign } from 'node:crypto';
import { mkdtemp, rm, writeFile } from 'node:fs/promises';
import { createServer } from 'node:net';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import test from 'node:test';
import { setTimeout as delay } from 'node:timers/promises';
import { createAgentTokenSigner } from '../src/agent-token.ts';
import { body, fixture } from './fixture.ts';

async function loopbackPort() {
  const socket = createServer();
  return new Promise<number>((done, fail) => {
    socket.once('error', fail);
    socket.listen(0, '127.0.0.1', () => {
      const address = socket.address();
      assert.ok(address && typeof address === 'object');
      socket.close((error) => error ? fail(error) : done(address.port));
    });
  });
}

test('agentd accepts a JWT minted by Cloud and rejects invalid algorithm, expiry and lifetime', async (t) => {
  assert.ok(process.env.ORBIT_TEST_AGENTD_BIN, 'Set ORBIT_TEST_AGENTD_BIN to the compiled agentd binary.');
  const binary = resolve(process.env.ORBIT_TEST_AGENTD_BIN);
  const { privateKey, publicKey } = generateKeyPairSync('rsa', {
    modulusLength: 2048,
    privateKeyEncoding: { format: 'pem', type: 'pkcs8' },
    publicKeyEncoding: { format: 'pem', type: 'spki' },
  });
  const env = await fixture(t, undefined, createAgentTokenSigner(privateKey));
  env.advance(Date.now() - env.now().getTime() - 660_000);
  const user = await env.user('pro');
  async function issue() {
    return (await body<'POST /v1/agent-token'>(await env.send('/v1/agent-token', {
      method: 'POST', token: user.token,
    }))).token;
  }
  const expired = await issue();
  env.advance(660_000);
  const valid = await issue();

  const temp = await mkdtemp(join(tmpdir(), 'orbit-agentd-contract-'));
  const controller = new AbortController();
  let stopped = Promise.resolve();
  t.after(async () => {
    controller.abort();
    await stopped;
    await rm(temp, { recursive: true, force: true });
  });
  const port = await loopbackPort();
  await writeFile(join(temp, 'public.pem'), publicKey);
  await writeFile(join(temp, 'agentd.toml'), `bind = "127.0.0.1:${port}"
[auth]
alg = "RS256"
public_key_file = "public.pem"
issuer = "orbit"
audience = "agentd"
`);
  const child = spawn(binary, ['--config', 'agentd.toml'], {
    cwd: temp,
    env: { SystemRoot: process.env.SystemRoot },
    stdio: ['ignore', 'ignore', 'pipe'],
    signal: controller.signal,
  });
  // Agentd runs with no provider keys and the test never sends a usable model request.
  stopped = new Promise<void>((done) => child.once('close', () => done()));
  let error = '';
  child.stderr.setEncoding('utf8').on('data', (chunk) => { error += chunk; });
  child.on('error', (failure) => { error += failure.message; });

  const base = `http://127.0.0.1:${port}`;
  let ready = false;
  for (let i = 0; i < 100 && child.exitCode === null && !error; i++) {
    const health = await fetch(`${base}/healthz`, { signal: AbortSignal.timeout(500) }).catch(() => null);
    if (health?.ok) { ready = true; break; }
    await delay(50);
  }
  assert.ok(ready, `agentd failed to start: ${error}`);

  function chat(token: string) {
    return fetch(`${base}/v1/chat`, {
      method: 'POST', headers: { authorization: `Bearer ${token}`, 'content-type': 'application/json' },
      body: '{', signal: AbortSignal.timeout(5000),
    });
  }
  // Authentication runs before JSON extraction. Only an accepted bearer reaches the 400.
  assert.equal((await chat(valid)).status, 400);
  assert.equal((await chat(expired)).status, 401);

  const [header, payload] = valid.split('.');
  const claims = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8'));
  const tooLong = `${header}.${Buffer.from(JSON.stringify({ ...claims, exp: claims.iat + 3601 })).toString('base64url')}`;
  assert.equal((await chat(`${tooLong}.${sign('RSA-SHA256', Buffer.from(tooLong), privateKey).toString('base64url')}`)).status, 401);

  const otherAlg = `${Buffer.from(JSON.stringify({ alg: 'HS256', typ: 'JWT' })).toString('base64url')}.${payload}`;
  const mac = createHmac('sha256', randomBytes(32)).update(otherAlg).digest('base64url');
  assert.equal((await chat(`${otherAlg}.${mac}`)).status, 401);
});
