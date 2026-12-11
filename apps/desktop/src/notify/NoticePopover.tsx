import { useEffect, useImperativeHandle, useRef, useState, type Ref } from "react";
import type { Item } from "@orbit/shared";
import { Button } from "@orbit/ui";
import { ArrowRight, Bell, Inbox, ListPlus } from "lucide-react";
import { useToast } from "@orbit/ui";
import { useOrbit } from "../data/OrbitProvider.tsx";
import { t } from "../i18n.ts";
import { popIn } from "../motion/index.ts";
import { AnswerCards } from "./AnswerCards.tsx";
import { usePendingNotices, useWorkflowOffers } from "./pending.ts";
import { WorkflowOffers } from "./WorkflowOffers.tsx";

export interface NoticePopoverHandle {
  show(): void;
}

const LIMIT = 6;

/**
 * The bell (T42 Q7): a dropdown on the same surface as the app. Approvals are answered right here;
 * what still needs planning shows as compact rows; "Ver todo" opens the Bandeja view.
 */
export function NoticePopover({ handleRef, onOpenItem, onSeeAll }: { handleRef: Ref<NoticePopoverHandle>; onOpenItem: (item: Item | null) => void; onSeeAll: () => void }) {
  const popover = useRef<HTMLDivElement>(null);
  const [open, setOpen] = useState(false);
  const { items, moveItem } = useOrbit();
  const toast = useToast();
  const approvals = usePendingNotices().length + useWorkflowOffers().length;
  const waiting = items.filter((item) => item.status === "backlog" && item.kind !== "time_block");
  const count = approvals + waiting.length;

  useImperativeHandle(handleRef, () => ({ show: () => popover.current?.showPopover() }), []);
  useEffect(() => (open ? popIn(popover.current, -6) : undefined), [open]);
  const close = () => popover.current?.hidePopover();

  return (
    <>
      <Button
        variant="ghost"
        size="icon-sm"
        type="button"
        aria-label={count ? `${t("alerts.title")} (${count})` : t("alerts.title")}
        aria-expanded={open}
        aria-controls="orbit-alerts"
        popoverTarget="orbit-alerts"
        className="relative text-muted-foreground"
        data-testid="notices-bell"
      >
        <Bell aria-hidden="true" />
        {count > 0 && <span className="absolute right-1.5 top-1.5 size-1.5 rounded-full bg-foreground ring-2 ring-surface" aria-hidden="true" />}
      </Button>
      <div
        ref={popover}
        popover="auto"
        id="orbit-alerts"
        onToggle={(event) => setOpen(event.currentTarget.matches(":popover-open"))}
        role="dialog"
        aria-labelledby="orbit-alerts-title"
        className="fixed bottom-auto left-auto right-3 top-12 m-0 open:flex max-h-[min(34rem,calc(100dvh-4rem))] w-[min(380px,calc(100vw-24px))] flex-col overflow-hidden rounded-card border border-border bg-surface-2 p-0 text-foreground relief-hover"
      >
        <header className="flex h-11 shrink-0 items-center justify-between border-b border-border px-3">
          <h2 id="orbit-alerts-title" className="text-[13px] font-medium">{t("alerts.title")}</h2>
          {count > 0 ? <span className="text-xs tabular-nums text-muted-foreground">{count}</span> : null}
        </header>
        <div className="orbit-scroll min-h-0 flex-1">
          {approvals > 0 && (
            <section className="space-y-2 border-b border-border p-3">
              <h3 className="text-xs text-muted-foreground">{t("alerts.approvals")}</h3>
              <WorkflowOffers />
              <AnswerCards />
            </section>
          )}
          <section className="p-1.5">
            <h3 className="px-1.5 pb-1 pt-1.5 text-xs text-muted-foreground">{t("alerts.inbox")}</h3>
            {waiting.length === 0 ? (
              <p className="flex items-center gap-2 px-1.5 py-3 text-[13px] text-muted-foreground">
                <Inbox className="size-4" aria-hidden /> {t("inbox.empty.title")}
              </p>
            ) : (
              <ul>
                {waiting.slice(0, LIMIT).map((item) => (
                  <li key={item.id} className="group flex items-center gap-1 rounded-control px-1.5 hover:bg-muted">
                    <button
                      type="button"
                      onClick={() => {
                        close();
                        onOpenItem(item);
                      }}
                      className="min-w-0 flex-1 cursor-pointer truncate py-2 text-left text-[13px]"
                    >
                      {item.title}
                    </button>
                    <Button
                      variant="ghost"
                      size="icon-xs"
                      aria-label={`${t("action.plan")}: ${item.title}`}
                      title={t("action.plan")}
                      className="text-muted-foreground opacity-0 group-hover:opacity-100 focus-visible:opacity-100"
                      onClick={() =>
                        moveItem(item.id, "todo").then(
                          () => toast(t("toast.moved")),
                          () => toast(t("toast.failed"), "error"),
                        )
                      }
                    >
                      <ListPlus />
                    </Button>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>
        <footer className="shrink-0 border-t border-border p-1.5">
          <Button
            variant="ghost"
            size="sm"
            className="w-full justify-between text-[13px]"
            onClick={() => {
              close();
              onSeeAll();
            }}
          >
            Ver todo en la bandeja <ArrowRight />
          </Button>
        </footer>
      </div>
    </>
  );
}
