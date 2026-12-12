import assert from 'node:assert/strict';
import { createHmac, randomUUID } from 'node:crypto';
import test from 'node:test';
import { stripeBilling, type StripeConfig } from '../src/billing-provider.ts';
import { gracePeriodMs } from '../src/plans.ts';
import { body, failure, fixture } from './fixture.ts';

const config: StripeConfig = {
  key: 'sk_test_fixture',
  webhookSecret: 'whsec_fixture',
  prices: { pro: 'price_Pro', team: 'price_Team' },
  portalConfiguration: 'bpc_Test',
  returnUrl: 'https://orbit.example/account',
};

function fakeStripe() {
  let checkoutId: string | null = null;
  let checkoutCount = 0;
  let subscriptionReads = 0;
  let temporaryFailure = false;
  let status = 'active';
  let price = config.prices.team;
  let cancelAt: number | null = null;
  let checkoutState = 'open';
  const version = '2026-11-18.endive';

  const billing = stripeBilling(config, async (input, request) => {
    const url = new URL(String(input));
    const headers = new Headers(request?.headers);
    assert.equal(url.origin, 'https://api.stripe.com');
    assert.equal(headers.get('authorization'), 'Bearer sk_test_fixture');
    assert.equal(headers.get('stripe-version'), version);
    switch (url.pathname) {
      case '/v1/checkout/sessions': {
        checkoutCount += 1;
        assert.ok(request?.body instanceof URLSearchParams);
        assert.equal(request.body.get('success_url'), config.returnUrl);
        assert.equal(request.body.get('line_items[0][price]'), price);
        assert.equal(request.body.get('line_items[0][quantity]'), '1');
        assert.equal(request.body.get('mode'), 'subscription');
        checkoutId = request.body.get('subscription_data[metadata][orbit_checkout]');
        assert.equal(headers.get('idempotency-key'), `orbit-checkout-${checkoutId}`);
        return Response.json({ id: `cs_test_Orbit${checkoutCount}`, status: 'open', livemode: false,
          url: 'https://checkout.stripe.com/c/pay/cs_test_Orbit' });
      }
      case '/v1/checkout/sessions/cs_test_Orbit1':
        return Response.json({ id: 'cs_test_Orbit1', status: checkoutState, livemode: false,
          url: checkoutState === 'open' ? 'https://checkout.stripe.com/c/pay/cs_test_Orbit' : null });
      case '/v1/subscriptions/sub_Orbit':
        subscriptionReads += 1;
        if (temporaryFailure) return Response.json({}, { status: 503 });
        return Response.json({
          id: 'sub_Orbit', customer: 'cus_Orbit', livemode: false, status,
          cancel_at: cancelAt, cancel_at_period_end: cancelAt !== null,
          metadata: { orbit_checkout: checkoutId },
          items: { data: [{ price: { id: price, livemode: false }, current_period_end: 1_900_000_000, quantity: 1 }] },
        });
      case '/v1/billing_portal/sessions':
        assert.ok(request?.body instanceof URLSearchParams);
        assert.equal(request.body.get('customer'), 'cus_Orbit');
        assert.equal(request.body.get('configuration'), 'bpc_Test');
        return Response.json({ livemode: false, url: 'https://billing.stripe.com/p/session?secret=test_fixture' });
      default:
        return Response.json({}, { status: 404 });
    }
  });

  return {
    billing, checkoutId: () => checkoutId, checkoutCount: () => checkoutCount, subscriptionReads: () => subscriptionReads,
    setSubscription(nextStatus: string, nextPrice = config.prices.team, end: number | null = null) {
      status = nextStatus;
      price = nextPrice;
      cancelAt = end;
    },
    checkoutState(next: string) { checkoutState = next; },
    networkFailure(next: boolean) { temporaryFailure = next; },
  };
}

function stripeEvent(id: string, checkoutId: string | null, options?: { live?: boolean; type?: string }) {
  return JSON.stringify({
    id: `evt_${id}`,
    type: options?.type ?? 'customer.subscription.updated',
    livemode: options?.live ?? false,
    data: { object: { id: 'sub_Orbit', metadata: checkoutId ? { orbit_checkout: checkoutId } : {} } },
  });
}

function sign(data: string, now: Date) {
  const timestamp = Math.floor(now.getTime() / 1000);
  const signature = createHmac('sha256', config.webhookSecret).update(`${timestamp}.${data}`).digest('hex');
  return `t=${timestamp},v1=${signature}`;
}

test('Stripe test adapter rejects live and malformed configuration', () => {
  assert.throws(() => stripeBilling({ ...config, key: 'sk_live_fixture' }), /stripe_test_key_required/);
  assert.throws(() => stripeBilling({ ...config, prices: { pro: config.prices.team, team: config.prices.team } }),
    /stripe_test_prices_required/);
});

