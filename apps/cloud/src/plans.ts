export const planIds = ['free', 'pro', 'team'] as const;
export type PlanId = typeof planIds[number];
export type PaidPlan = Exclude<PlanId, 'free'>;

const local = {
  modelIncluded: false,
  bringYourOwnModel: true,
  sync: false,
  naturalVoice: false,
  twoWayCalendars: false,
  advancedNotices: false,
  insights: false,
  verifiedPacks: false,
  sharedSpaces: false,
  roles: false,
  audit: false,
};

const professional = {
  ...local,
  modelIncluded: true,
  sync: true,
  naturalVoice: true,
  twoWayCalendars: true,
  advancedNotices: true,
  insights: true,
  verifiedPacks: true,
};

export const plans = {
  free: {
    label: 'Gratis', maxProfiles: 2, maxSeats: 0, accountTokensPerDay: 0, teamTokensPerDay: 0,
    features: local,
  },
  pro: {
    label: 'Pro', maxProfiles: null, maxSeats: 0, accountTokensPerDay: 100_000, teamTokensPerDay: 0,
    features: professional,
  },
  team: {
    label: 'Equipos', maxProfiles: null, maxSeats: 5, accountTokensPerDay: 100_000, teamTokensPerDay: 300_000,
    features: { ...professional, sharedSpaces: true, roles: true, audit: true },
  },
} as const;

export type TransitionReason = 'downgrade' | 'payment_grace';
export interface PlanState {
  plan: PlanId;
  next_plan: PlanId | null;
  change_at: string | null;
  change_reason: TransitionReason | null;
}

export function entitlementsFor(account: PlanState, now: Date) {
  const pending = account.next_plan && account.change_at && account.change_reason
    ? { plan: account.next_plan, at: account.change_at, reason: account.change_reason }
    : null;
  const transition = pending && now.toISOString() < pending.at ? pending : null;
  const plan = pending && !transition ? pending.plan : account.plan;
  return { plan, ...plans[plan], transition };
}

export const gracePeriodMs = 7 * 86_400_000;

export function activePlan(plan: PlanId): PlanState {
  return { plan, next_plan: null, change_at: null, change_reason: null };
}

export function manualPlan(state: PlanState, target: PlanId, now: Date): PlanState {
  const current = entitlementsFor(state, now);
  if (planIds.indexOf(target) >= planIds.indexOf(current.plan)) return activePlan(target);

  if (current.transition?.reason === 'downgrade' && current.transition.plan === target) return state;

  return {
    plan: current.plan,
    next_plan: target,
    change_at: new Date(now.getTime() + gracePeriodMs).toISOString(),
    change_reason: 'downgrade',
  };
}
