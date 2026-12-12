import type { Item } from "@orbit/shared";
import { Badge, cn } from "@orbit/ui";
import { CalendarClock } from "lucide-react";
import { dueLabel, urgencyOf } from "../lib/dates.ts";
import { tDynamic } from "../i18n.ts";

const PRIORITY_TONE = { low: "neutral", medium: "neutral", high: "warn", urgent: "danger" } as const;

export function ItemCard({ item, today, projectName, className, selected }: { item: Item; today: string; projectName?: string; className?: string; selected?: boolean }) {
  const urgency = item.due_date ? urgencyOf(item.due_date, today) : null;
  return (
    <div data-item-id={item.id} className={cn("rounded-control border bg-surface-2 p-2.5 text-left relief transition-[border-color,box-shadow] hover:relief-hover", selected ? "border-foreground/40" : "border-border", className)}>
      <p className="text-[13px] font-medium leading-snug">{item.title}</p>
      {projectName ? <p className="mt-0.5 truncate text-xs text-muted-foreground">{projectName}</p> : null}
      <div className="mt-2 flex flex-wrap items-center gap-2">
        {item.priority === "high" || item.priority === "urgent" ? (
          <Badge variant={PRIORITY_TONE[item.priority]}>{tDynamic("priority", item.priority)}</Badge>
        ) : null}
        {item.due_date && urgency ? (
          <Badge variant={urgency === "today" ? "danger" : urgency === "soon" ? "warn" : "neutral"}>
            <CalendarClock className="size-3" /> {dueLabel(item.due_date, today)}
          </Badge>
        ) : null}
      </div>
    </div>
  );
}
