import { authenticate, accounts, revokeSession } from './accounts.ts';
import type { AgentTokenSigner } from './agent-token.ts';
import { changeManualPlan, checkoutIntent, checkoutUrl, reconcileWebhook } from './billing.ts';
import type { BillingProvider } from './billing-provider.ts';
import { accountPlan } from './account-plans.ts';
import type { EntitlementsResponse, PlansResponse } from './contract.ts';
import type { Database, Query } from './database.ts';
import { ApiError } from './errors.ts';
import { bearer, clientNetwork, json, queryParams, rateLimit, readBody, requireKey, response, validate } from './http.ts';
import { plans } from './plans.ts';
import { prune } from './retention.ts';
import { acceptInvite, changeMember, createTeam, invite, listTeams, revokeInvite, teamAudit, teamRoster } from './teams.ts';
import { includedModelRights, reserveUsage, rightsFor, settleUsage } from './usage.ts';
import * as input from './validation.ts';

export interface Settings {
  db: Database;
  billing: BillingProvider;
  allowedOrigins: ReadonlySet<string>;
  rateKey: string;
  serviceKey: string;
  operatorKey: string;
  cronKey: string;
  signAgentToken: AgentTokenSigner;
  onVercel: boolean;
  clock?: () => Date;
}

type Result = { status: number; body?: unknown };
type Handler = (request: Request, url: URL, now: Date, params: RegExpMatchArray, rewritten: boolean) =>
  Promise<Result> | Result;

interface Route {
  method: string;
  path: RegExp;
  handler: Handler;
  limited?: true;
}

const ok = (body: unknown) => ({ status: 200, body });
const created = (body: unknown) => ({ status: 201, body });
const noContent = { status: 204 };

function authenticated<T>(settings: Settings, request: Request, now: Date,
  handler: (tx: Query, accountId: string) => Promise<T>) {
  const token = bearer(request);
  return settings.db.transaction(async (tx) => handler(tx, await authenticate(tx, token, now)));
}

function accountRoutes(settings: Settings): Route[] {
  const auth = accounts(settings.db);
  return [
    { method: 'GET', path: /^\/v1\/plans$/, handler: () => ok({ plans, billingMode: settings.billing.mode } satisfies PlansResponse) },
    { method: 'POST', path: /^\/v1\/auth\/register$/, limited: true, async handler(request, _url, now) {
      const data = await json(request, input.registerInput);
      return created(await auth.register(data.password, now));
    } },
    { method: 'POST', path: /^\/v1\/auth\/login$/, limited: true, async handler(request, _url, now) {
      const data = await json(request, input.credentialsInput);
      await rateLimit(settings.db, now, 'credentials', data.loginId, 8, settings.rateKey);
      return ok(await auth.login(data.loginId, data.password, now));
    } },
    { method: 'POST', path: /^\/v1\/auth\/recover$/, limited: true, async handler(request, _url, now) {
      const data = await json(request, input.recoveryInput);
      await rateLimit(settings.db, now, 'credentials', data.loginId, 8, settings.rateKey);
      return ok(await auth.recover(data.loginId, data.recoveryCode, data.password));
    } },
    { method: 'POST', path: /^\/v1\/auth\/logout$/, async handler(request) {
      await revokeSession(settings.db, bearer(request));
      return noContent;
    } },
    { method: 'POST', path: /^\/v1\/agent-token$/, limited: true, async handler(request, _url, now) {
      const { teamId } = request.body ? await json(request, input.agentTokenInput) : {};
      return authenticated(settings, request, now, async (tx, accountId) => {
        const { rights, team } = await includedModelRights(tx, accountId, now, teamId);
        return ok(settings.signAgentToken(accountId, rights.plan, now, team?.id));
      });
    } },
    { method: 'GET', path: /^\/v1\/entitlements$/, async handler(request, url, now, _params, rewritten) {
      const query = queryParams(input.entitlementsQuery, url, rewritten);
      return authenticated(settings, request, now, async (tx, accountId) => {
        const { rights, team } = await rightsFor(tx, accountId, now, query.teamId);
        const canUseIncludedModel = rights.features.modelIncluded
          && (!team || (rights.features.sharedSpaces && team.role !== 'viewer'));
        return ok({
          accountId, ...rights, billingMode: settings.billing.mode, canUseIncludedModel,
          team: team && { id: team.id, role: team.role, active: rights.features.sharedSpaces },
        } satisfies EntitlementsResponse);
      });
    } },
  ];
}

