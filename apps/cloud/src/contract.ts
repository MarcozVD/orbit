import type { z } from 'zod';
import type { accounts } from './accounts.ts';
import type { AgentTokenSigner } from './agent-token.ts';
import type { BillingProvider } from './billing-provider.ts';
import type { ErrorCode } from './errors.ts';
import type { entitlementsFor, plans } from './plans.ts';
import type { acceptInvite, createTeam, invite, listTeams, Role, teamAudit, teamRoster } from './teams.ts';
import type { reserveUsage } from './usage.ts';
import type * as schemas from './validation.ts';

type Auth = ReturnType<typeof accounts>;
type Rights = ReturnType<typeof entitlementsFor>;
type BillingMode = BillingProvider['mode'];

export interface PlansResponse {
  plans: typeof plans;
  billingMode: BillingMode;
}

export type EntitlementsResponse = Rights & {
  accountId: string;
  billingMode: BillingMode;
  canUseIncludedModel: boolean;
  team: { id: string; role: Role; active: boolean } | null;
};

export type ErrorResponse = { code: Exclude<ErrorCode, 'quota_exhausted'>; message: string }
  | { code: 'quota_exhausted'; message: string; scope: 'account' | 'team'; resetsAt: string };

type Endpoint<Response, Body = never, Query = never> = { response: Response; body: Body; query: Query };

export interface ApiV1 {
  'GET /v1/plans': Endpoint<PlansResponse>;
  'POST /v1/auth/register': Endpoint<Awaited<ReturnType<Auth['register']>>, z.input<typeof schemas.registerInput>>;
  'POST /v1/auth/login': Endpoint<Awaited<ReturnType<Auth['login']>>, z.input<typeof schemas.credentialsInput>>;
  'POST /v1/auth/recover': Endpoint<Awaited<ReturnType<Auth['recover']>>, z.input<typeof schemas.recoveryInput>>;
  'POST /v1/auth/logout': Endpoint<void>;
  'POST /v1/agent-token': Endpoint<ReturnType<AgentTokenSigner>, z.input<typeof schemas.agentTokenInput> | undefined>;
  'GET /v1/entitlements': Endpoint<EntitlementsResponse, never, z.input<typeof schemas.entitlementsQuery>>;
  'GET /v1/teams': Endpoint<{ teams: Awaited<ReturnType<typeof listTeams>> }>;
  'POST /v1/teams': Endpoint<Awaited<ReturnType<typeof createTeam>>, z.input<typeof schemas.createTeamInput>>;
  'GET /v1/teams/{teamId}': Endpoint<Awaited<ReturnType<typeof teamRoster>>>;
  'POST /v1/teams/{teamId}/invitations': Endpoint<Awaited<ReturnType<typeof invite>>, z.input<typeof schemas.inviteInput>>;
  'DELETE /v1/teams/{teamId}/invitations/{accountId}': Endpoint<void>;
  'POST /v1/invitations/accept': Endpoint<Awaited<ReturnType<typeof acceptInvite>>, z.input<typeof schemas.acceptInput>>;
  'PATCH /v1/teams/{teamId}/members/{accountId}': Endpoint<void, z.input<typeof schemas.changeRoleInput>>;
  'DELETE /v1/teams/{teamId}/members/{accountId}': Endpoint<void>;
  'GET /v1/teams/{teamId}/audit': Endpoint<Awaited<ReturnType<typeof teamAudit>>, never, z.input<typeof schemas.auditQuery>>;
  'POST /v1/billing/checkout': Endpoint<{ url: string }, z.input<typeof schemas.checkoutInput>>;
  'POST /v1/billing/portal': Endpoint<{ url: string }>;
  'POST /v1/billing/stripe/webhook': Endpoint<void, string>;
  'POST /v1/operator/plan': Endpoint<Rights, z.input<typeof schemas.manualPlanInput>>;
  'GET /v1/internal/prune': Endpoint<void>;
  'POST /v1/internal/usage/reserve': Endpoint<Awaited<ReturnType<typeof reserveUsage>>, z.input<typeof schemas.reserveInput>>;
  'POST /v1/internal/usage/settle': Endpoint<Awaited<ReturnType<typeof reserveUsage>>, z.input<typeof schemas.settleInput>>;
}
