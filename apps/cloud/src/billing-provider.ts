import { createHmac } from 'node:crypto';
import { z } from 'zod';
import { equalSecret } from './crypto.ts';
import { ApiError } from './errors.ts';
import type { PaidPlan } from './plans.ts';

const stripeVersion = '2026-11-18.endive';
const unixTime = z.number().int().min(0).max(4_102_444_800);
const subscriptionId = z.string().regex(/^sub_[A-Za-z0-9]{1,128}$/);
const checkoutId = z.string().regex(/^cs_test_[A-Za-z0-9]{1,160}$/);
const customerId = z.string().regex(/^cus_[A-Za-z0-9]{1,128}$/);
const subscriptionTypes = [
  'customer.subscription.created', 'customer.subscription.updated', 'customer.subscription.deleted',
] as const;
const eventEnvelope = z.object({
  id: z.string().regex(/^evt_[A-Za-z0-9]{1,128}$/),
  type: z.string().max(120),
  livemode: z.literal(false),
  data: z.object({ object: z.unknown() }),
});

const subscriptionObject = z.object({
  id: subscriptionId,
  livemode: z.literal(false),
  customer: customerId,
  status: z.enum(['incomplete', 'incomplete_expired', 'trialing', 'active', 'past_due', 'canceled', 'unpaid', 'paused']),
  cancel_at: unixTime.nullable(),
  cancel_at_period_end: z.boolean(),
  metadata: z.object({ orbit_checkout: z.uuid().optional() }),
  items: z.object({
    data: z.array(z.object({
      current_period_end: unixTime,
      price: z.object({ id: z.string(), livemode: z.literal(false) }),
      quantity: z.literal(1),
    })).length(1),
  }),
});

const checkoutObject = z.object({
  id: checkoutId,
  livemode: z.literal(false),
  status: z.enum(['open', 'complete', 'expired']),
  url: z.string().nullable(),
});
const portalObject = z.object({ livemode: z.literal(false), url: z.string() });

export interface Checkout {
  id: string;
  url: string | null;
  status: 'open' | 'complete' | 'expired';
}

export interface Subscription {
  id: string;
  customer: string;
  checkoutId?: string;
  plan: PaidPlan | null;
  status: z.infer<typeof subscriptionObject>['status'];
  cancelAt: string | null;
}

export interface SubscriptionEvent {
  id: string;
  subscriptionId: string;
  checkoutId?: string;
}

export interface BillingProvider {
  readonly mode: 'manual' | 'stripe_test';
  createCheckout(intent: { id: string; plan: PaidPlan }): Promise<Checkout>;
  checkout(id: string): Promise<Checkout>;
  portal(customer: string): Promise<string>;
  verifyWebhook(body: Buffer, signature: string | null, now: Date): SubscriptionEvent | null;
  subscription(id: string): Promise<Subscription>;
}

function manualOnly(): never {
  throw new ApiError(409, 'billing_manual');
}

export const manualBilling: BillingProvider = {
  mode: 'manual',
  async createCheckout() { return manualOnly(); },
  async checkout() { return manualOnly(); },
  async portal() { return manualOnly(); },
  verifyWebhook: manualOnly,
  async subscription() { return manualOnly(); },
};

export interface StripeConfig {
  key: string;
  webhookSecret: string;
  prices: Record<PaidPlan, string>;
  portalConfiguration: string;
  returnUrl: string;
}

function verifySignature(body: Buffer, header: string | null, secret: string, now: Date) {
  const parts = header && header.length <= 2048 ? header.split(',') : [];
  const timestamps = parts.filter((part) => part.startsWith('t='));
  const timestamp = timestamps[0]?.slice(2) ?? '';
  if (timestamps.length !== 1 || !/^\d{1,12}$/.test(timestamp)
      || Math.abs(now.getTime() / 1000 - Number(timestamp)) > 300) {
    throw new ApiError(400, 'invalid_signature');
  }

  const expected = createHmac('sha256', secret).update(`${timestamp}.`).update(body).digest('hex');
  const verified = parts.some((part) => /^v1=[a-f0-9]{64}$/.test(part) && equalSecret(part.slice(3), expected));
  if (!verified) throw new ApiError(400, 'invalid_signature');
}

