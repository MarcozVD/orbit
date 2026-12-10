// HUECO: replace with generated types from crates/core (T1). Local prop types so the UI runs without the backend (L2.3).

export type Urgency = "today" | "soon" | "later";

export interface ExcludedDay {
  /** ISO date, e.g. 2026-12-08 */
  date: string;
  /** Plain-language reason shown to the user, e.g. "Festivo: Inmaculada Concepción" */
  reason: string;
}

/** Explained calculation of a deadline (L8.2): norm, counted days, excluded days and why. */
export interface DeadlineCalculation {
  norm: string;
  startRule: string;
  startDate: string;
  countedDays: string[];
  excludedDays: ExcludedDay[];
  resultDate: string;
}

export interface Deadline {
  id: string;
  title: string;
  matterName: string;
  dueDate: string;
  dueLabel: string;
  urgency: Urgency;
  norm: string;
  calculation: DeadlineCalculation;
  /** Recién creado por el asistente: se resalta con border-beam. */
  isNew?: boolean;
}

export type PlanBlockStatus = "suggested" | "accepted" | "dismissed";

export interface PlanBlock {
  id: string;
  start: string;
  end: string;
  title: string;
  context: string;
  status: PlanBlockStatus;
}

export interface AgendaEvent {
  id: string;
  start: string;
  end: string;
  title: string;
  place?: string;
  kind: "hearing" | "meeting" | "other";
}

export interface ProfileInfo {
  id: string;
  name: string;
  trade: string;
  /** Vocabulario del perfil para las vistas de trabajo. */
  vocabulary: { matters: string; clients: string; events: string };
}

export type ScreenState = "ready" | "loading" | "error" | "empty";

export interface TodayData {
  greetingName: string;
  dateLabel: string;
  summary: string;
  plan: PlanBlock[];
  deadlines: Deadline[];
  agenda: AgendaEvent[];
}
