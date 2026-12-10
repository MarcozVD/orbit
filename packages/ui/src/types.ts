import type { Calculation } from "@orbit/shared";

/** Presentational shapes for the Today screen; the data itself comes from `@orbit/shared` (L2.3). */

export type Urgency = "today" | "soon" | "later";

export interface Deadline {
  id: string;
  title: string;
  matterName: string;
  dueDate: string;
  dueLabel: string;
  urgency: Urgency;
  norm: string;
  /** Already loaded explanation; when absent the card asks `loadCalculation` on "Ver cálculo". */
  calculation?: Calculation | null;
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

export type ScreenState = "ready" | "loading" | "error" | "empty";

export interface TodayData {
  greetingName: string;
  dateLabel: string;
  summary: string;
  plan: PlanBlock[];
  deadlines: Deadline[];
  agenda: AgendaEvent[];
}
