import type { Item, Project } from "@orbit/shared";
import { clockOf, dayOf, daysBetween } from "./dates.ts";

/**
 * Pure models behind the trade modules (T26, D52): Semáforo, Ficha 360, Semana académica and Matriz de
 * obligaciones. They only reshape what the API already returns (`items`, `projects`); nothing is stored
 * and nothing is invented. The dates come from the items, which come from the deadline engine.
 */

const OPEN = new Set(["backlog", "todo", "in_progress", "blocked"]);
export const isOpen = (item: Item): boolean => OPEN.has(item.status);

export type Tone = "danger" | "warn" | "ok" | "neutral";

/** Red when overdue or within 3 days, amber within 14, green otherwise. */
export function toneForDays(days: number): Tone {
  if (days <= 3) return "danger";
  if (days <= 14) return "warn";
  return "ok";
}

export function daysLabel(days: number): string {
  if (days < 0) return days === -1 ? "venció ayer" : `venció hace ${-days} d`;
  if (days === 0) return "hoy";
  if (days === 1) return "mañana";
  return `${days} d`;
}

// ── Semáforo por proyecto ────────────────────────────────────────────────────

export interface SemaphoreRow {
  projectId: string;
  projectName: string;
  /** The deadline that decides the colour: the nearest open one. */
  itemId: string;
  title: string;
  dueDate: string;
  days: number;
  tone: Tone;
  /** Open items with a due date in this project. */
  openCount: number;
  hasCalculation: boolean;
}

export function buildSemaphore(items: Item[], projects: Project[], today: string): SemaphoreRow[] {
  const rows: SemaphoreRow[] = [];
  for (const project of projects) {
    const due = items
      .filter((i) => i.project_id === project.id && i.due_date && isOpen(i) && i.kind !== "time_block")
      .sort((a, b) => (a.due_date as string).localeCompare(b.due_date as string));
    const next = due[0];
    if (!next?.due_date) continue;
    const days = daysBetween(today, next.due_date);
    rows.push({
      projectId: project.id,
      projectName: project.name,
      itemId: next.id,
      title: next.title,
      dueDate: next.due_date,
      days,
      tone: toneForDays(days),
      openCount: due.length,
      hasCalculation: next.calculation_id !== null,
    });
  }
  return rows.sort((a, b) => a.days - b.days || a.projectName.localeCompare(b.projectName));
}

// ── Ficha 360 ────────────────────────────────────────────────────────────────

export interface EntityCard {
  project: Project;
  deadlines: { item: Item; days: number; tone: Tone }[];
  events: Item[];
  tasks: Item[];
  notes: Item[];
  done: number;
  total: number;
}

const byStart = (a: Item, b: Item) => (a.starts_at ?? a.due_date ?? "").localeCompare(b.starts_at ?? b.due_date ?? "");

export function buildEntityCard(items: Item[], project: Project, today: string): EntityCard {
  const mine = items.filter((i) => i.project_id === project.id);
  const deadlines = mine
    .filter((i) => i.due_date && isOpen(i) && i.kind !== "time_block" && i.kind !== "event")
    .sort((a, b) => (a.due_date as string).localeCompare(b.due_date as string))
    .map((item) => {
      const days = daysBetween(today, item.due_date as string);
      return { item, days, tone: toneForDays(days) };
    });
  const events = mine.filter((i) => (i.kind === "event" || i.kind === "time_block") && i.status !== "cancelled").sort(byStart);
  const notes = mine.filter((i) => i.kind === "note").sort((a, b) => b.updated_at.localeCompare(a.updated_at));
  const tasks = mine.filter((i) => i.kind !== "note" && i.kind !== "event" && i.kind !== "time_block" && !(i.due_date && isOpen(i))).sort(byStart);
  return { project, deadlines, events, tasks, notes, done: mine.filter((i) => i.status === "done").length, total: mine.length };
}

/** "María Pérez Gómez" → "M. P. G.": a patient is shown by initials until the person chooses otherwise (L4.10). */
export function initials(name: string): string {
  const parts = name.split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "";
  return parts.map((p) => `${p[0]?.toLocaleUpperCase("es")}.`).join(" ");
}

/** The vocabularies whose entity is a person under care: shown by initials by default. */
export const isPrivateEntity = (projectWord: string): boolean => ["paciente", "pacientes"].includes(projectWord.toLocaleLowerCase("es"));

/** Projects with their names cut to initials when the profile's entity is a person under care (L4.10). */
export function maskNames(projects: Project[], projectWord: string): Project[] {
  return isPrivateEntity(projectWord) ? projects.map((p) => ({ ...p, name: initials(p.name) })) : projects;
}

// ── Semana académica + plan de estudio ──────────────────────────────────────

export interface WeekBlock {
  id: string;
  start: string;
  end: string;
  title: string;
  projectName: string;
  accepted: boolean;
}

export interface WeekDay {
  date: string;
  isToday: boolean;
  blocks: WeekBlock[];
  /** Due dates that fall on this day (exams, deliveries). */
  due: { id: string; title: string; projectName: string }[];
}

/** Monday of the week that holds `date` (`YYYY-MM-DD`). */
export function mondayOf(date: string): string {
  const d = new Date(`${date}T00:00:00Z`);
  const back = (d.getUTCDay() + 6) % 7;
  d.setUTCDate(d.getUTCDate() - back);
  return d.toISOString().slice(0, 10);
}

