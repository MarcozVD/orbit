import type { Actor, Item } from "@orbit/shared";
import type { OrbitEvent } from "../api/types.ts";
import { cardMessage } from "./quiet.ts";

export type NoticeKind = "success" | "error" | "info" | "action";

export interface Notice {
  /** Stable key so the same event never shows twice. */
  key: string;
  kind: NoticeKind;
  title: string;
  description?: string;
  /** Sidebar key the "Ver" / "Responder" button opens. */
  target?: string;
  actionLabel?: string;
  /** Stays until dismissed (questions wait for the person). */
  persistent?: boolean;
}

export interface ViewContext {
  /** What is on screen now: `today`, `inbox`, `space:<id>`, `list`… (from the open modules). */
  navs: string[];
}

/** Everything that is not the person themselves is "someone else" and may notify. */
export const isOtherActor = (actor: Actor | undefined): boolean => actor !== undefined && actor.kind !== "person";

const record = (v: unknown): Record<string, unknown> | null => (v && typeof v === "object" ? (v as Record<string, unknown>) : null);
const text = (v: unknown): string | undefined => (typeof v === "string" && v !== "" ? v : undefined);

/** The person already sees the item when they are on its space board, or on the list / calendar that show every item. */
export function isViewingItem(item: Pick<Item, "space_id" | "status">, navs: string[]): boolean {
  if (navs.includes(`space:${item.space_id}`) || navs.includes("list")) return true;
  return navs.includes("inbox") && item.status === "backlog";
}

/** Titles of the notices; kept here as data so `i18n` stays the only place with UI prose. */
export interface NoticeText {
  created: (who: string) => string;
  scheduled: (who: string) => string;
  deadlineFailed: string;
  question: (who: string) => string;
  runStarted: (who: string) => string;
  runFinished: (who: string) => string;
  noticeSent: string;
  view: string;
  answer: string;
}

/**
 * Event → notice, or `null` when nothing should be shown: the person did it themselves, or they
 * are already looking at the thing that changed. Pure, so it is tested without a browser.
 */
export function noticeFor(event: OrbitEvent, view: ViewContext, copy: NoticeText): Notice | null {
  if (!isOtherActor(event.actor)) return null;
  const who = event.actor.name;
  const payload = record(event.payload) ?? {};
  const key = event.id;

  switch (event.name) {
    case "item.created":
    case "block.scheduled": {
      const item = record(payload.item) as Item | null;
      if (!item || !text(item.title)) return null;
      if (event.name === "item.created" && isViewingItem(item, view.navs)) return null;
      const scheduled = event.name === "block.scheduled";
      if (scheduled && view.navs.includes("today")) return null;
      return {
        key,
        kind: "success",
        title: scheduled ? copy.scheduled(who) : copy.created(who),
        description: item.title,
        target: scheduled ? "today" : `space:${item.space_id}`,
        actionLabel: copy.view,
      };
    }
    case "deadline.failed":
      return { key, kind: "error", title: copy.deadlineFailed, description: text(payload.reason) };
    case "question.received":
    case "question.created": {
      if (view.navs.includes("inbox")) return null;
      const q = record(payload.question);
      const questionId = text(q?.id);
      return {
        key,
        kind: "action",
        title: copy.question(who),
        description: text(q?.text),
        target: questionId ? `agents:${questionId}` : "inbox",
        actionLabel: copy.answer,
        persistent: true,
      };
    }
    case "run.started": {
      if (view.navs.includes("agents")) return null;
      const run = record(payload.run);
      return { key, kind: "info", title: copy.runStarted(text(run?.agent_name) ?? who), target: "agents", actionLabel: copy.view };
    }
    case "run.finished":
      if (view.navs.includes("agents")) return null;
      return { key, kind: "info", title: copy.runFinished(who), target: "agents", actionLabel: copy.view };
    case "notice.sent": {
      // Shape of T13's `Notice` (canal 16:36, D33): { id, kind, sent_at, message, payload,
      // proposed_block, answer }. HUECO: not in the generated types yet, so it is read defensively.
      const notice = record(payload.notice);
      if (!notice || notice.answer) return null;
      const kind = text(notice.kind);
      const proposed = record(notice.proposed_block);
      const urgent = kind === "deadline_soon" || kind === "calendar_clash";
      const needsAnswer = proposed !== null || kind === "pending_question" || kind === "pending_approval";
      const message = text(notice.message);
      return {
        key: text(notice.id) ?? key,
        kind: urgent ? "error" : needsAnswer ? "action" : "info",
        title: copy.noticeSent,
        description: message && proposed ? cardMessage(message) : message,
        target: needsAnswer ? "inbox" : "today",
        actionLabel: needsAnswer ? copy.answer : copy.view,
        persistent: needsAnswer,
      };
    }
    default:
      return null;
  }
}

/** Event names that can become a notice; everything else on the bus is ignored. */
export const WATCHED_EVENTS = [
  "item.created",
  "block.scheduled",
  "deadline.failed",
  "question.received",
  "question.created",
  "run.started",
  "run.finished",
  "notice.sent",
] as const;
