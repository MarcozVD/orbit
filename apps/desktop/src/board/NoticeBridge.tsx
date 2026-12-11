import type { DockviewApi } from "dockview-react";
import { t } from "../i18n.ts";
import { noticeFor, type NoticeText } from "../notify/mapping.ts";
import { focusWindow, shouldNotifyDesktop, showDesktopNotice, windowState } from "../notify/desktop.ts";
import { notify, useNoticePosition } from "../notify/notify.tsx";
import { addPendingNotice } from "../notify/pending.ts";
import { useOrbitEvents } from "../notify/useOrbitEvents.ts";
import type { OrbitEvent } from "../api/types.ts";
import { viewingKeys, type ModuleKey, type PanelParams } from "./layouts.ts";

const COPY: NoticeText = {
  created: (who) => `${t("notice.created")} ${who}`,
  scheduled: (who) => `${t("notice.scheduled")} ${who}`,
  deadlineFailed: t("notice.deadlineFailed"),
  question: (who) => `${t("notice.question")} ${who}`,
  runStarted: (who) => `${t("notice.runStarted")} ${who}`,
  runFinished: (who) => `${t("notice.runFinished")} ${who}`,
  noticeSent: t("notice.sent"),
  view: t("notice.view"),
  answer: t("notice.answer"),
};

type Open = (m: ModuleKey, p?: Partial<PanelParams>) => void;

/** Where the "Ver" / "Responder" button of a notice leads, now that there are modules instead of pages. */
function openTarget(target: string, openModule: Open) {
  if (target.startsWith("space:")) openModule("kanban", { spaceId: target.slice(6) });
  else if (target === "inbox") openModule("inbox");
  else openModule("plan");
}

const record = (value: unknown): Record<string, unknown> | null =>
  value && typeof value === "object" ? (value as Record<string, unknown>) : null;
const text = (value: unknown): string | undefined =>
  typeof value === "string" && value !== "" ? value : undefined;

/**
 * A Windows toast for proactive notices and agent questions, only while Orbit is behind another
 * window (T22). The in-app notice keeps its own path; a toast tap focuses the app and opens the
 * module that holds the thing.
 */
async function maybeDesktop(event: OrbitEvent, openModule: Open): Promise<void> {
  const state = await windowState();
  if (!shouldNotifyDesktop(state)) return;
  const payload = record(event.payload) ?? {};
  let title = t("notice.sent");
  let body = "";
  let target = "today";
  let key = event.id;

  if (event.name === "notice.sent") {
    const notice = record(payload.notice);
    body = text(notice?.message) ?? "";
    key = text(notice?.id) ?? event.id;
    target = text(notice?.kind) === "pending_question" ? "inbox" : "today";
  } else if (event.name === "question.received" || event.name === "question.created") {
    const question = record(payload.question);
    body = text(question?.text) ?? "";
    title = `${t("notice.question")} ${event.actor.name}`;
    // HUECO: the Agents module arrives with T20; until then a question opens the inbox.
    target = "inbox";
  }
  if (!body) return;

  await showDesktopNotice({
    key,
    title,
    body,
    onOpen: () => {
      void focusWindow();
      openTarget(target, openModule);
    },
  });
}

/** Feeds bus events to the notifications, using the open modules as "what the person is looking at". */
export function NoticeBridge({ api, openModule }: { api: DockviewApi | null; openModule: Open }) {
  const position = useNoticePosition();
  useOrbitEvents((event) => {
    if (!api) return;
    const navs = viewingKeys(api.panels.map((p) => p.params as PanelParams));
    const notice = noticeFor(event, { navs }, COPY);
    if (notice) notify.show(notice, { position, onAction: (target) => openTarget(target, openModule) });

    // An answerable notice gets a card with Sí / No / Otra hora inside the app (T22).
    if (event.name === "notice.sent") {
      const payload = record(event.payload) ?? {};
      const raw = record(payload.notice);
      const block = record(raw?.proposed_block);
      const id = text(raw?.id);
      const blockId = text(block?.id);
      const message = text(raw?.message);
      if (id && blockId && message && raw?.answer == null) {
        addPendingNotice({ id, blockId, message });
      }
    }

    if (event.name === "notice.sent" || event.name === "question.received" || event.name === "question.created") {
      void maybeDesktop(event, openModule);
    }
  });
  return null;
}
