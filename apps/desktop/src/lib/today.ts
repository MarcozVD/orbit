import type { Item, Project } from "@orbit/shared";
import { clockOf, dayOf, dueLabel, urgencyOf, daysBetween, type Urgency } from "./dates.ts";

export interface TodayDeadline {
  id: string;
  title: string;
  matterName: string;
  dueDate: string;
  dueLabel: string;
  urgency: Urgency;
  norm: string;
}

export interface TodayBlock {
  id: string;
  start: string;
  end: string;
  title: string;
  context: string;
  /** HUECO: CONTRATOS.md does not say which status a suggested block has; see `blockStatus`. */
  status: "suggested" | "accepted" | "dismissed";
}

export interface TodayAgendaEvent {
  id: string;
  start: string;
  end: string;
  title: string;
  kind: "hearing" | "meeting" | "other";
}

export interface TodayModel {
  deadlines: TodayDeadline[];
  plan: TodayBlock[];
  agenda: TodayAgendaEvent[];
}

/** Deadlines further out than this many days do not appear in "Vence pronto". */
export const SOON_WINDOW_DAYS = 7;

/**
 * HUECO: a time block's status encodes the person's answer to the proposal — `backlog` =
 * suggested, `todo`/`in_progress` = accepted, `cancelled` = dismissed. The contract (§11) creates
 * the block on "SÍ" but never says how a proposal is stored; confirm with the integrator.
 */
export function blockStatus(item: Item): TodayBlock["status"] {
  if (item.status === "cancelled") return "dismissed";
  if (item.status === "backlog") return "suggested";
  return "accepted";
}

const OPEN = new Set(["backlog", "todo", "in_progress", "blocked"]);

/** Builds the Today screen from the real items. `eventWord` is the profile's word for hearings. */
export function buildToday(items: Item[], projects: Project[], today: string, hearingTag = "audiencia"): TodayModel {
  const projectName = new Map(projects.map((p) => [p.id, p.name]));

  const deadlines = items
    .filter((i) => i.due_date && OPEN.has(i.status) && daysBetween(today, i.due_date) <= SOON_WINDOW_DAYS)
    .sort((a, b) => (a.due_date ?? "").localeCompare(b.due_date ?? ""))
    .map<TodayDeadline>((i) => {
      const due = i.due_date ?? today;
      return {
        id: i.id,
        title: i.title,
        matterName: (i.project_id && projectName.get(i.project_id)) || "",
        dueDate: due,
        dueLabel: dueLabel(due, today),
        urgency: urgencyOf(due, today),
        norm: i.tags.find((t) => t.includes("art.")) ?? "",
      };
    });

  const todays = items.filter((i) => i.starts_at && dayOf(i.starts_at) === today);

  const plan = todays
    .filter((i) => i.kind === "time_block")
    .sort((a, b) => (a.starts_at ?? "").localeCompare(b.starts_at ?? ""))
    .map<TodayBlock>((i) => ({
      id: i.id,
      start: clockOf(i.starts_at ?? ""),
      end: clockOf(i.ends_at ?? i.starts_at ?? ""),
      title: i.title,
      context: (i.project_id && projectName.get(i.project_id)) || i.description || "",
      status: blockStatus(i),
    }));

  const agenda = todays
    .filter((i) => i.kind === "event")
    .sort((a, b) => (a.starts_at ?? "").localeCompare(b.starts_at ?? ""))
    .map<TodayAgendaEvent>((i) => ({
      id: i.id,
      start: clockOf(i.starts_at ?? ""),
      end: clockOf(i.ends_at ?? i.starts_at ?? ""),
      title: i.title,
      kind: i.tags.includes(hearingTag) ? "hearing" : i.tags.includes("reunión") ? "meeting" : "other",
    }));

  return { deadlines, plan, agenda };
}

/** One sentence under the greeting. */
export function summarize(model: TodayModel): string {
  const parts: string[] = [];
  const n = model.deadlines.length;
  if (n > 0) parts.push(`${n} ${n === 1 ? "vencimiento cercano" : "vencimientos cercanos"}`);
  const e = model.agenda.length;
  if (e > 0) parts.push(`${e} ${e === 1 ? "evento hoy" : "eventos hoy"}`);
  return parts.length > 0 ? parts.join(" · ") : "Nada urgente por ahora";
}
