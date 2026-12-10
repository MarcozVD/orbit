import type { Actor, Item } from "@orbit/shared";
import type { OrbitEvent } from "../api/types.ts";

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
  /** Nav key the person is on right now (`today`, `inbox`, `space:<id>`, `list`…). */
  nav: string;
}

/** Everything that is not the person themselves is "someone else" and may notify. */
export const isOtherActor = (actor: Actor | undefined): boolean => actor !== undefined && actor.kind !== "person";

const record = (v: unknown): Record<string, unknown> | null => (v && typeof v === "object" ? (v as Record<string, unknown>) : null);
const text = (v: unknown): string | undefined => (typeof v === "string" && v !== "" ? v : undefined);

/** The person already sees the item when they are on its space board, or on the list / calendar that show every item. */
export function isViewingItem(item: Pick<Item, "space_id" | "status">, nav: string): boolean {
  if (nav === `space:${item.space_id}` || nav === "list" || nav === "calendar") return true;
  return nav === "inbox" && item.status === "backlog";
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
      if (event.name === "item.created" && isViewingItem(item, view.nav)) return null;
      const scheduled = event.name === "block.scheduled";
      if (scheduled && view.nav === "today") return null;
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
      if (view.nav === "inbox") return null;
      const q = record(payload.question);
      return {
        key,
        kind: "action",
        title: copy.question(who),
        description: text(q?.text),
        target: "inbox",
        actionLabel: copy.answer,
        persistent: true,
      };
    }
    case "run.started": {
      if (view.nav === "agents") return null;
      const run = record(payload.run);
      return { key, kind: "info", title: copy.runStarted(text(run?.agent_name) ?? who), target: "agents", actionLabel: copy.view };
    }
    case "run.finished":
      if (view.nav === "agents") return null;
      return { key, kind: "info", title: copy.runFinished(who), target: "agents", actionLabel: copy.view };
    case "notice.sent": {
      // T13 has not landed yet; the mapping is ready for when its payload does.
      const notice = record(payload.notice);
      return { key, kind: "info", title: text(notice?.title) ?? copy.noticeSent, description: text(notice?.body) };
    }
    default:
      return null;
  }
}

/** Event names the app listens to; Tauri needs them one by one (the browser polls everything). */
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
