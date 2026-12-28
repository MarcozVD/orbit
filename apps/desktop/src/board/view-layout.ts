import { DEFAULT_FORMULA, tradeCatalog } from "../lib/trade-catalog.ts";
import type { Project } from "@orbit/shared";
import { MODULE_TITLES, type KeyValueStore, type ModuleKey, type PanelParams, type SectionKey, projectOf, spaceOf } from "./sections.ts";

/**
 * How a view holds modules (T33, D56): every view has one fixed theme (its main content) and two fixed
 * slots for modules — a side column and a strip under the main content. A module goes where it belongs
 * with a preset size (S / M / L). There is no free dragging or resizing.
 */

export type Slot = "side" | "bottom";
export type ModuleSize = "S" | "M" | "L";

/** Heights of the presets, in px. Widths come from the slot. */
export const SIZE_HEIGHT: Record<ModuleSize, number> = { S: 240, M: 340, L: 460 };
export const SIZE_LABEL: Record<ModuleSize, string> = { S: "Pequeño", M: "Mediano", L: "Grande" };

export interface ViewModule {
  id: string;
  params: PanelParams;
  size: ModuleSize;
  collapsed?: boolean;
}

interface Meta {
  slot: Slot;
  size: ModuleSize;
}

/** Where each module lives and how big it starts. Wide ones (a table, a week) take the strip. */
export const MODULE_META: Record<ModuleKey, Meta> = {
  due: { slot: "side", size: "M" },
  plan: { slot: "side", size: "M" },
  agenda: { slot: "side", size: "M" },
  kanban: { slot: "bottom", size: "L" },
  list: { slot: "bottom", size: "M" },
  calendar: { slot: "bottom", size: "L" },
  inbox: { slot: "side", size: "M" },
  projects: { slot: "side", size: "M" },
  detail: { slot: "side", size: "L" },
  calculator: { slot: "side", size: "M" },
  agents: { slot: "bottom", size: "L" },
  chat: { slot: "side", size: "L" },
  entity: { slot: "side", size: "L" },
  // T50 Q26: under the plan of the day, where the eye already is.
  semaphore: { slot: "bottom", size: "M" },
  week: { slot: "bottom", size: "L" },
  matrix: { slot: "bottom", size: "M" },
  tradecalc: { slot: "side", size: "L" },
  workflows: { slot: "side", size: "M" },
  "judicial-terms": { slot: "bottom", size: "M" },
  "case-file": { slot: "side", size: "M" },
  "hearing-prep": { slot: "bottom", size: "M" },
  "study-load": { slot: "bottom", size: "M" },
  "study-blocks": { slot: "bottom", size: "M" },
  "required-grade": { slot: "side", size: "L" },
  "dian-calendar": { slot: "bottom", size: "L" },
  "client-status": { slot: "side", size: "M" },
  "control-agenda": { slot: "bottom", size: "M" },
  "patient-followup": { slot: "side", size: "M" },
};

/** What "Añadir módulo" offers: the extras. The theme of each view (kanban, calendar, inbox, agents…) is its tabs, not a module. */
export const ADDABLE: ModuleKey[] = ["due", "plan", "agenda", "detail", "projects", "calculator", "workflows", "entity", "semaphore", "week", "matrix"];

/** The modules that are the theme of a view, so a saved legacy board does not duplicate them. */
export function themeModules(section: SectionKey): ModuleKey[] {
  if (section === "today") return ["plan", "due"];
  if (section === "inbox") return ["inbox"];
  if (section === "calendar") return ["calendar"];
  if (section === "agents") return ["agents"];
  return ["kanban", "list"];
}

export const slotOf = (module: ModuleKey): Slot => MODULE_META[module].slot;

const mod = (module: ModuleKey, size?: ModuleSize, extra: Partial<PanelParams> = {}): ViewModule => ({ id: module, params: { module, ...extra }, size: size ?? MODULE_META[module].size });

function tradeModules(profileId: string | null | undefined): ModuleKey[] {
  return (tradeCatalog(profileId)?.trade_modules ?? []).filter(known);
}

export function addableModules(profileId: string | null | undefined): ModuleKey[] {
  const modules = new Set([...ADDABLE, ...tradeModules(profileId)]);
  if (profileId && Object.hasOwn(DEFAULT_FORMULA, profileId)) modules.add("tradecalc");
  return [...modules];
}

/** The modules a view starts with. Pure data. */
export function defaultViewModules(section: SectionKey, profile: { id: string; kind: string } | null = null, projects: Project[] = []): ViewModule[] {
  void projects;
  switch (section) {
    case "today":
      return [
        ...(profile?.id === "profile:lawyer" ? [mod("calculator")] : []),
        ...tradeModules(profile?.id).map((key) => mod(key)),
      ].map(m => ({ ...m, collapsed: true }));
    case "calendar":
      return [mod("due")];
    default:
      return [];
  }
}

