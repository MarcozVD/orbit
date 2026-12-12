import { useEffect, useLayoutEffect, useRef } from "react";
import { t } from "../i18n.ts";
import { noticeFor, type NoticeText } from "../notify/mapping.ts";
import { focusWindow, shouldNotifyDesktop, showDesktopNotice, windowState } from "../notify/desktop.ts";
import { notify, useNoticePosition } from "../notify/notify.tsx";
import { addPendingNotice, resetPendingNotices, resetWorkflowOffers } from "../notify/pending.ts";
import { inActiveScope, noticeSpaceId } from "../notify/profileScope.ts";
import { cardMessage, deferredNotices, desktopAction, isQuietHour } from "../notify/quiet.ts";
import { currentQuietHours, loadQuietHours } from "../notify/quietSettings.ts";
import { useOrbitEvents } from "../notify/useOrbitEvents.ts";
import type { OrbitEvent } from "../api/types.ts";
import type { ViewHandle } from "./ViewScreen.tsx";
import { sectionForTarget, viewingKeys, type TargetSection } from "./sections.ts";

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

type Open = (target: TargetSection) => void;

/** Where the "Ver" / "Responder" button of a notice leads: the section that holds the thing. */
function openTarget(target: string, open: Open) {
  open(sectionForTarget(target));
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
async function maybeDesktop(event: OrbitEvent, open: Open, canShow: () => boolean, now: Date = new Date()): Promise<void> {
  const payload = record(event.payload) ?? {};
  let title = t("notice.sent");
  let body = "";
  let target = "today";
  let key = event.id;

  if (event.name === "notice.sent") {
    const notice = record(payload.notice);
    // The native toast shows the same clean text as the bell card, without the reply protocol (T49 note).
    body = cardMessage(text(notice?.message) ?? "");
    key = text(notice?.id) ?? event.id;
    target = record(notice?.proposed_block) || ["pending_question", "pending_approval"].includes(text(notice?.kind) ?? "") ? "inbox" : "today";
  } else if (event.name === "question.received" || event.name === "question.created") {
    const question = record(payload.question);
    body = text(question?.text) ?? "";
    title = `${t("notice.question")} ${event.actor.name}`;
    const questionId = text(question?.id);
    target = questionId ? `agents:${questionId}` : "inbox";
  }
  if (!body) return;

  const notice = { key, title, body, target, spaceId: noticeSpaceId(event) };
  const quiet = isQuietHour(now, currentQuietHours());
  const inFront = !quiet ? !shouldNotifyDesktop(await windowState()) : false;
  if (!canShow()) return;
  const decision = desktopAction({
    kind: event.name === "notice.sent" ? "notice" : "question",
    quiet,
    inFront,
    notice,
  });

  // L4.10: no native toast inside the configured quiet hours. Questions stay in the app and are
  // notified once the window closes; notices already respect the same window at the engine.
  if (decision.action === "defer") {
    deferredNotices.defer(decision.notice);
    return;
  }
  if (decision.action === "skip") return;

  await showDesktopNotice({
    key,
    title,
    body,
    canShow,
    onOpen: () => {
      if (!canShow()) return;
      void focusWindow();
      openTarget(target, open);
    },
  });
}

/** Feeds bus events to the notifications, using the boxes of the section on screen as "what the person is looking at". */
export function NoticeBridge({ boardRef, navigate, section, profileId, activeSpaceIds }: {
  boardRef: { current: ViewHandle | null }; navigate: Open; section: string;
  profileId: string | null; activeSpaceIds: ReadonlySet<string> | null;
}) {
  const open = navigate;
  const position = useNoticePosition();
  const scope = useRef({ profileId, activeSpaceIds });
  useLayoutEffect(() => {
    if (scope.current.profileId !== profileId) {
      resetPendingNotices();
      resetWorkflowOffers();
      notify.clear();
    }
    scope.current = { profileId, activeSpaceIds };
  }, [activeSpaceIds, profileId]);
  useOrbitEvents((event) => {
    const canShow = () => inActiveScope(event, scope.current.activeSpaceIds);
    if (!canShow()) return;
    const navs = viewingKeys(boardRef.current?.params() ?? []);
    if (section === "agents") navs.push("agents");
    const notice = noticeFor(event, { navs }, COPY);
    if (notice) notify.show(notice, { position, onAction: (target) => openTarget(target, open) });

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
      void maybeDesktop(event, open, canShow);
    }
  });

  // Catch-up: questions that arrived during quiet hours are notified when the window closes.
  useEffect(() => {
    void loadQuietHours();
    const timer = window.setInterval(() => {
      const now = new Date();
      for (const notice of deferredNotices.due(now, isQuietHour(now, currentQuietHours()))) {
        const canShow = () => !notice.spaceId || scope.current.activeSpaceIds === null || scope.current.activeSpaceIds.has(notice.spaceId);
        void showDesktopNotice({
          key: notice.key,
          title: notice.title,
          body: notice.body,
          canShow,
          onOpen: () => {
            if (!canShow()) return;
            void focusWindow();
            openTarget(notice.target, open);
          },
        });
      }
    }, 30_000);
    return () => window.clearInterval(timer);
  }, [open]);

  return null;
}
