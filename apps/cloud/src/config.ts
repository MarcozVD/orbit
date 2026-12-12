import { createAgentTokenSigner } from './agent-token.ts';
import { createApi } from './api.ts';
import { manualBilling, stripeBilling } from './billing-provider.ts';
import { secretPattern } from './crypto.ts';
import { postgres } from './postgres.ts';

type Environment = Record<string, string | undefined>;

function secrets(env: Environment) {
  const rateKey = env.ORBIT_RATE_KEY ?? '';
  const serviceKey = env.ORBIT_SERVICE_KEY ?? '';
  const operatorKey = env.ORBIT_OPERATOR_KEY ?? '';
  const cronKey = env.CRON_SECRET ?? '';
  const keys = [rateKey, serviceKey, operatorKey, cronKey];
  if (new Set(keys).size !== keys.length || keys.some((key) => !secretPattern.test(key))) {
    throw new Error('orbit_keys_required');
  }
  return { rateKey, serviceKey, operatorKey, cronKey };
}

function allowedOrigins(env: Environment) {
  const values = env.ORBIT_ALLOWED_ORIGINS?.split(',').map((value) => value.trim()) ?? [];
  if (!values.length) throw new Error('orbit_origins_required');
  for (const value of values) {
    if (value === 'tauri://localhost' || value === 'http://tauri.localhost') continue;
    const url = new URL(value);
    const local = url.protocol === 'http:' && ['localhost', '127.0.0.1'].includes(url.hostname);
    if (url.origin !== value || (url.protocol !== 'https:' && (!local || env.VERCEL_ENV === 'production'))) {
      throw new Error('orbit_origin_invalid');
    }
  }
  return new Set(values);
}

function billingProvider(env: Environment) {
  if (!env.STRIPE_TEST_SECRET_KEY) return manualBilling;
  const url = new URL(env.ORBIT_BILLING_RETURN_URL ?? '');
  if (url.protocol !== 'https:' || url.username || url.password || !allowedOrigins(env).has(url.origin)) {
    throw new Error('orbit_billing_return_url_invalid');
  }
  return stripeBilling({
    key: env.STRIPE_TEST_SECRET_KEY,
    webhookSecret: env.STRIPE_TEST_WEBHOOK_SECRET ?? '',
    prices: { pro: env.STRIPE_TEST_PRO_PRICE_ID ?? '', team: env.STRIPE_TEST_TEAM_PRICE_ID ?? '' },
    portalConfiguration: env.STRIPE_TEST_PORTAL_CONFIG_ID ?? '',
    returnUrl: url.href,
  });
}

export function configuredApi(env: Environment) {
  const keys = secrets(env);
  const origins = allowedOrigins(env);
  const billing = billingProvider(env);
  const signAgentToken = createAgentTokenSigner(env.ORBIT_AGENT_JWT_PRIVATE_KEY ?? '');
  const { database } = postgres(env.DATABASE_URL ?? '');
  return createApi({ db: database, billing, allowedOrigins: origins, signAgentToken, ...keys, onVercel: env.VERCEL === '1' });
}
