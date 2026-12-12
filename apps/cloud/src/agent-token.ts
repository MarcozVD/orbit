import { constants, createHash, createPrivateKey, createPublicKey, randomUUID, sign } from 'node:crypto';
import type { PlanId } from './plans.ts';

const lifetimeSeconds = 600;
const algorithm = 'RS256';
const issuer = 'orbit';
const audience = 'agentd';

function encode(value: object) {
  return Buffer.from(JSON.stringify(value)).toString('base64url');
}

export function createAgentTokenSigner(pem: string) {
  const key = createPrivateKey(pem);
  if (key.asymmetricKeyType !== 'rsa' || (key.asymmetricKeyDetails?.modulusLength ?? 0) < 2048) {
    throw new Error('orbit_agent_jwt_key_invalid');
  }

  const publicKey = createPublicKey(key).export({ format: 'der', type: 'spki' });
  const kid = createHash('sha256').update(publicKey).digest('base64url');
  const header = encode({ alg: algorithm, typ: 'JWT', kid });

  return (accountId: string, plan: PlanId, now: Date, teamId?: string) => {
    const iat = Math.floor(now.getTime() / 1000);
    const exp = iat + lifetimeSeconds;
    const payload = encode({ iss: issuer, aud: audience, sub: accountId, plan, iat, exp, jti: randomUUID(), teamId });
    const input = `${header}.${payload}`;
    const signature = sign('sha256', Buffer.from(input), { key, padding: constants.RSA_PKCS1_PADDING });
    return { token: `${input}.${signature.toString('base64url')}`, expiresAt: new Date(exp * 1000).toISOString() };
  };
}

export type AgentTokenSigner = ReturnType<typeof createAgentTokenSigner>;
