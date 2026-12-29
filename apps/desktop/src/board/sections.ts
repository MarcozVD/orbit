import { t } from "../i18n.ts";

/** A module the person can put in a section's board (the "Añadir módulo" catalogue). */
export type ModuleKey =
  | "stats"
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
  | "workflows"
  | "judicial-terms"
  | "case-file"
  | "hearing-prep"
  | "study-load"
  | "study-blocks"
  | "required-grade"
  | "dian-calendar"
  | "client-status"
  | "control-agenda"
  | "patient-followup";

export interface PanelParams {
  module: ModuleKey;
  /** Kanban, list, deadlines: only this space. */
  spaceId?: string;
  /** Kanban, list, deadlines: only this project. */
  projectId?: string;
}

export const MODULE_TITLES: Record<ModuleKey, string> = {
  stats: t("board.stats"),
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
  tradecalc: t("board.tradecalc"),
  workflows: "Flujos",
  "judicial-terms": "Radar de términos",
  "case-file": "Ficha de proceso",
  "hearing-prep": "Audiencias y preparación",
  "study-load": "Carga y choques de la semana",
  "study-blocks": "Plan por bloques",
  "required-grade": "Nota necesaria y promedio",
  "dian-calendar": "Calendario de obligaciones DIAN",
  "client-status": "Semáforo por cliente",
  "control-agenda": "Agenda de controles",
  "patient-followup": "Seguimiento de pacientes",
};

export const CATALOG = Object.keys(MODULE_TITLES) as ModuleKey[];

/** A view of the app: `today`, `inbox`, `calendar`, `agents`, `space:<id>` or `project:<id>`. */
export type SectionKey = string;

export const isBoardSection = (key: SectionKey): boolean =>
  ["today", "inbox", "calendar", "agents"].includes(key) || key.startsWith("space:") || key.startsWith("project:");

export const spaceOf = (key: SectionKey): string | null => (key.startsWith("space:") ? key.slice(6) : null);
export const projectOf = (key: SectionKey): string | null => (key.startsWith("project:") ? key.slice(8) : null);

/** The minimal storage surface (`localStorage` fits), so tests do not need a browser. */
export interface KeyValueStore {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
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
