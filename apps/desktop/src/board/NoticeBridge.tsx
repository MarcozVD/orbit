import type { DockviewApi } from "dockview-react";
import { noticeFor, type NoticeText } from "../notify/mapping.ts";
import { notify, useNoticePosition } from "../notify/notify.tsx";
import { useOrbitEvents } from "../notify/useOrbitEvents.ts";
import { t } from "../i18n.ts";
import { viewingKeys, type ModuleKey, type PanelParams } from "./sections.ts";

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

/** Where the "Ver" / "Responder" button of a notice leads, now that there are modules instead of pages. */
function openTarget(target: string, openModule: (m: ModuleKey, p?: Partial<PanelParams>) => void) {
  if (target.startsWith("space:")) openModule("kanban", { spaceId: target.slice(6) });
  else if (target === "inbox") openModule("inbox");
  else if (target === "today") openModule("plan");
}

/** Feeds bus events to the notifications, using the open modules as "what the person is looking at". */
export function NoticeBridge({ api, openModule }: { api: DockviewApi | null; openModule: (m: ModuleKey, p?: Partial<PanelParams>) => void }) {
  const position = useNoticePosition();
  useOrbitEvents((event) => {
    if (!api) return;
    const navs = viewingKeys(api.panels.map((p) => p.params as PanelParams));
    const notice = noticeFor(event, { navs }, COPY);
    if (notice) notify.show(notice, { position, onAction: (target) => openTarget(target, openModule) });
  });
  return null;
}
