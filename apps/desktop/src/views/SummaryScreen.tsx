import { CalendarPlus } from "lucide-react";
import type { Item } from "@orbit/shared";
import { Button, useToast } from "@orbit/ui";
import { useOrbit } from "../data/OrbitProvider.tsx";
import { t } from "../i18n.ts";
import { isoDay } from "../lib/dates.ts";
import { isUndated } from "../lib/stage.ts";
import { DueModule, PlanModule } from "../board/modules.tsx";
import { NewItemAction, useBoard } from "../board/BoardContext.tsx";
import { EmptyBlock } from "../components/States.tsx";
import { nudgeManual } from "../shell/nudge.ts";

function Panel({ title, children, aside }: { title: string; children: React.ReactNode; aside?: React.ReactNode }) {
  return (
    <section data-reveal className="panel flex min-h-0 flex-col" aria-label={title}>
      <h2 className="flex items-center justify-between gap-2 border-b border-border px-4 py-3 text-[14px] font-medium">
        {title}
        {aside}
      </h2>
      <div className="orbit-scroll max-h-[380px] p-3">{children}</div>
    </section>
  );
}

/** Next Monday (or the one after, if today is Monday), as `YYYY-MM-DD`. */
function nextMonday(now: Date): string {
  const d = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const add = ((8 - d.getDay()) % 7) || 7;
  d.setDate(d.getDate() + add);
  return isoDay(d);
}

/**
 * What is open and has no date (T42 Q8): the assistant leaves things here instead of jumping to a
 * calendar, and each row offers a date in one click. The person decides; nothing is set alone.
 */
function Undated() {
  const { items, updateItem } = useOrbit();
  const { openItem } = useBoard();
  const toast = useToast();
  const now = new Date();
  const rows = items
    .filter((i) => isUndated(i) && i.status !== "done" && i.status !== "cancelled" && i.status !== "backlog" && i.kind !== "event")
    .sort((a, b) => b.created_at.localeCompare(a.created_at))
    .slice(0, 8);
  const tomorrow = isoDay(new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1));
  const options = [
    { label: t("undated.today"), date: isoDay(now) },
    { label: t("undated.tomorrow"), date: tomorrow },
    { label: t("undated.monday"), date: nextMonday(now) },
  ];
  const set = (item: Item, date: string) =>
    updateItem(item.id, { due_date: date }).then(
      () => {
        toast(t("undated.saved"));
        nudgeManual("date");
      },
      () => toast(t("toast.failed"), "error"),
    );
  if (rows.length === 0) return <p className="px-1 py-2 text-[13px] text-muted-foreground">{t("undated.empty")}</p>;
  return (
    <ul className="flex flex-col gap-2">
      {rows.map((item) => (
        <li key={item.id} data-item-id={item.id} className="rounded-control border border-border bg-surface-2 p-2.5 relief">
          <button type="button" onClick={() => openItem(item)} className="w-full cursor-pointer text-left text-[13px] font-medium leading-snug">
            {item.title}
          </button>
          <div className="mt-2 flex flex-wrap items-center gap-1.5">
            <span className="mr-1 flex items-center gap-1 text-xs text-muted-foreground">
              <CalendarPlus className="size-3.5" aria-hidden /> {t("undated.set")}
            </span>
            {options.map((o) => (
              <Button key={o.label} variant="outline" size="xs" onClick={() => void set(item, o.date)} aria-label={`${t("undated.set")}: ${o.label}`}>
                {o.label}
              </Button>
            ))}
          </div>
        </li>
      ))}
    </ul>
  );
}

export function SummaryScreen() {
  const { items } = useOrbit();
  if (items.length === 0) {
    return <EmptyBlock title={t("state.empty.today.title")} body={t("state.empty.today.body")} action={<NewItemAction />} />;
  }
  return (
    <div className="flex flex-col gap-4">
      <div className="grid items-start gap-4 2xl:grid-cols-2">
        <Panel title="Plan del día">
          <PlanModule />
        </Panel>
        <Panel title="Vence pronto">
          <DueModule />
        </Panel>
      </div>
      <Panel title={t("undated.title")}>
        <Undated />
      </Panel>
    </div>
  );
}