function teamRoutes(settings: Settings): Route[] {
  return [
    { method: 'GET', path: /^\/v1\/teams$/, async handler(request, _url, now) {
      return authenticated(settings, request, now, async (tx, actorId) => ok({ teams: await listTeams(tx, actorId) }));
    } },
    { method: 'POST', path: /^\/v1\/teams$/, async handler(request, _url, now) {
      const { name } = await json(request, input.createTeamInput);
      return authenticated(settings, request, now, async (tx, actorId) => created(await createTeam(tx, actorId, name, now)));
    } },
    { method: 'GET', path: /^\/v1\/teams\/([^/]+)$/, async handler(request, _url, now, [, id]) {
      const teamId = validate(input.uuid, id);
      return authenticated(settings, request, now, async (tx, actorId) => ok(await teamRoster(tx, teamId, actorId, now)));
    } },
    { method: 'POST', path: /^\/v1\/teams\/([^/]+)\/invitations$/, async handler(request, _url, now, [, id]) {
      const teamId = validate(input.uuid, id);
      const { accountId, role } = await json(request, input.inviteInput);
      return authenticated(settings, request, now, async (tx, actorId) => created(
        await invite(tx, teamId, actorId, accountId, role, now),
      ));
    } },
    { method: 'DELETE', path: /^\/v1\/teams\/([^/]+)\/invitations\/([^/]+)$/, async handler(request, _url, now, [, id, target]) {
      const teamId = validate(input.uuid, id);
      const targetId = validate(input.uuid, target);
      return authenticated(settings, request, now, async (tx, actorId) => {
        await revokeInvite(tx, teamId, actorId, targetId, now);
        return noContent;
      });
    } },
    { method: 'POST', path: /^\/v1\/invitations\/accept$/, async handler(request, _url, now) {
      const { token } = await json(request, input.acceptInput);
      return authenticated(settings, request, now, async (tx, actorId) => ok(await acceptInvite(tx, actorId, token, now)));
    } },
    { method: 'PATCH', path: /^\/v1\/teams\/([^/]+)\/members\/([^/]+)$/, async handler(request, _url, now, [, id, target]) {
      const teamId = validate(input.uuid, id);
      const targetId = validate(input.uuid, target);
      const { role } = await json(request, input.changeRoleInput);
      return authenticated(settings, request, now, async (tx, actorId) => {
        await changeMember(tx, teamId, actorId, targetId, role, now);
        return noContent;
      });
    } },
    { method: 'DELETE', path: /^\/v1\/teams\/([^/]+)\/members\/([^/]+)$/, async handler(request, _url, now, [, id, target]) {
      const teamId = validate(input.uuid, id);
      const targetId = validate(input.uuid, target);
      return authenticated(settings, request, now, async (tx, actorId) => {
        await changeMember(tx, teamId, actorId, targetId, null, now);
        return noContent;
      });
    } },
    { method: 'GET', path: /^\/v1\/teams\/([^/]+)\/audit$/, async handler(request, url, now, [, id], rewritten) {
      const teamId = validate(input.uuid, id);
      const { limit, before } = queryParams(input.auditQuery, url, rewritten);
      return authenticated(settings, request, now, async (tx, actorId) =>
        ok(await teamAudit(tx, teamId, actorId, limit ?? 50, before)));
    } },
  ];
}

