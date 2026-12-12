import assert from 'node:assert/strict';
import type { TestContext } from 'node:test';
import type { AgentTokenSigner } from '../src/agent-token.ts';
import { createApi } from '../src/api.ts';
import { manualBilling, type BillingProvider } from '../src/billing-provider.ts';
import type { ApiV1, ErrorResponse } from '../src/contract.ts';
import { newSecret } from '../src/crypto.ts';
import { testDatabase } from './storage.ts';

export const origin = 'https://orbit.example';
export const start = '2026-12-11T19:00:00.000Z';
const password = 'A unique sample password';

export async function fixture(t: TestContext, billing: BillingProvider = manualBilling,
  signAgentToken: AgentTokenSigner = () => { throw new Error('Missing agent token signer fixture'); }) {
  const storage = await testDatabase();
  t.after(storage.close);
  const { database } = storage;
  const operatorKey = newSecret();
  const serviceKey = newSecret();
  const cronKey = newSecret();
  let now = new Date(start);
  const api = createApi({
    db: database, billing, rateKey: newSecret(), operatorKey, serviceKey, cronKey, signAgentToken,
    clock: () => now, allowedOrigins: new Set([origin, 'tauri://localhost']), onVercel: true,
  });
  let nextIp = 1;

  function send(path: string, options: {
    method?: string; token?: string; data?: unknown; raw?: BodyInit;
    headers?: Record<string, string>; ip?: string;
  } = {}) {
    const headers = new Headers({
      'x-vercel-forwarded-for': options.ip ?? '192.0.2.1',
      ...options.headers,
    });
    if (options.token) headers.set('authorization', `Bearer ${options.token}`);
    if (options.data !== undefined) headers.set('content-type', 'application/json');
    return api(new Request(new URL(path, 'https://cloud.orbit.example'), {
      method: options.method ?? 'GET',
      headers,
      body: options.raw ?? (options.data !== undefined ? JSON.stringify(options.data) : undefined),
    }));
  }

  async function user(plan?: 'pro' | 'team') {
    const ip = `192.0.2.${nextIp++}`;
    const register = await send('/v1/auth/register', { method: 'POST', data: { password }, ip });
    const { loginId, recoveryCode } = await body<'POST /v1/auth/register'>(register, 201);
    const response = await send('/v1/auth/login', { method: 'POST', data: { loginId, password }, ip });
    const session = await body<'POST /v1/auth/login'>(response);
    if (plan) {
      const changed = await send('/v1/operator/plan', {
        method: 'POST', token: operatorKey, data: { accountId: session.accountId, plan }, ip,
      });
      assert.equal(changed.status, 200);
    }
    return { loginId, password, recoveryCode, ...session };
  }

  return {
    send, user, database, operatorKey, serviceKey, cronKey,
    now: () => now,
    advance(ms: number) { now = new Date(now.getTime() + ms); },
  };
}

export async function body<K extends keyof ApiV1>(res: Response, status = 200): Promise<ApiV1[K]['response']> {
  assert.equal(res.status, status, await res.clone().text());
  return res.json();
}

export async function failure(res: Response, status: number, code: ErrorResponse['code']): Promise<ErrorResponse> {
  assert.equal(res.status, status, await res.clone().text());
  const error: ErrorResponse = await res.json();
  assert.equal(error.code, code);
  return error;
}
