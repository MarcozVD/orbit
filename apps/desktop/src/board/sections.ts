import type { Project, Space } from "@orbit/shared";

/** A module the person can put in a section's board (the "Añadir módulo" catalogue). */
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
  | "agents"
  | "chat"
  | "entity"
  | "semaphore"
  | "week"
  | "matrix"
  | "tradecalc"
  | "workflows";

export interface PanelParams {
  module: ModuleKey;
  /** Kanban, list, deadlines: only this space. */
  spaceId?: string;
  /** Kanban, list, deadlines: only this project. */
  projectId?: string;
}

/** Where a box sits in the 12-column grid. */
export interface BoxSpec {
  id: string;
  params: PanelParams;
  x: number;
  y: number;
  w: number;
  h: number;
}

export const COLS = 12;
export const ROW_HEIGHT = 36;
export const MARGIN = 12;
export const MIN_W = 3;
export const MIN_H = 4;
/** Under this width the boxes stack in one column instead of floating on the grid. */
export const NARROW_PX = 1024;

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
  chat: "Chat",
  entity: "Ficha 360",
  semaphore: "Semáforo",
  week: "Semana académica",
  matrix: "Matriz de obligaciones",
  tradecalc: "Calculadora de oficio",
  workflows: "Flujos",
};

export const CATALOG: ModuleKey[] = ["due", "plan", "agenda", "kanban", "list", "calendar", "inbox", "projects", "detail", "calculator", "agents", "chat", "workflows", "entity", "semaphore", "week", "matrix", "tradecalc"];

export type SizeKey = "S" | "M" | "L" | "full";
export const SIZES: Record<SizeKey, { label: string; w: number; h: number }> = {
  S: { label: "Pequeño", w: 4, h: 6 },
  M: { label: "Mediano", w: 6, h: 9 },
  L: { label: "Grande", w: 8, h: 13 },
  full: { label: "Ancho completo", w: 12, h: 0 },
};

/** A section is a board: `today`, `inbox`, `calendar`, `agents`, `space:<id>` or `project:<id>`. */
export type SectionKey = string;

export const isBoardSection = (key: SectionKey): boolean =>
  ["today", "inbox", "calendar", "agents"].includes(key) || key.startsWith("space:") || key.startsWith("project:");

export const spaceOf = (key: SectionKey): string | null => (key.startsWith("space:") ? key.slice(6) : null);
export const projectOf = (key: SectionKey): string | null => (key.startsWith("project:") ? key.slice(8) : null);

const box = (id: string, params: PanelParams, x: number, y: number, w: number, h: number): BoxSpec => ({ id, params, x, y, w, h });

/** What the board needs of a profile to pick its trade modules (T26): the id and the kind. */
export interface TradeProfile {
  id: string;
  kind: string;
}

/**
 * The "Hoy" board of each trade (D52). HUECO: the profile does not carry its modules yet (a
 * `default_modules` field would be a contract change, see R1 §5.4), so the choice lives here, by
 * profile id with the kind as fallback. A board saved before this change keeps its old boxes until
 * the person uses "Restablecer".
 */