function stripeUrl(value: string, host: string) {
  let url: URL;
  try {
    url = new URL(value);
  } catch {
    throw new ApiError(502, 'stripe_unavailable');
  }
  if (url.origin !== `https://${host}` || url.username || url.password) {
    throw new ApiError(502, 'stripe_unavailable');
  }
  return url.href;
}

export function stripeBilling(config: StripeConfig, request = fetch): BillingProvider {
  if (!/^(sk|rk)_test_[A-Za-z0-9]+$/.test(config.key)) throw new Error('stripe_test_key_required');
  if (!/^whsec_[A-Za-z0-9]+$/.test(config.webhookSecret)) throw new Error('stripe_webhook_secret_required');
  if (config.prices.pro === config.prices.team
      || !Object.values(config.prices).every((price) => /^price_[A-Za-z0-9]+$/.test(price))) {
    throw new Error('stripe_test_prices_required');
  }
  if (!/^bpc_[A-Za-z0-9]+$/.test(config.portalConfiguration)) throw new Error('stripe_test_portal_required');

  async function call<T>(path: string, response: z.ZodType<T>, form?: URLSearchParams, idempotencyKey?: string) {
    try {
      const result = await request(`https://api.stripe.com/v1/${path}`, {
        method: form ? 'POST' : 'GET',
        headers: {
          Authorization: `Bearer ${config.key}`,
          'Stripe-Version': stripeVersion,
          ...(idempotencyKey ? { 'Idempotency-Key': idempotencyKey } : {}),
        },
        body: form,
        redirect: 'error',
        signal: AbortSignal.timeout(5000),
      });
      if (!result.ok) throw new ApiError(502, 'stripe_unavailable');
      return response.parse(await result.json());
    } catch {
      throw new ApiError(502, 'stripe_unavailable');
    }
  }

  function mapCheckout(object: z.infer<typeof checkoutObject>): Checkout {
    return { id: object.id, status: object.status, url: object.url ? stripeUrl(object.url, 'checkout.stripe.com') : null };
  }

  return {
    mode: 'stripe_test',
    async createCheckout(intent) {
      const form = new URLSearchParams({
        mode: 'subscription',
        success_url: config.returnUrl,
        cancel_url: config.returnUrl,
        'line_items[0][price]': config.prices[intent.plan],
        'line_items[0][quantity]': '1',
        'subscription_data[metadata][orbit_checkout]': intent.id,
      });
      return mapCheckout(await call('checkout/sessions', checkoutObject, form, `orbit-checkout-${intent.id}`));
    },
    async checkout(id) {
      return mapCheckout(await call(`checkout/sessions/${checkoutId.parse(id)}`, checkoutObject));
    },
    async portal(customer) {
      const result = await call('billing_portal/sessions', portalObject, new URLSearchParams({
        customer: customerId.parse(customer),
        configuration: config.portalConfiguration,
        return_url: config.returnUrl,
      }));
      return stripeUrl(result.url, 'billing.stripe.com');
    },
    verifyWebhook(body, signature, now) {
      verifySignature(body, signature, config.webhookSecret, now);
      try {
        const event = eventEnvelope.parse(JSON.parse(body.toString('utf8')));
        if (!subscriptionTypes.some((type) => type === event.type)) return null;
        const object = z.object({
          id: subscriptionId,
          metadata: z.object({ orbit_checkout: z.uuid().optional() }),
        }).parse(event.data.object);
        return { id: event.id, subscriptionId: object.id, checkoutId: object.metadata.orbit_checkout };
      } catch {
        throw new ApiError(400, 'invalid_input');
      }
    },
    async subscription(id) {
      const object = await call(`subscriptions/${subscriptionId.parse(id)}`, subscriptionObject);
      const item = object.items.data[0];
      const price = item.price.id;
      const plan = price === config.prices.pro ? 'pro' : price === config.prices.team ? 'team' : null;
      const cancelAt = object.cancel_at ?? (object.cancel_at_period_end ? item.current_period_end : null);
      return {
        id: object.id,
        customer: object.customer,
        checkoutId: object.metadata.orbit_checkout,
        plan,
        status: object.status,
        cancelAt: cancelAt === null ? null : new Date(cancelAt * 1000).toISOString(),
      };
    },
  };
}
