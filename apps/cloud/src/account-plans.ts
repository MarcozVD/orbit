import { first, type Query } from './database.ts';
import { ApiError } from './errors.ts';
import type { PlanState } from './plans.ts';

export interface BillingState extends PlanState {
  stripe_subscription: string | null;
  stripe_customer: string | null;
}

export async function accountPlan(tx: Query, accountId: string) {
  const state = await first<BillingState>(tx, 'SELECT * FROM account_plans WHERE account_id = $1', [accountId]);
  if (!state) throw new ApiError(404, 'not_found');
  return state;
}

export function savePlan(tx: Query, accountId: string, state: PlanState) {
  return tx.rows(`
    UPDATE account_plans SET plan = $2, next_plan = $3, change_at = $4, change_reason = $5
    WHERE account_id = $1
  `, [accountId, state.plan, state.next_plan, state.change_at, state.change_reason]);
}