export function todayBoxes(profile: TradeProfile | null): BoxSpec[] {
  const plan = box("plan", { module: "plan" }, 0, 0, 6, 9);
  const due = box("due", { module: "due" }, 6, 0, 6, 9);
  const agenda = box("agenda", { module: "agenda" }, 0, 9, 6, 9);
  const chat = box("chat", { module: "chat" }, 6, 9, 6, 14);
  const trade = profile?.id === "profile:doctor" ? "doctor" : (profile?.kind ?? "");
  switch (trade) {
    case "lawyer":
      return [plan, due, box("semaphore", { module: "semaphore" }, 0, 9, 6, 9), box("entity", { module: "entity" }, 6, 9, 6, 13), { ...agenda, y: 18 }, box("workflows", { module: "workflows" }, 6, 22, 6, 9), box("chat", { module: "chat" }, 0, 31, 12, 12)];
    case "student":
      return [plan, due, box("week", { module: "week" }, 0, 9, 12, 14), { ...agenda, y: 23 }, box("chat", { module: "chat" }, 6, 23, 6, 14)];
    case "accountant":
      return [
        box("matrix", { module: "matrix" }, 0, 0, 12, 8),
        box("entity", { module: "entity" }, 0, 8, 6, 13),
        box("semaphore", { module: "semaphore" }, 6, 8, 6, 9),
        { ...plan, y: 21 },
        box("kanban", { module: "kanban" }, 6, 21, 6, 13),
        box("workflows", { module: "workflows" }, 0, 30, 6, 9),
      ];
    case "doctor":
      return [box("entity", { module: "entity" }, 0, 0, 6, 13), box("semaphore", { module: "semaphore" }, 6, 0, 6, 9), { ...agenda, y: 13 }, { ...plan, x: 6, y: 13 }, box("workflows", { module: "workflows" }, 0, 22, 12, 8)];
    default:
      return [plan, due, agenda, chat];
  }
}

/** Default arrangement of each section (D46). Pure data: the board turns it into boxes. */
export function defaultBoxes(section: SectionKey, projects: Project[] = [], _spaces: Space[] = [], profile: TradeProfile | null = null): BoxSpec[] {
  void _spaces;
  switch (section) {
    case "today":
      return todayBoxes(profile);
    case "inbox":
      return [box("inbox", { module: "inbox" }, 0, 0, 7, 14), box("detail", { module: "detail" }, 7, 0, 5, 14)];
    case "calendar":
      return [box("calendar", { module: "calendar" }, 0, 0, 8, 18), box("due", { module: "due" }, 8, 0, 4, 9)];
    case "agents":
      return [box("agents", { module: "agents" }, 0, 0, 7, 18), box("detail", { module: "detail" }, 7, 0, 5, 18)];
    default: {
      const projectId = projectOf(section) ?? undefined;
      const spaceId = spaceOf(section) ?? projects.find((p) => p.id === projectId)?.space_id ?? undefined;
      const scope = { ...(spaceId ? { spaceId } : {}), ...(projectId ? { projectId } : {}) };
      return [
        box("kanban", { module: "kanban", ...scope }, 0, 0, 8, 13),
        box("due", { module: "due", ...scope }, 8, 0, 4, 7),
        box("list", { module: "list", ...scope }, 0, 13, 8, 10),
        box("detail", { module: "detail" }, 8, 7, 4, 16),
      ];
    }
  }
}

/** Next free box id for a module: `kanban`, then `kanban:2`, `kanban:3`… */
export function nextBoxId(module: ModuleKey, taken: string[]): string {
  if (!taken.includes(module)) return module;
  let n = 2;
  while (taken.includes(`${module}:${n}`)) n += 1;
  return `${module}:${n}`;
}

/** Adds a module at the bottom of the board, medium size. */
export function addBox(boxes: BoxSpec[], params: PanelParams): BoxSpec[] {
  const id = nextBoxId(params.module, boxes.map((b) => b.id));
  const bottom = boxes.reduce((m, b) => Math.max(m, b.y + b.h), 0);
  return [...boxes, box(id, params, 0, bottom, SIZES.M.w, SIZES.M.h)];
}

export const removeBox = (boxes: BoxSpec[], id: string): BoxSpec[] => boxes.filter((b) => b.id !== id);

/** Resizes a box to a preset; "full" keeps the height and spans every column. */
export function resizeBox(boxes: BoxSpec[], id: string, size: SizeKey): BoxSpec[] {
  const preset = SIZES[size];
  return boxes.map((b) => (b.id === id ? { ...b, w: preset.w, h: preset.h || b.h, x: Math.min(b.x, COLS - preset.w) } : b));
}

export type Direction = "left" | "right" | "up" | "down";

