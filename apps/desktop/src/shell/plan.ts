import { useCallback, useEffect, useState } from "react";

import { t, type MessageKey } from "../i18n.ts";
import { cleanAddress, cleanName } from "../lib/identity.ts";

/**
 * Plan preview, profile allowance and the person's name (T60, D89).
 *
 * The cloud account is not published, so the plan is a **local preview** chosen in Cuenta → Planes
 * and always labelled as such: no charge, no account data. The rules mirror
 * `apps/cloud/src/plans.ts` (Gratis: 2 profiles; Pro and Equipos: every trade).
 * HUECO: the core and the API know nothing about plans yet (the cloud account is not deployed), so
 * the allowance is enforced in this app only; moving it to the core needs a contract first.
 */

export type PlanId = "free" | "pro" | "team";
export const PLAN_IDS: PlanId[] = ["free", "pro", "team"];
export const PLAN_LABEL: Record<PlanId, string> = { free: "Gratis", pro: "Pro", team: "Equipos" };

/** Profiles a plan may use (`Infinity`: unlimited). */
export const PROFILE_LIMIT: Record<PlanId, number> = { free: 2, pro: Infinity, team: Infinity };
/** Trades that exist today (the four of the seed); the free plan opens two of them. */
export const TRADE_COUNT = 4;

/** A row of the plan comparison. Text lives in the i18n table, not here (L3.1). */
export interface Entitlement {
  labelKey: MessageKey;
  valueKey: MessageKey;
  /** What the plan promises but the app does not have yet: always shown as «próximamente». */
  soon?: boolean;
}

export function entitlements(plan: PlanId): Entitlement[] {
  const rows: Entitlement[] = [
    { labelKey: "plan.profiles", valueKey: plan === "free" ? "plan.profiles.free" : "plan.profiles.all" },
    plan === "free"
      ? { labelKey: "plan.assistant", valueKey: "plan.assistant.own" }
      : { labelKey: "plan.assistant", valueKey: "plan.assistant.included", soon: true },
    { labelKey: "plan.data", valueKey: "plan.data.local" },
  ];
  if (plan !== "free") rows.push({ labelKey: "plan.sync", valueKey: "plan.sync.value", soon: true });
  if (plan === "team") rows.push({ labelKey: "plan.team", valueKey: "plan.team.value", soon: true });
  return rows;
}

const PLAN_KEY = "orbit.plan.preview";
const CHOSEN_KEY = "orbit.plan.profiles";
const NAME_KEY = "orbit.name";
const CALL_KEY = "orbit.callme";
/** Fired on `window` whenever the plan, the chosen profiles or the name change, so every view follows. */
export const PLAN_EVENT = "orbit:plan";

type Store = Pick<Storage, "getItem" | "setItem">;
const safe = <T>(read: () => T, fallback: T): T => {
  try {
    return read();
  } catch {
    return fallback;
  }
};
const changed = () => {
  if (typeof window !== "undefined") window.dispatchEvent(new Event(PLAN_EVENT));
};

export function readPlan(storage: Store | undefined = globalThis.localStorage): PlanId {
  const value = safe(() => storage?.getItem(PLAN_KEY), null);
  return PLAN_IDS.includes(value as PlanId) ? (value as PlanId) : "free";
}

export function savePlan(plan: PlanId, storage: Store | undefined = globalThis.localStorage): void {
  safe(() => storage?.setItem(PLAN_KEY, plan), undefined);
  changed();
}

export function readChosen(storage: Store | undefined = globalThis.localStorage): string[] {
  const raw = safe(() => storage?.getItem(CHOSEN_KEY), null);
  const parsed = safe(() => (raw ? (JSON.parse(raw) as unknown) : []), []);
  return Array.isArray(parsed) ? [...new Set(parsed.filter((id): id is string => typeof id === "string"))].slice(0, 8) : [];
}

export function saveChosen(ids: string[], storage: Store | undefined = globalThis.localStorage): void {
  safe(() => storage?.setItem(CHOSEN_KEY, JSON.stringify([...new Set(ids)])), undefined);
  changed();
}

export interface Access {
  allowed: boolean;
  /** Why it is locked, in plain words (i18n). */
  reason?: string;
}

/**
 * Whether `id` can be opened. Gratis keeps the profiles already chosen and lets the person add until
 * the limit; Pro and Equipos open every trade. The active profile is always counted as chosen.
 */
