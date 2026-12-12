import { isIP } from 'node:net';
import type { z } from 'zod';
import { equalSecret, keyedDigest, secretPattern } from './crypto.ts';
import { first, type Query } from './database.ts';
import { ApiError } from './errors.ts';

export function validate<T>(schema: z.ZodType<T>, value: unknown): T {
  const parsed = schema.safeParse(value);
  if (!parsed.success) throw new ApiError(400, 'invalid_input');
  return parsed.data;
}

export function queryParams<T>(schema: z.ZodType<T>, url: URL, rewritten: boolean) {
  const params = [...url.searchParams].filter(([key]) => !rewritten || key !== '__orbit_path');
  if (new Set(params.map(([key]) => key)).size !== params.length) throw new ApiError(400, 'invalid_input');
  return validate(schema, Object.fromEntries(params));
}

export async function readBody(request: Request, limit: number) {
  const length = request.headers.get('content-length');
  if (length !== null) {
    if (!/^\d+$/.test(length)) throw new ApiError(400, 'invalid_input');
    if (Number(length) > limit) throw new ApiError(413, 'payload_too_large');
  }
  if (!request.body) throw new ApiError(400, 'invalid_input');
  if (request.headers.get('content-type')?.split(';', 1)[0].trim().toLowerCase() !== 'application/json') {
    throw new ApiError(400, 'invalid_input');
  }

  const reader = request.body.getReader();
  const chunks: Uint8Array[] = [];
  let bytes = 0;
  try {
    for (;;) {
      const chunk = await reader.read();
      if (chunk.done) return Buffer.concat(chunks, bytes);
      bytes += chunk.value.byteLength;
      if (bytes > limit) {
        void reader.cancel().catch(() => undefined);
        throw new ApiError(413, 'payload_too_large');
      }
      chunks.push(chunk.value);
    }
  } finally {
    reader.releaseLock();
  }
}

export async function json<T>(request: Request, schema: z.ZodType<T>) {
  const data = await readBody(request, 8192);
  let value: unknown;
  try {
    value = JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(data));
  } catch {
    throw new ApiError(400, 'invalid_input');
  }
  return validate(schema, value);
}

export function bearer(request: Request) {
  const token = request.headers.get('authorization')?.match(/^Bearer ([A-Za-z0-9_-]{43})$/i)?.[1];
  if (!token) throw new ApiError(401, 'unauthorized', undefined, { 'WWW-Authenticate': 'Bearer' });
  return token;
}

export function requireKey(value: string | null, expected: string) {
  if (!value || !secretPattern.test(value) || !equalSecret(value, expected)) {
    throw new ApiError(403, 'forbidden');
  }
}

export function clientNetwork(request: Request, onVercel: boolean) {
  // Only Vercel supplies this header in a deployed instance. Local callers share one bucket.
  const ip = onVercel ? request.headers.get('x-vercel-forwarded-for') ?? '' : '';
  if (isIP(ip) === 4) return ip;
  if (isIP(ip) !== 6 || !/^[a-f0-9:.]+$/i.test(ip)) return 'unknown';

  const canonical = new URL(`http://[${ip}]`).hostname.slice(1, -1);
  const [head, tail] = canonical.split('::');
  const firstWords = head ? head.split(':') : [];
  const lastWords = tail ? tail.split(':') : [];
  const words = tail === undefined ? firstWords
    : [...firstWords, ...Array<string>(8 - firstWords.length - lastWords.length).fill('0'), ...lastWords];

  if (words.slice(0, 6).join(':') === '0:0:0:0:0:ffff') {
    const high = Number.parseInt(words[6], 16);
    const low = Number.parseInt(words[7], 16);
    return [high >> 8, high & 255, low >> 8, low & 255].join('.');
  }
  return `${words.slice(0, 4).join(':')}/64`;
}

export async function rateLimit(db: Query, now: Date, scope: string, subject: string, limit: number, secret: string) {
  const windowEndMs = (Math.floor(now.getTime() / 60_000) + 1) * 60_000;
  const windowEnd = new Date(windowEndMs).toISOString();
  const bucket = keyedDigest(secret, `rate:${scope}:${subject}:${windowEnd}`);
  const hit = await first<{ hits: number }>(db, `
    INSERT INTO rate_limits (bucket, window_end, hits) VALUES ($1, $2, 1)
    ON CONFLICT (bucket, window_end) DO UPDATE SET hits = rate_limits.hits + 1
      WHERE rate_limits.hits < $3
    RETURNING hits
  `, [bucket, windowEnd, limit]);
  if (!hit) {
    throw new ApiError(429, 'rate_limited', undefined, {
      'Retry-After': String(Math.ceil((windowEndMs - now.getTime()) / 1000)),
    });
  }
}

export function response(request: Request, allowedOrigins: ReadonlySet<string>, status: number,
  body?: unknown, extra?: Record<string, string>) {
  const headers = new Headers({
    'Cache-Control': 'no-store',
    'Content-Security-Policy': "default-src 'none'; frame-ancestors 'none'",
    'Referrer-Policy': 'no-referrer',
    'Strict-Transport-Security': 'max-age=31536000',
    'X-Content-Type-Options': 'nosniff',
    'X-Frame-Options': 'DENY',
    'Vary': 'Origin, Access-Control-Request-Method, Access-Control-Request-Headers',
    ...extra,
  });
  const origin = request.headers.get('origin');
  if (origin && allowedOrigins.has(origin)) {
    headers.set('Access-Control-Allow-Origin', origin);
    headers.set('Access-Control-Expose-Headers', 'Retry-After');
  }
  return body === undefined ? new Response(null, { status, headers }) : Response.json(body, { status, headers });
}