function serviceRoutes(settings: Settings): Route[] {
  const { billing, db } = settings;
  return [
    { method: 'GET', path: /^\/v1\/internal\/prune$/, async handler(request, _url, now) {
      requireKey(bearer(request), settings.cronKey);
      await prune(db, now);
      return noContent;
    } },
    { method: 'POST', path: /^\/v1\/billing\/checkout$/, limited: true, async handler(request, _url, now) {
      const { plan } = await json(request, input.checkoutInput);
      const selected = await authenticated(settings, request, now, (tx, accountId) =>
        checkoutIntent(tx, billing, accountId, plan, now));
      return ok(await checkoutUrl(db, billing, selected));
    } },
    { method: 'POST', path: /^\/v1\/billing\/portal$/, limited: true, async handler(request, _url, now) {
      const customer = await authenticated(settings, request, now, async (tx, accountId) => {
        if (billing.mode === 'manual') throw new ApiError(409, 'billing_manual');
        const state = await accountPlan(tx, accountId);
        if (!state.stripe_customer) throw new ApiError(409, 'subscription_missing');
        return state.stripe_customer;
      });
      return ok({ url: await billing.portal(customer) });
    } },
    { method: 'POST', path: /^\/v1\/billing\/stripe\/webhook$/, async handler(request, _url, now) {
      const raw = await readBody(request, 256 * 1024);
      await reconcileWebhook(db, billing, raw, request.headers.get('stripe-signature'), now);
      return noContent;
    } },
    { method: 'POST', path: /^\/v1\/operator\/plan$/, limited: true, async handler(request, _url, now) {
      requireKey(bearer(request), settings.operatorKey);
      const { accountId, plan } = await json(request, input.manualPlanInput);
      return ok(await db.transaction((tx) => changeManualPlan(tx, billing, accountId, plan, now)));
    } },
    { method: 'POST', path: /^\/v1\/internal\/usage\/reserve$/, async handler(request, _url, now) {
      requireKey(request.headers.get('X-Orbit-Service-Key'), settings.serviceKey);
      const data = await json(request, input.reserveInput);
      return authenticated(settings, request, now, async (tx, accountId) => ok(await reserveUsage(tx, accountId, data, now)));
    } },
    { method: 'POST', path: /^\/v1\/internal\/usage\/settle$/, async handler(request) {
      requireKey(request.headers.get('X-Orbit-Service-Key'), settings.serviceKey);
      const data = await json(request, input.settleInput);
      return ok(await db.transaction((tx) => settleUsage(tx, data.reservationId, data.actualTokens)));
    } },
  ];
}

function requestPath(url: URL) {
  if (url.pathname !== '/api/orbit') return { path: url.pathname, rewritten: false };
  const paths = url.searchParams.getAll('__orbit_path');
  if (paths.length !== 1 || !/^[a-zA-Z0-9/-]{1,180}$/.test(paths[0])) throw new ApiError(404, 'not_found');
  return { path: `/v1/${paths[0]}`, rewritten: true };
}

export function createApi(settings: Settings) {
  const routes = [...accountRoutes(settings), ...teamRoutes(settings), ...serviceRoutes(settings)];

  return async (request: Request) => {
    const reply = (status: number, body?: unknown, headers?: Record<string, string>) =>
      response(request, settings.allowedOrigins, status, body, headers);
    try {
      const origin = request.headers.get('origin');
      if (origin !== null && !settings.allowedOrigins.has(origin)) throw new ApiError(403, 'origin_forbidden');
      const url = new URL(request.url);
      const { path, rewritten } = requestPath(url);
      const matches = routes.flatMap((route) => {
        const params = path.match(route.path);
        return params ? [{ route, params }] : [];
      });
      if (matches.length === 0) throw new ApiError(404, 'not_found');

      if (request.method === 'OPTIONS') {
        const method = request.headers.get('access-control-request-method');
        const headers = request.headers.get('access-control-request-headers')?.toLowerCase().split(',') ?? [];
        if (!origin || !matches.some(({ route }) => route.method === method)
            || headers.some((header) => !['authorization', 'content-type'].includes(header.trim()))) {
          throw new ApiError(403, 'origin_forbidden');
        }
        return reply(204, undefined, {
          'Access-Control-Allow-Methods': method ?? '',
          'Access-Control-Allow-Headers': 'Authorization, Content-Type',
          'Access-Control-Max-Age': '600',
        });
      }

      const match = matches.find(({ route }) => route.method === request.method);
      if (!match) {
        throw new ApiError(405, 'method_not_allowed', undefined, { Allow: matches.map(({ route }) => route.method).join(', ') });
      }
      const { route, params } = match;
      const now = settings.clock?.() ?? new Date();
      const scope = route.limited ? 'sensitive' : 'standard';
      const subject = clientNetwork(request, settings.onVercel);
      await rateLimit(settings.db, now, scope, subject, route.limited ? 15 : 180, settings.rateKey);
      const result = await route.handler(request, url, now, params, rewritten);
      return reply(result.status, result.body);
    } catch (error) {
      if (error instanceof ApiError) {
        return reply(error.status, { code: error.code, message: error.message, ...error.details }, error.headers);
      }
      console.error('orbit_cloud_request_failed');
      return reply(500, { code: 'internal_error', message: 'El servicio no pudo procesar tu solicitud.' });
    }
  };
}