export function profileAccess(plan: PlanId, chosen: string[], id: string, active?: string | null): Access {
  const kept = withActive(chosen, active);
  if (kept.includes(id) || kept.length < PROFILE_LIMIT[plan]) return { allowed: true };
  return { allowed: false, reason: t("plan.limit.reason") };
}

/** The chosen list after opening `id` (unchanged when it is not allowed). */
export function chooseProfile(plan: PlanId, chosen: string[], id: string, active?: string | null): { chosen: string[]; access: Access } {
  const access = profileAccess(plan, chosen, id, active);
  const kept = withActive(chosen, active);
  return { access, chosen: access.allowed && !kept.includes(id) ? [...kept, id] : kept };
}

/** Frees a profile slot (never the one in use). */
export function releaseProfile(chosen: string[], id: string, active?: string | null): string[] {
  return id === active ? chosen : chosen.filter((c) => c !== id);
}

/**
 * The list after switching to `plan`: a downgrade to Gratis keeps the active profile plus the
 * earliest choices up to the limit, so the next start never lands above the allowance.
 */
export function trimToPlan(plan: PlanId, chosen: string[], active?: string | null): string[] {
  const limit = PROFILE_LIMIT[plan];
  // The trade in use sits first, so the cut never leaves the app pointing at a locked profile.
  const kept = active ? [active, ...chosen.filter((id) => id !== active)] : chosen;
  return Number.isFinite(limit) && kept.length > limit ? kept.slice(0, limit) : kept;
}

const withActive = (chosen: string[], active?: string | null) => (active && !chosen.includes(active) ? [active, ...chosen] : chosen);

export interface Identity {
  /** Full name, as written. */
  name: string;
  /** How Orbit addresses the person ("Ana", "Dra. Pérez"); empty means the first name. */
  callMe: string;
}

// The name and the form of address go into the system prompt: they are cleaned here, at the save
// boundary, and again in `assistant/prompts.ts` before they reach the model (P2 of #60).
export function readIdentity(storage: Store | undefined = globalThis.localStorage): Identity {
  return {
    name: cleanName(safe(() => storage?.getItem(NAME_KEY) ?? "", "")),
    callMe: cleanAddress(safe(() => storage?.getItem(CALL_KEY) ?? "", "")),
  };
}

export function saveIdentity(identity: Identity, storage: Store | undefined = globalThis.localStorage): Identity {
  const next = { name: cleanName(identity.name), callMe: cleanAddress(identity.callMe) };
  safe(() => {
    storage?.setItem(NAME_KEY, next.name);
    storage?.setItem(CALL_KEY, next.callMe);
  }, undefined);
  changed();
  return next;
}

/** The name Orbit uses to greet: the chosen form of address, else the first name; empty if unknown. */
export function addressName(identity: Identity): string {
  return identity.callMe || identity.name.split(" ")[0] || "";
}

/** True until the person told Orbit their name (the first-run step). */
export const needsIdentity = (identity: Identity): boolean => identity.name.length === 0;

export type FirstRunStep = "identity" | "trade" | null;

/**
 * Which onboarding screen to show (T74). `welcome` is true when this launch started without a name:
 * then the name comes first and «¿A qué te dedicas?» always follows, even if a profile is already
 * active (the demo seed applies every profile). Without `welcome`, only a missing profile opens it.
 */
export function firstRunStep(welcome: boolean, identity: Identity, hasProfile: boolean): FirstRunStep {
  if (!welcome && hasProfile) return null;
  return needsIdentity(identity) ? "identity" : "trade";
}

/** Current plan, chosen profiles and identity, kept in step across views. */
export function usePlan(active?: string | null) {
  const read = () => ({ plan: readPlan(), chosen: readChosen(), identity: readIdentity() });
  const [state, setState] = useState(read);
  useEffect(() => {
    const sync = () => setState(read());
    window.addEventListener(PLAN_EVENT, sync);
    window.addEventListener("storage", sync);
    return () => {
      window.removeEventListener(PLAN_EVENT, sync);
      window.removeEventListener("storage", sync);
    };
  }, []);
  const setPlan = useCallback(
    (plan: PlanId) => {
      savePlan(plan);
      // A downgrade must never leave more profiles open than the plan allows.
      saveChosen(trimToPlan(plan, readChosen(), active));
    },
    [active],
  );
  const setChosen = useCallback((ids: string[]) => saveChosen(ids), []);
  const setIdentity = useCallback((identity: Identity) => saveIdentity(identity), []);
  return { ...state, setPlan, setChosen, setIdentity };
}
