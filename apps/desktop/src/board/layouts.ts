import type { ProfileKind, Space } from "@orbit/shared";

/** A module the person can put on the board (the "+ módulo" catalogue). */
export type ModuleKey =
  | "due"
  | "plan"
  | "agenda"
  | "kanban"
  | "list"
  | "calendar"
  | "inbox"
  | "projects"
  | "detail"
  | "calculator"
  | "agents";

export interface PanelParams {
  module: ModuleKey;
  /** Kanban: which space. */
  spaceId?: string;
  /** List: filter by project. */
  projectId?: string;
  /** Agents: question to bring into view when the module opens from a notification. */
  questionId?: string;
}

export interface PanelSpec {
  id: string;
  params: PanelParams;
  /** Where it goes relative to a panel placed before it; the first panel has none. */
  placement?: { reference: string | typeof ROOT; direction: "right" | "below" };
  /** Initial size in px of the new group. */
  size?: { width?: number; height?: number };
}

/** Placement reference meaning "at the edge of the whole board", not next to a given panel. */
export const ROOT = "root" as const;

/** Titles shown on the tabs and in the catalogue. Profile words (proceso…) are added by the caller. */
export const MODULE_TITLES: Record<ModuleKey, string> = {
  due: "Vence pronto",
  plan: "Plan del día",
  agenda: "Agenda",
  kanban: "Tablero",
  list: "Lista",
  calendar: "Calendario",
  inbox: "Bandeja",
  projects: "Avance",
  detail: "Detalle",
  calculator: "Calculadora de términos",
  agents: "Agentes",
};

export const CATALOG: ModuleKey[] = ["due", "plan", "agenda", "kanban", "list", "calendar", "inbox", "projects", "detail", "calculator", "agents"];

/** Space for the main board of each profile: lawyer → Procesos, student → Entregas, otherwise the first. */
export function mainSpace(kind: ProfileKind | undefined, spaces: Space[]): Space | undefined {
  const ordered = [...spaces].sort((a, b) => a.order - b.order);
  if (kind === "student") {
    return ordered.find((s) => /entrega/i.test(s.name) || /entrega/i.test(s.id)) ?? ordered[0];
  }
  return ordered[0];
}

/** Home board of each profile (T19 §5). Pure data: the Board turns it into dockview panels. */
export function defaultBoard(kind: ProfileKind | undefined, spaces: Space[]): PanelSpec[] {
  const spaceId = mainSpace(kind, spaces)?.id;
  if (kind === "student") {
    return [
      { id: "kanban", params: { module: "kanban", spaceId } },
      { id: "calendar", params: { module: "calendar" }, placement: { reference: "kanban", direction: "right" }, size: { width: 640 } },
      { id: "plan", params: { module: "plan" }, placement: { reference: "calendar", direction: "below" } },
    ];
  }
  // Lawyer and everyone else: what expires soon, the day's plan and agenda on top; the board and detail below.
  return [
    { id: "due", params: { module: "due" } },
    { id: "plan", params: { module: "plan" }, placement: { reference: "due", direction: "right" } },
    { id: "agenda", params: { module: "agenda" }, placement: { reference: "plan", direction: "right" } },
    { id: "kanban", params: { module: "kanban", spaceId }, placement: { reference: ROOT, direction: "below" }, size: { height: 440 } },
    { id: "detail", params: { module: "detail" }, placement: { reference: "kanban", direction: "right" }, size: { width: 420 } },
  ];
}

/** Next free panel id for a module: `kanban`, then `kanban:2`, `kanban:3`… */
export function nextPanelId(module: ModuleKey, taken: string[]): string {
  if (!taken.includes(module)) return module;
  let n = 2;
  while (taken.includes(`${module}:${n}`)) n += 1;
  return `${module}:${n}`;
}

export const storageKey = (profileId: string) => `orbit.board.${profileId}`;

/** The minimal storage surface (`localStorage` fits), so tests do not need a browser. */
export interface KeyValueStore {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
}

export function saveLayout(store: KeyValueStore, profileId: string, layout: unknown): void {
  store.setItem(storageKey(profileId), JSON.stringify(layout));
}

/** Saved layout of a profile, or `null` when there is none or it is not usable JSON. */
export function loadLayout(store: KeyValueStore, profileId: string): unknown | null {
  const raw = store.getItem(storageKey(profileId));
  if (!raw) return null;
  try {
    const parsed: unknown = JSON.parse(raw);
    return parsed && typeof parsed === "object" ? parsed : null;
  } catch {
    return null;
  }
}

export function resetLayout(store: KeyValueStore, profileId: string): void {
  store.removeItem(storageKey(profileId));
}

export interface TargetModule {
  module: ModuleKey;
  params?: Partial<PanelParams>;
}

/**
 * Where a notice target opens: `space:<id>` → kanban, `agents:<questionId>` → the agents module
 * focused on that question, `inbox` → the inbox (the old default was the day plan).
 */
export function moduleForTarget(target: string): TargetModule {
  if (target.startsWith("space:")) return { module: "kanban", params: { spaceId: target.slice(6) } };
  if (target.startsWith("agents:")) return { module: "agents", params: { questionId: target.slice(7) } };
  if (target === "inbox") return { module: "inbox" };
  return { module: "plan" };
}

/**
 * Nav-like keys describing what the person can see right now, derived from the open modules.
 * `lib/notify` uses them to skip notices about things already on screen.
 */
export function viewingKeys(panels: PanelParams[]): string[] {
  const keys = new Set<string>();
  for (const p of panels) {
    if (p.module === "kanban" && p.spaceId) keys.add(`space:${p.spaceId}`);
    if (p.module === "list" || p.module === "calendar") keys.add("list");
    if (p.module === "inbox") keys.add("inbox");
    if (p.module === "plan" || p.module === "agenda") keys.add("today");
  }
  return [...keys];
}
