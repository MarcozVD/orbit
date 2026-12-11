import type { Item } from "@orbit/shared";
import { Button, GetStartedButton, useToast } from "@orbit/ui";
import { ListPlus } from "lucide-react";
import { EmptyBlock, ViewHeader } from "../components/States.tsx";
import { ItemCard } from "../components/ItemCard.tsx";
import { useOrbit } from "../data/OrbitProvider.tsx";
import { t } from "../i18n.ts";
import { AnswerCards } from "../notify/AnswerCards.tsx";
import { usePendingNotices, useWorkflowOffers } from "../notify/pending.ts";
import { nudgeManual } from "../shell/nudge.ts";
import { WorkflowOffers } from "../notify/WorkflowOffers.tsx";

/** Inbox = everything that arrived and is still in `backlog`, waiting to be planned. */
export function InboxView({ onOpenItem, compact = false }: { onOpenItem: (item: Item | null) => void; compact?: boolean }) {
  const { items, projects, spaces, today, moveItem } = useOrbit();
  const toast = useToast();
  const pending = items.filter((i) => i.status === "backlog" && i.kind !== "time_block");
  const projectName = new Map(projects.map((p) => [p.id, p.name]));
  const spaceName = new Map(spaces.map((s) => [s.id, s.name]));
  const approvals = usePendingNotices().length + useWorkflowOffers().length;

  return (
    <div>
      {compact ? (
        <div className="mb-2 flex items-center justify-between">
          <h3 className="text-sm font-semibold">{t("alerts.inbox")}</h3>
          <Button variant="ghost" size="sm" onClick={() => onOpenItem(null)}>{t("action.create")}</Button>
        </div>
      ) : <ViewHeader
        title={t("inbox.title")}
        subtitle={t("inbox.subtitle")}
        actions={
          <GetStartedButton variant="accent" size="sm" onClick={() => onOpenItem(null)}>
            {t("action.create")}
          </GetStartedButton>
        }
      />}
      {!compact && approvals > 0 ? (
        <section className="mb-5 max-w-3xl space-y-2" aria-label={t("alerts.approvals")}>
          <h3 className="text-[13px] font-medium">{t("alerts.approvals")}</h3>
          <WorkflowOffers />
          <AnswerCards />
        </section>
      ) : null}
      {pending.length === 0 ? (
        compact ? <p className="text-xs text-muted-foreground">{t("inbox.empty.title")}</p> : <EmptyBlock title={t("inbox.empty.title")} body={t("inbox.empty.body")} />
      ) : (
        <ul className="flex max-w-3xl flex-col gap-3">
          {pending.map((i) => (
            <li key={i.id} className="flex items-center gap-3">
              <button type="button" onClick={() => onOpenItem(i)} className="min-w-0 flex-1 cursor-pointer text-left">
                {compact ? <span className="block break-words text-sm">{i.title}</span> : <ItemCard item={i} today={today} projectName={i.project_id ? projectName.get(i.project_id) : spaceName.get(i.space_id)} />}
              </button>
              <Button
                variant="soft"
                size={compact ? "sm" : undefined}
                onClick={() =>
                  moveItem(i.id, "todo").then(
                    () => {
                      toast(t("toast.moved"));
                      nudgeManual("move");
                    },
                    () => toast(t("toast.failed"), "error"),
                  )
                }
              >
                <ListPlus /> {t("action.plan")}
              </Button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
