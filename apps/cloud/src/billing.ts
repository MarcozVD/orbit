import { randomUUID } from 'node:crypto';
import { accountPlan, savePlan, type BillingState } from './account-plans.ts';
import type { BillingProvider, Checkout, Subscription, SubscriptionEvent } from './billing-provider.ts';
import { first, type Database, type Query } from './database.ts';
import { ApiError } from './errors.ts';
import { activePlan, entitlementsFor, gracePeriodMs, manualPlan, type PaidPlan, type PlanId, type PlanState } from './plans.ts';

interface Intent {
  id: string;
  account_id: string;
  plan: PaidPlan;
  created_at: string;
  stripe_session: string | null;
  closed_at: string | null;
}

export async function changeManualPlan(tx: Query, provider: BillingProvider, accountId: string, target: PlanId, now: Date) {
  if (provider.mode !== 'manual') throw new ApiError(409, 'billing_disabled');
  const current = await accountPlan(tx, accountId);
  if (current.stripe_subscription) throw new ApiError(409, 'billing_disabled');
  const next = manualPlan(current, target, now);
  if (current.plan !== next.plan || current.next_plan !== next.next_plan || current.change_at !== next.change_at
      || current.change_reason !== next.change_reason) {
    await savePlan(tx, accountId, next);
    await tx.rows('INSERT INTO manual_plan_audit (id, account_id, requested_plan, at) VALUES ($1, $2, $3, $4)',
      [randomUUID(), accountId, target, now.toISOString()]);
  }
  return entitlementsFor(next, now);
}

export async function checkoutIntent(tx: Query, provider: BillingProvider, accountId: string, plan: PaidPlan, now: Date) {
  if (provider.mode !== 'stripe_test') throw new ApiError(409, 'billing_manual');
  const state = await accountPlan(tx, accountId);
  if (state.stripe_subscription) throw new ApiError(409, 'subscription_exists');

  const existing = await first<Intent>(tx,
    'SELECT * FROM stripe_checkouts WHERE account_id = $1 AND closed_at IS NULL', [accountId]);
  if (existing) {
    if (!existing.stripe_session) {
      if (existing.plan !== plan) throw new ApiError(409, 'checkout_pending');
      // Stripe retains idempotency keys for at least 24 hours. A lost response should never create a second session.
      if (now.getTime() - Date.parse(existing.created_at) >= 23 * 3_600_000) {
        throw new ApiError(502, 'stripe_unavailable');
      }
      return { intent: existing };
    }
    const previous = await provider.checkout(existing.stripe_session);
    if (previous.status !== 'expired') {
      if (previous.status === 'complete') throw new ApiError(409, 'subscription_exists');
      if (existing.plan !== plan) throw new ApiError(409, 'checkout_pending');
      return { intent: existing, previous };
    }
    await tx.rows('UPDATE stripe_checkouts SET closed_at = $2 WHERE id = $1', [existing.id, now.toISOString()]);
  }

  const intent: Intent = {
    id: randomUUID(), account_id: accountId, plan,
    created_at: now.toISOString(), stripe_session: null, closed_at: null,
  };
  const inserted = await first<{ id: string }>(tx, `
    INSERT INTO stripe_checkouts (id, account_id, plan, created_at) VALUES ($1, $2, $3, $4)
    ON CONFLICT (account_id) WHERE closed_at IS NULL DO NOTHING RETURNING id
  `, [intent.id, accountId, plan, intent.created_at]);
  if (!inserted) throw new ApiError(409, 'checkout_pending');
  return { intent };
}

export async function checkoutUrl(db: Database, provider: BillingProvider,
  selected: { intent: Intent; previous?: Checkout }) {
  const { intent, previous } = selected;
  const session = previous ?? await provider.createCheckout(intent);
  if (!previous) {
    await db.rows('UPDATE stripe_checkouts SET stripe_session = $2 WHERE id = $1 AND stripe_session IS NULL',
      [intent.id, session.id]);
  }
  if (session.status !== 'open' || !session.url) throw new ApiError(409, 'subscription_exists');
  return { url: session.url };
}

function subscriptionPlan(sub: Subscription, current: BillingState, now: Date): PlanState {
  if (!sub.plan) return activePlan('free');
  if (sub.status === 'active' || sub.status === 'trialing') {
    return sub.cancelAt
      ? { plan: sub.plan, next_plan: 'free', change_at: sub.cancelAt, change_reason: 'downgrade' }
      : activePlan(sub.plan);
  }

  if (sub.status === 'past_due' || sub.status === 'unpaid') {
    if (current.stripe_subscription === sub.id && current.plan !== 'free') {
      const graceEnd = current.change_reason === 'payment_grace' && current.change_at
        ? current.change_at
        : new Date(now.getTime() + gracePeriodMs).toISOString();
      const end = [graceEnd, sub.cancelAt, current.change_at].filter((date) => date !== null).sort()[0];
      return { plan: current.plan, next_plan: 'free', change_at: end, change_reason: 'payment_grace' };
    }
  }
  return activePlan('free');
}

async function applySubscription(tx: Query, provider: BillingProvider, event: SubscriptionEvent, now: Date) {
  if (!event.checkoutId) return;
  const intent = await first<Intent>(tx, 'SELECT * FROM stripe_checkouts WHERE id = $1', [event.checkoutId]);
  if (!intent) return;
  const state = await accountPlan(tx, intent.account_id);
  if (state.stripe_subscription && state.stripe_subscription !== event.subscriptionId) return;
  if (!state.stripe_subscription && intent.closed_at) return;

  // Fetch current Stripe state while reconciling the account. SERIALIZABLE retries refetch on conflicting events.
  const subscription = await provider.subscription(event.subscriptionId);
  if (subscription.checkoutId !== intent.id || subscription.id !== event.subscriptionId
      || (state.stripe_customer && state.stripe_customer !== subscription.customer)) {
    throw new ApiError(502, 'stripe_unavailable');
  }
  const terminal = subscription.status === 'canceled' || subscription.status === 'incomplete_expired';
  if (!state.stripe_subscription) {
    if (subscription.status === 'incomplete') return;
    if (!terminal && subscription.plan !== intent.plan) throw new ApiError(502, 'stripe_unavailable');
    await tx.rows('UPDATE stripe_checkouts SET closed_at = $2 WHERE id = $1', [intent.id, now.toISOString()]);
    if (terminal) return;
  }

  await savePlan(tx, intent.account_id, subscriptionPlan(subscription, state, now));
  await tx.rows('UPDATE account_plans SET stripe_subscription = $2, stripe_customer = $3 WHERE account_id = $1', [
    intent.account_id, terminal ? null : subscription.id, terminal ? null : subscription.customer,
  ]);
}

export async function reconcileWebhook(db: Database, provider: BillingProvider,
  body: Buffer, signature: string | null, now: Date) {
  const event = provider.verifyWebhook(body, signature, now);
  if (!event) return;
  await db.transaction(async (tx) => {
    const inserted = await first<{ id: string }>(tx, `
      INSERT INTO stripe_events (id, received_at) VALUES ($1, $2) ON CONFLICT (id) DO NOTHING RETURNING id
    `, [event.id, now.toISOString()]);
    if (inserted) await applySubscription(tx, provider, event, now);
  });
}
