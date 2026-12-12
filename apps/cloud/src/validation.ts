import { z } from 'zod';
import { secretPattern } from './crypto.ts';
import { planIds } from './plans.ts';
import { roles } from './teams.ts';

export const uuid = z.uuid().transform((value) => value.toLowerCase());
const password = z.string().min(12).max(128).refine((value) => Buffer.byteLength(value) <= 256);
export const opaqueToken = z.string().regex(secretPattern);
const assignableRole = z.enum(roles);
const teamName = z.string().trim().min(1).max(80).regex(/^[^\p{C}]+$/u);

export const registerInput = z.strictObject({ password });
export const credentialsInput = registerInput.extend({ loginId: uuid });
export const recoveryInput = credentialsInput.extend({ recoveryCode: opaqueToken });
export const createTeamInput = z.strictObject({ name: teamName });
export const inviteInput = z.strictObject({ accountId: uuid, role: assignableRole });
export const acceptInput = z.strictObject({ token: opaqueToken });
export const changeRoleInput = z.strictObject({ role: assignableRole });
export const agentTokenInput = z.strictObject({ teamId: uuid.optional() });
export const entitlementsQuery = z.strictObject({ teamId: uuid.optional() });
export const auditQuery = z.strictObject({
  limit: z.string().regex(/^(?:[1-9]|[1-9][0-9]|100)$/).transform(Number).optional(),
  before: uuid.optional(),
});
export const checkoutInput = z.strictObject({ plan: z.enum(['pro', 'team']) });
export const manualPlanInput = z.strictObject({ accountId: uuid, plan: z.enum(planIds) });
export const reserveInput = z.strictObject({
  requestId: uuid, teamId: uuid.optional(), maxTokens: z.number().int().min(1).max(1_000_000),
});
export const settleInput = z.strictObject({
  reservationId: uuid, actualTokens: z.number().int().min(0).max(1_000_000),
});