export function nextModuleId(module: ModuleKey, taken: string[]): string {
  if (!taken.includes(module)) return module;
  let n = 2;
  while (taken.includes(`${module}:${n}`)) n += 1;
  return `${module}:${n}`;
}

/** Adds a module in its own slot with its preset size. */
export function addViewModule(list: ViewModule[], params: PanelParams): ViewModule[] {
  return [...list, { id: nextModuleId(params.module, list.map((m) => m.id)), params, size: MODULE_META[params.module].size, collapsed: false }];
}

export const toggleViewModule = (list: ViewModule[], id: string): ViewModule[] =>
  list.map(m => m.id === id ? { ...m, collapsed: !m.collapsed } : m);

export const removeViewModule = (list: ViewModule[], id: string): ViewModule[] => list.filter((m) => m.id !== id);

export const resizeViewModule = (list: ViewModule[], id: string, size: ModuleSize): ViewModule[] => list.map((m) => (m.id === id ? { ...m, size } : m));

/** Moves a module one place up or down among the ones of its slot. */
export function moveViewModule(list: ViewModule[], id: string, dir: "up" | "down", singleColumn = false): ViewModule[] {
  const target = list.find((m) => m.id === id);
  if (!target) return list;
  const slot = slotOf(target.params.module);
  const same = singleColumn ? list : list.filter((m) => slotOf(m.params.module) === slot);
  const at = same.findIndex((m) => m.id === id);
  const swapWith = same[dir === "up" ? at - 1 : at + 1];
  if (!swapWith) return list;
  return list.map((m) => (m.id === id ? swapWith : m.id === swapWith.id ? target : m));
}

export const modulesInSlot = (list: ViewModule[], slot: Slot): ViewModule[] => list.filter((m) => slotOf(m.params.module) === slot);

// ── persistence ──────────────────────────────────────────────────────────────

export const storageKey = (profileId: string, section: SectionKey): string => `orbit.view.${profileId}.${section}`;
/** The key of the free-board layout this replaces (T23); read once to migrate, then left alone. */
export const legacyKey = (profileId: string, section: SectionKey): string => `orbit.board.${profileId}.${section}`;

const known = (m: unknown): m is ModuleKey => typeof m === "string" && Object.hasOwn(MODULE_TITLES, m);

const isViewModule = (m: unknown): m is ViewModule => {
  if (!m || typeof m !== "object") return false;
  const r = m as Record<string, unknown>;
  const p = r.params as Record<string, unknown> | undefined;
  return typeof r.id === "string" && (r.size === "S" || r.size === "M" || r.size === "L") && !!p && known(p.module)
    && (r.collapsed === undefined || typeof r.collapsed === "boolean");
};

const LAYOUT_VERSION = 5;

export function saveViewModules(store: KeyValueStore, profileId: string, section: SectionKey, list: ViewModule[]): void {
  const key = storageKey(profileId, section);
  const raw = store.getItem(key);
  if (raw) {
    try {
      const saved = JSON.parse(raw);
      if (saved?.version > LAYOUT_VERSION) return;
      if (saved?.version === LAYOUT_VERSION && JSON.stringify(saved.modules) === JSON.stringify(list)) return;
    } catch {
      // Replace corrupt data only with a valid layout.
    }
  }
  store.setItem(key, JSON.stringify({ version: LAYOUT_VERSION, modules: list }));
}

/** Boxes of the old free board → modules: theme modules are dropped (they are the tabs now), the rest keep their module and scope. */
export function migrateLegacyBoxes(section: SectionKey, boxes: unknown): ViewModule[] | null {
  if (!Array.isArray(boxes)) return null;
  const theme = themeModules(section);
  const out: ViewModule[] = [];
  for (const b of boxes) {
    const params = (b as { params?: Record<string, unknown> } | null)?.params;
    if (!params || !known(params.module)) continue;
    if (theme.includes(params.module) || out.some((m) => m.id === (b as { id?: unknown }).id)) continue;
    const scope: Partial<PanelParams> = {};
    if (typeof params.spaceId === "string") scope.spaceId = params.spaceId;
    if (typeof params.projectId === "string") scope.projectId = params.projectId;
    const id = typeof (b as { id?: unknown }).id === "string" ? ((b as { id: string }).id) : params.module;
    out.push({ id, params: { module: params.module, ...scope }, size: MODULE_META[params.module].size });
  }
  return out;
}