test('signed webhook binds Checkout to one account, retries failures and reconciles against current Stripe state', async (t) => {
  const stripe = fakeStripe();
  const env = await fixture(t, stripe.billing);
  const customer = await env.user();
  const other = await env.user();
  const create = () => env.send('/v1/billing/checkout', {
    method: 'POST', token: customer.token, data: { plan: 'team' },
  });
  const checkout = await body<'POST /v1/billing/checkout'>(await create());
  assert.equal(new URL(checkout.url).origin, 'https://checkout.stripe.com');
  await body<'POST /v1/billing/checkout'>(await create());
  assert.equal(stripe.checkoutCount(), 1);

  const webhook = (raw: string, signature = sign(raw, env.now())) => env.send('/v1/billing/stripe/webhook', {
    method: 'POST', raw, headers: { 'content-type': 'application/json', 'stripe-signature': signature },
  });
  const event = stripeEvent('first', stripe.checkoutId());
  await failure(await webhook(event + ' ', sign(event, env.now())), 400, 'invalid_signature');
  await failure(await webhook(event, sign(event, new Date(env.now().getTime() - 301_000))), 400, 'invalid_signature');
  await failure(await webhook(stripeEvent('live', stripe.checkoutId(), { live: true })), 400, 'invalid_input');
  assert.equal((await webhook(stripeEvent('unknown', randomUUID()))).status, 204);
  assert.equal((await webhook(stripeEvent('ignored', null, { type: 'invoice.paid' }))).status, 204);
  assert.equal(stripe.subscriptionReads(), 0);

  stripe.networkFailure(true);
  await failure(await webhook(event), 502, 'stripe_unavailable');
  stripe.networkFailure(false);
  assert.equal((await webhook(event)).status, 204);
  assert.equal(stripe.subscriptionReads(), 2);
  assert.equal((await webhook(event)).status, 204);
  assert.equal(stripe.subscriptionReads(), 2);

  const rights = (token = customer.token) => env.send('/v1/entitlements', { token }).then(body<'GET /v1/entitlements'>);
  assert.equal((await rights()).plan, 'team');
  assert.equal((await rights(other.token)).plan, 'free');
  await failure(await create(), 409, 'subscription_exists');
  await failure(await env.send('/v1/billing/portal', { method: 'POST', token: other.token }),
    409, 'subscription_missing');
  const portal = await body<'POST /v1/billing/portal'>(await env.send('/v1/billing/portal', {
    method: 'POST', token: customer.token,
  }));
  assert.equal(new URL(portal.url).origin, 'https://billing.stripe.com');

  stripe.setSubscription('past_due');
  assert.equal((await webhook(stripeEvent('pastdue', stripe.checkoutId()))).status, 204);
  const grace = (await rights()).transition;
  assert.equal(grace?.reason, 'payment_grace');
  env.advance(gracePeriodMs - 1000);
  assert.equal((await webhook(stripeEvent('unpaidretry', stripe.checkoutId()))).status, 204);
  assert.equal((await rights()).transition?.at, grace?.at);
  env.advance(1000);
  assert.equal((await rights()).plan, 'free');

  stripe.setSubscription('active', config.prices.pro);
  assert.equal((await webhook(stripeEvent('older', stripe.checkoutId()))).status, 204);
  assert.equal((await rights()).plan, 'pro');
  const end = Math.floor(env.now().getTime() / 1000) + 3600;
  stripe.setSubscription('active', config.prices.pro, end);
  assert.equal((await webhook(stripeEvent('cancelpending', stripe.checkoutId()))).status, 204);
  assert.equal((await rights()).transition?.reason, 'downgrade');
  env.advance(3_600_000);
  assert.equal((await rights()).plan, 'free');
  stripe.setSubscription('canceled', config.prices.pro);
  assert.equal((await webhook(stripeEvent('canceled', stripe.checkoutId(),
    { type: 'customer.subscription.deleted' }))).status, 204);
  assert.equal((await rights()).transition, null);
});

test('expired Checkout can be replaced, but completed Checkout waits for reconciliation', async (t) => {
  const stripe = fakeStripe();
  const env = await fixture(t, stripe.billing);
  const user = await env.user();
  const create = () => env.send('/v1/billing/checkout', { method: 'POST', token: user.token, data: { plan: 'team' } });
  assert.equal((await create()).status, 200);
  stripe.checkoutState('complete');
  await failure(await create(), 409, 'subscription_exists');
  stripe.checkoutState('expired');
  assert.equal((await create()).status, 200);
  assert.equal(stripe.checkoutCount(), 2);
});