/** Moves a box one step: the keyboard / menu alternative to dragging it. */
export function moveBox(boxes: BoxSpec[], id: string, dir: Direction): BoxSpec[] {
  return boxes.map((b) => {
    if (b.id !== id) return b;
    if (dir === "left") return { ...b, x: Math.max(0, b.x - 1) };
    if (dir === "right") return { ...b, x: Math.min(COLS - b.w, b.x + 1) };
    if (dir === "up") return { ...b, y: Math.max(0, b.y - 2) };
    return { ...b, y: b.y + 2 };
  });
}

/** Reading order (top to bottom, then left to right): the one-column stack of narrow windows. */
export function stackOrder(boxes: BoxSpec[]): BoxSpec[] {
  return [...boxes].sort((a, b) => a.y - b.y || a.x - b.x);
}

export const storageKey = (profileId: string, section: SectionKey) => `orbit.board.${profileId}.${section}`;

/** The minimal storage surface (`localStorage` fits), so tests do not need a browser. */
export interface KeyValueStore {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
}

const isBox = (b: unknown): b is BoxSpec => {
  if (!b || typeof b !== "object") return false;
  const r = b as Record<string, unknown>;
  const p = r.params as Record<string, unknown> | undefined;
  return (
    typeof r.id === "string" &&
    [r.x, r.y, r.w, r.h].every((n) => typeof n === "number" && Number.isFinite(n)) &&
    !!p &&
    typeof p.module === "string" &&
    (CATALOG as string[]).includes(p.module)
  );
};

export function saveBoxes(store: KeyValueStore, profileId: string, section: SectionKey, boxes: BoxSpec[]): void {
  store.setItem(storageKey(profileId, section), JSON.stringify({ version: 1, boxes }));
}

/** Saved boxes of a section, or `null` when there are none or they are not usable. */
export function loadBoxes(store: KeyValueStore, profileId: string, section: SectionKey): BoxSpec[] | null {
  const raw = store.getItem(storageKey(profileId, section));
  if (!raw) return null;
  try {
    const parsed = JSON.parse(raw) as { boxes?: unknown };
    if (!Array.isArray(parsed.boxes) || !parsed.boxes.every(isBox)) return null;
    return parsed.boxes;
  } catch {
    return null;
  }
}

export function resetBoxes(store: KeyValueStore, profileId: string, section: SectionKey): void {
  store.removeItem(storageKey(profileId, section));
}

/** Removes every saved board of a profile (Settings → "Restablecer tableros"). */
export function resetAllBoxes(store: KeyValueStore & { length: number; key(i: number): string | null }, profileId: string): void {
  const prefix = `orbit.board.${profileId}.`;
  const keys: string[] = [];
  for (let i = 0; i < store.length; i += 1) {
    const k = store.key(i);
    if (k?.startsWith(prefix)) keys.push(k);
  }
  keys.forEach((k) => store.removeItem(k));
}

/**
 * Nav-like keys describing what the person can see right now, derived from the open boxes.
 * Notices use them to skip things already on screen.
 */
export function viewingKeys(boxes: PanelParams[]): string[] {
  const keys = new Set<string>();
  for (const p of boxes) {
    if (p.module === "kanban" && p.spaceId) keys.add(`space:${p.spaceId}`);
    if (p.module === "list" || p.module === "calendar") keys.add("list");
    if (p.module === "inbox") keys.add("inbox");
    if (p.module === "plan" || p.module === "agenda") keys.add("today");
  }
  return [...keys];
}

export interface TargetSection {
  section: string;
  questionId?: string;
}

/**
 * Where a notice target opens (T22 targets): `space:<id>` is that space's board, `agents:<questionId>`
 * the Agents board focused on that question, `inbox` the inbox and anything else (`today`) the day.
 */
export function sectionForTarget(target: string): TargetSection {
  if (target.startsWith("space:")) return { section: target };
  if (target.startsWith("agents:")) return { section: "agents", questionId: target.slice(7) };
  if (target === "inbox") return { section: "inbox" };
  if (target === "agents") return { section: "agents" };
  return { section: "today" };
}