/** Show newly shipped trade tools once, while keeping custom arrangements and later removals. */
function addNewTradeModules(list: ViewModule[], profileId: string, section: SectionKey): ViewModule[] {
  if (section !== "today") return list;
  return tradeModules(profileId)
    .filter((key) => !ADDABLE.includes(key) && !list.some(({ params }) => params.module === key))
    .reduce((modules, module) => addViewModule(modules, { module }), list);
}

function upgradeModules(list: ViewModule[], profileId: string, section: SectionKey, version?: unknown): ViewModule[] {
  const modules = withoutChat(list);
  const revision = typeof version === "number" ? version : 0;
  if (revision >= LAYOUT_VERSION || section !== "today") return modules;
  let upgraded = revision >= 3 ? modules : addNewTradeModules(modules, profileId, section);
  if (revision < 4 && profileId === "profile:lawyer" && !upgraded.some((m) => m.params.module === "calculator")) {
    upgraded = addViewModule(upgraded, { module: "calculator" });
  }
  return upgraded.map(m => ({ ...m, collapsed: true }));
}

/**
 * T50 Q26: the Chat block is gone (the assistant lives in its panel). A saved board that still had it
 * gets the Detail block in that place, unless it already has one.
 */
function withoutChat(list: ViewModule[]): ViewModule[] {
  if (!list.some((m) => m.params.module === "chat")) return list;
  const hasDetail = list.some((m) => m.params.module === "detail");
  return list.flatMap((m) => (m.params.module !== "chat" ? [m] : hasDetail ? [] : [{ id: "detail", params: { module: "detail" as const }, size: MODULE_META.detail.size }]));
}

/**
 * The saved modules of a view: the new layout if there is one, otherwise the old free board converted,
 * otherwise `null` (use the defaults). Never throws: a corrupt entry only means "use the defaults".
 */
export function loadViewModules(store: KeyValueStore, profileId: string, section: SectionKey): ViewModule[] | null {
  try {
    const raw = store.getItem(storageKey(profileId, section));
    if (raw) {
      const parsed = JSON.parse(raw) as { version?: unknown; modules?: unknown };
      if (Array.isArray(parsed.modules) && parsed.modules.every(isViewModule)) {
        return upgradeModules(parsed.modules, profileId, section, parsed.version);
      }
      return null;
    }
    const legacy = store.getItem(legacyKey(profileId, section));
    if (legacy) {
      const migrated = migrateLegacyBoxes(section, (JSON.parse(legacy) as { boxes?: unknown }).boxes);
      if (migrated) return upgradeModules(migrated, profileId, section);
    }
  } catch {
    // fall through to the defaults
  }
  return null;
}

export function resetViewModules(store: KeyValueStore, profileId: string, section: SectionKey): void {
  store.removeItem(storageKey(profileId, section));
  store.removeItem(legacyKey(profileId, section));
}

/** Removes every saved layout of a profile (Settings → "Restablecer vistas"). */
export function resetAllViews(store: KeyValueStore & { length: number; key(i: number): string | null }, profileId: string): void {
  const prefixes = [`orbit.view.${profileId}.`, `orbit.board.${profileId}.`];
  const keys: string[] = [];
  for (let i = 0; i < store.length; i += 1) {
    const k = store.key(i);
    if (k && prefixes.some((p) => k.startsWith(p))) keys.push(k);
  }
  keys.forEach((k) => store.removeItem(k));
}

// ── tabs ─────────────────────────────────────────────────────────────────────

export type TabId = "summary" | "inbox" | "agenda" | "month" | "agents" | "board" | "list" | "table" | "timeline" | "due";

export interface TabSpec {
  id: TabId;
  label: string;
}

/** The sub-views of each view (the pill tabs under the title, as in R-kanban-vista). */
/** The new view that fits each trade best (T50 Q28, R3 §1.2); marked "sugerida" on its tab. */
export function suggestedTab(profileId: string | null | undefined): TabId | null {
  if (profileId === "profile:lawyer" || profileId === "profile:student") return "timeline";
  if (profileId === "profile:accountant") return "table";
  return null;
}

export function tabsFor(section: SectionKey): TabSpec[] {
  if (section === "today") return [{ id: "summary", label: "Resumen" }];
  if (section === "inbox") return [{ id: "inbox", label: "Pendientes" }];
  if (section === "calendar")
    return [
      { id: "agenda", label: "Agenda" },
      { id: "month", label: "Mes" },
    ];
  if (section === "agents") return [{ id: "agents", label: "Equipo" }];
  if (spaceOf(section) || projectOf(section))
    return [
      { id: "board", label: "Tablero" },
      { id: "list", label: "Lista" },
      // T50 Q28: two views that serve almost every trade (R3 §1.1).
      { id: "table", label: "Tabla" },
      { id: "timeline", label: "Cronograma" },
      { id: "due", label: "Vencimientos" },
    ];
  return [];
}