export function addDays(date: string, n: number): string {
  const d = new Date(`${date}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}

export function buildWeek(items: Item[], projects: Project[], today: string, weekOffset = 0): WeekDay[] {
  const name = new Map(projects.map((p) => [p.id, p.name]));
  const monday = addDays(mondayOf(today), weekOffset * 7);
  return Array.from({ length: 7 }, (_, i) => {
    const date = addDays(monday, i);
    const blocks = items
      .filter((it) => it.kind === "time_block" && it.starts_at && it.ends_at && it.status !== "cancelled" && dayOf(it.starts_at) === date)
      .sort((a, b) => (a.starts_at as string).localeCompare(b.starts_at as string))
      .map((it) => ({
        id: it.id,
        start: clockOf(it.starts_at as string),
        end: clockOf(it.ends_at as string),
        title: it.title,
        projectName: (it.project_id && name.get(it.project_id)) || "",
        accepted: it.status !== "backlog",
      }));
    const due = items
      .filter((it) => it.due_date === date && isOpen(it) && it.kind !== "time_block")
      .map((it) => ({ id: it.id, title: it.title, projectName: (it.project_id && name.get(it.project_id)) || "" }));
    return { date, isToday: date === today, blocks, due };
  });
}

export interface StudyPlanRow {
  projectId: string;
  projectName: string;
  blocks: number;
  minutes: number;
  /** Next deadline of the subject, the one the blocks are for. */
  nextDue: { title: string; date: string; days: number } | null;
}

/** Blocks from today on, grouped by subject next to its countdown. */
export function buildStudyPlan(items: Item[], projects: Project[], today: string): StudyPlanRow[] {
  const rows: StudyPlanRow[] = [];
  for (const project of projects) {
    const blocks = items.filter((i) => i.project_id === project.id && i.kind === "time_block" && i.starts_at && i.ends_at && i.status !== "cancelled" && dayOf(i.starts_at) >= today);
    if (blocks.length === 0) continue;
    const minutes = blocks.reduce((sum, b) => sum + Math.max(0, Math.round((Date.parse(b.ends_at as string) - Date.parse(b.starts_at as string)) / 60_000)), 0);
    const next = items
      .filter((i) => i.project_id === project.id && i.due_date && isOpen(i) && i.kind !== "time_block" && (i.due_date as string) >= today)
      .sort((a, b) => (a.due_date as string).localeCompare(b.due_date as string))[0];
    rows.push({
      projectId: project.id,
      projectName: project.name,
      blocks: blocks.length,
      minutes,
      nextDue: next?.due_date ? { title: next.title, date: next.due_date, days: daysBetween(today, next.due_date) } : null,
    });
  }
  return rows.sort((a, b) => (a.nextDue?.days ?? 9999) - (b.nextDue?.days ?? 9999));
}

// ── Matriz de obligaciones ───────────────────────────────────────────────────

export type CellState = "overdue" | "pending" | "done";

export interface MatrixCell {
  month: string; // YYYY-MM
  items: Item[];
  state: CellState;
}

export interface MatrixRow {
  projectId: string;
  projectName: string;
  cells: MatrixCell[];
}

/** `YYYY-MM` of `date` shifted by `n` months. */
export function shiftMonth(month: string, n: number): string {
  const [y, m] = month.split("-").map(Number) as [number, number];
  const index = y * 12 + (m - 1) + n;
  return `${Math.floor(index / 12)}-${String((index % 12) + 1).padStart(2, "0")}`;
}

/**
 * Rows are clients (projects), columns months, cells the obligations (items with a due date) of that
 * client that month. A cell is overdue when something open is past due, done when everything is done.
 * Without items the matrix is empty on purpose: it is filled by hand or by the assistant, never with
 * a table of dates that Orbit has not validated.
 */
export function buildMatrix(items: Item[], projects: Project[], today: string, fromMonth: string, months = 6): { months: string[]; rows: MatrixRow[] } {
  const columns = Array.from({ length: months }, (_, i) => shiftMonth(fromMonth, i));
  const rows = projects
    .map((project) => {
      const cells = columns.map((month) => {
        const inMonth = items.filter((i) => i.project_id === project.id && i.due_date && i.kind !== "time_block" && i.kind !== "event" && i.status !== "cancelled" && (i.due_date as string).startsWith(month));
        const state: CellState = inMonth.some((i) => isOpen(i) && (i.due_date as string) < today) ? "overdue" : inMonth.length > 0 && inMonth.every((i) => i.status === "done") ? "done" : "pending";
        return { month, items: inMonth, state };
      });
      return { projectId: project.id, projectName: project.name, cells };
    })
    .filter((row) => row.cells.some((c) => c.items.length > 0))
    .sort((a, b) => a.projectName.localeCompare(b.projectName));
  return { months: columns, rows };
}

export const MONTH_NAMES = ["ene", "feb", "mar", "abr", "may", "jun", "jul", "ago", "sep", "oct", "nov", "dic"];
export const monthLabel = (month: string): string => `${MONTH_NAMES[Number(month.slice(5, 7)) - 1] ?? month} ${month.slice(2, 4)}`;
