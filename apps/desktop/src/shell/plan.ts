import { useCallback, useEffect, useState } from "react";

/**
 * Plan preview, profile allowance and the person's name (T60, D89). The cloud account is not
 * published, so the plan is a **local preview** chosen in Cuenta → Planes and always labelled as such:
 * no charge, no account data. The rules mirror `apps/cloud/src/plans.ts` (Gratis: 2 profiles).
 */

export type PlanId = "free" | "pro" | "team";
export const PLAN_IDS: PlanId[] = ["free", "pro", "team"];
export const PLAN_LABEL: Record<PlanId, string> = { free: "Gratis", pro: "Pro", team: "Equipos" };

/** Profiles a plan may use (`Infinity`: unlimited). */
export const PROFILE_LIMIT: Record<PlanId, number> = { free: 2, pro: Infinity, team: Infinity };

/** What each plan brings, for the account page; `soon` marks what does not exist yet (no pretending). */
export interface Entitlement {
  label: string;
  value: string;
  soon?: boolean;
}

export function entitlements(plan: PlanId): Entitlement[] {
  const rows: Entitlement[] = [
    { label: "Perfiles", value: plan === "free" ? "2 de los 4 oficios" : "Todos los oficios" },
    plan === "free"
      ? { label: "Asistente", value: "Con tu propio modelo de IA (tu clave)" }
      : { label: "Asistente", value: "Modelo de Orbit incluido", soon: true },
    { label: "Tus datos", value: "En tu equipo, sin nube" },
  ];
  if (plan !== "free") rows.push({ label: "Sincronización entre equipos", value: "Calendarios y dispositivos", soon: true });
  if (plan === "team") rows.push({ label: "Espacios compartidos y roles", value: "Dueño, editor y lector", soon: true });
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
  /** Why it is locked, in plain words. */
  reason?: string;
}

/**
 * Whether `id` can be opened. Gratis keeps the profiles already chosen and lets the person add until
 * the limit; Pro and Equipos open every trade. The active profile is always counted as chosen.
 */
export function profileAccess(plan: PlanId, chosen: string[], id: string, active?: string | null): Access {
  const kept = withActive(chosen, active);
  if (kept.includes(id) || kept.length < PROFILE_LIMIT[plan]) return { allowed: true };
  return { allowed: false, reason: `Tu plan ${PLAN_LABEL[plan]} incluye ${PROFILE_LIMIT[plan]} perfiles. Quita uno en Cuenta o pasa a Pro.` };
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

const withActive = (chosen: string[], active?: string | null) => (active && !chosen.includes(active) ? [active, ...chosen] : chosen);

export interface Identity {
  /** Full name, as written. */
  name: string;
  /** How Orbit addresses the person ("Ana", "Dra. Pérez"); empty means the first name. */
  callMe: string;
}

const MAX_NAME = 80;
const clean = (text: string) => text.replace(/\s+/g, " ").trim().slice(0, MAX_NAME);

export function readIdentity(storage: Store | undefined = globalThis.localStorage): Identity {
  return { name: clean(safe(() => storage?.getItem(NAME_KEY) ?? "", "")), callMe: clean(safe(() => storage?.getItem(CALL_KEY) ?? "", "")) };
}

export function saveIdentity(identity: Identity, storage: Store | undefined = globalThis.localStorage): Identity {
  const next = { name: clean(identity.name), callMe: clean(identity.callMe) };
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

/** Current plan, chosen profiles and identity, kept in step across views. */
export function usePlan() {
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
  const setPlan = useCallback((plan: PlanId) => savePlan(plan), []);
  const setChosen = useCallback((ids: string[]) => saveChosen(ids), []);
  const setIdentity = useCallback((identity: Identity) => saveIdentity(identity), []);
  return { ...state, setPlan, setChosen, setIdentity };
}
