import { useImperativeHandle, useRef, useState, type Ref } from "react";
import type { Item } from "@orbit/shared";
import { Button } from "@orbit/ui";
import { Bell, X } from "lucide-react";
import { useOrbit } from "../data/OrbitProvider.tsx";
import { t } from "../i18n.ts";
import { InboxView } from "../views/InboxView.tsx";
import { AnswerCards } from "./AnswerCards.tsx";
import { usePendingNotices, useWorkflowOffers } from "./pending.ts";
import { WorkflowOffers } from "./WorkflowOffers.tsx";

export interface NoticePopoverHandle {
  show(): void;
}

export function NoticePopover({ handleRef, onOpenItem }: { handleRef: Ref<NoticePopoverHandle>; onOpenItem: (item: Item | null) => void }) {
  const popover = useRef<HTMLDivElement>(null);
  const [open, setOpen] = useState(false);
  const { items } = useOrbit();
  const approvals = usePendingNotices().length + useWorkflowOffers().length;
  const waiting = items.filter((item) => item.status === "backlog" && item.kind !== "time_block").length;
  const count = approvals + waiting;

  useImperativeHandle(handleRef, () => ({ show: () => popover.current?.showPopover() }), []);

  return (
    <>
      <Button variant="ghost" size="sm" type="button" aria-label={count ? `${t("alerts.title")} (${count})` : t("alerts.title")} aria-expanded={open} aria-controls="orbit-alerts" popoverTarget="orbit-alerts" className="relative mx-1 size-8 p-0">
        <Bell aria-hidden="true" />
        {count > 0 && <span className="absolute right-1 top-1 size-2 rounded-full bg-accent ring-2 ring-background" aria-hidden="true" />}
      </Button>
      <div ref={popover} popover="auto" id="orbit-alerts" onToggle={(event) => setOpen(event.currentTarget.matches(":popover-open"))}
        role="dialog" aria-labelledby="orbit-alerts-title"
        className="fixed bottom-auto left-auto right-3 top-10 m-0 max-h-[min(32rem,calc(100dvh-3.5rem))] w-[min(380px,calc(100vw-24px))] overflow-auto rounded-card border border-border bg-surface px-3 pb-3 text-foreground shadow-lg">
        <header className="sticky top-0 z-10 flex items-center justify-between border-b border-border bg-surface py-2">
          <h2 id="orbit-alerts-title" className="text-sm font-semibold">{t("alerts.title")}</h2>
          <Button variant="ghost" size="sm" type="button" aria-label={t("notice.answerClose")} popoverTarget="orbit-alerts" popoverTargetAction="hide" className="size-7 p-0">
            <X aria-hidden="true" />
          </Button>
        </header>
        {approvals > 0 && (
          <section className="space-y-2 border-b border-border py-3">
            <h3 className="text-sm font-semibold">{t("alerts.approvals")}</h3>
            <WorkflowOffers />
            <AnswerCards />
          </section>
        )}
        <div className="pt-2">
          <InboxView compact onOpenItem={(item) => { popover.current?.hidePopover(); onOpenItem(item); }} />
        </div>
      </div>
    </>
  );
}
