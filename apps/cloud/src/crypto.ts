import { createHash, createHmac, randomBytes, scrypt, timingSafeEqual } from 'node:crypto';
import { ApiError } from './errors.ts';

export const secretPattern = /^[A-Za-z0-9_-]{43}$/;
export const newSecret = () => randomBytes(32).toString('base64url');

export function digest(value: string) {
  return createHash('sha256').update(value).digest('hex');
}

export function keyedDigest(key: string, value: string) {
  return createHmac('sha256', key).update(value).digest('hex');
}

export function equalSecret(a: string, b: string) {
  const left = Buffer.from(a);
  const right = Buffer.from(b);
  return left.length === right.length && timingSafeEqual(left, right);
}

let activeDerivations = 0;

async function derive(password: string, salt: string): Promise<Buffer> {
  // Each scrypt job uses about 64 MiB. Bound concurrent work per Vercel instance.
  if (activeDerivations >= 2) throw new ApiError(503, 'service_busy', undefined, { 'Retry-After': '1' });
  activeDerivations += 1;
  try {
    return await new Promise((resolve, reject) => {
      scrypt(password, salt, 64, { N: 2 ** 16, r: 8, p: 2, maxmem: 80 * 1024 ** 2 },
        (error, key) => error ? reject(error) : resolve(key));
    });
  } finally {
    activeDerivations -= 1;
  }
}

// Unknown accounts execute the same scrypt work as existing accounts.
export const unknownPasswordHash = `${'0'.repeat(32)}:${'0'.repeat(128)}`;

export async function hashPassword(password: string) {
  const salt = randomBytes(16).toString('hex');
  return `${salt}:${(await derive(password, salt)).toString('hex')}`;
}

export async function verifyPassword(password: string, encoded: string) {
  const [salt, expected] = encoded.split(':');
  return equalSecret((await derive(password, salt)).toString('hex'), expected);
}
