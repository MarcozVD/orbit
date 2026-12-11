import { noticeFor, type NoticeText } from "../notify/mapping.ts";
import { notify, useNoticePosition } from "../notify/notify.tsx";
import { useOrbitEvents } from "../notify/useOrbitEvents.ts";
import { t } from "../i18n.ts";
import type { SectionBoardHandle } from "./SectionBoard.tsx";
import { viewingKeys } from "./sections.ts";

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

/**
 * Feeds bus events to the notifications. "What the person is looking at" is the set of boxes of the
 * section on screen; the button of a notice leads to the section that holds the thing.
 */
export function NoticeBridge({ boardRef, navigate }: { boardRef: { current: SectionBoardHandle | null }; navigate: (section: string) => void }) {
  const position = useNoticePosition();
  useOrbitEvents((event) => {
    const navs = viewingKeys(boardRef.current?.params() ?? []);
    const notice = noticeFor(event, { navs }, COPY);
    if (notice) notify.show(notice, { position, onAction: (target) => navigate(target === "today" ? "today" : target) });
  });
  return null;
}
