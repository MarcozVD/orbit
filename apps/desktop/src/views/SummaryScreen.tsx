import { useState } from "react";
import { CalendarPlus, ChevronDown } from "lucide-react";
import type { Item } from "@orbit/shared";
import { Button, useToast } from "@orbit/ui";
import { useOrbit } from "../data/OrbitProvider.tsx";
import { t } from "../i18n.ts";
import { isoDay } from "../lib/dates.ts";
import { isUndated } from "../lib/stage.ts";
import { DueModule, PlanModule, useTodayModel } from "../board/modules.tsx";
import { NewItemAction, useBoard } from "../board/BoardContext.tsx";
import { EmptyBlock } from "../components/States.tsx";
import { nudgeManual } from "../shell/nudge.ts";

function Panel({ title, children, aside }: { title: string; children: React.ReactNode; aside?: React.ReactNode }) {
  return (
    <section data-reveal className="panel flex min-h-0 flex-col" aria-label={title}>
      <h2 className="flex items-center justify-between gap-2 border-b border-border px-4 py-2 text-[14px] font-medium">
        {title}
        {aside}
      </h2>
      <div className="px-3 py-2">{children}</div>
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
  const [expanded, setExpanded] = useState(false);
  const { items, updateItem } = useOrbit();
  const { openItem } = useBoard();
  const toast = useToast();
  const now = new Date();
  const rows = items
    .filter((i) => isUndated(i) && i.status !== "done" && i.status !== "cancelled" && i.status !== "backlog" && i.kind !== "event")
    .sort((a, b) => b.created_at.localeCompare(a.created_at));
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
  return (
    <section className="panel">
      <h2>
        <button type="button" aria-expanded={expanded} aria-controls="undated-items" onClick={() => setExpanded(!expanded)}
          className="flex w-full cursor-pointer items-center gap-2 rounded-control px-4 py-3 text-left text-sm font-semibold hover:bg-muted focus-visible:outline-2 focus-visible:outline-brand">
          {t("undated.title")}
          <span className="text-xs font-normal text-muted-foreground">
            {rows.length === 1 ? t("today.oneUndated") : t("today.undated").replace("{n}", String(rows.length))}
          </span>
          <span className="ml-auto text-xs font-normal text-muted-foreground">{t(expanded ? "board.close" : "board.open")}</span>
          <ChevronDown aria-hidden className={`size-4 ${expanded ? "rotate-180" : ""}`} />
        </button>
      </h2>
      <div id="undated-items" hidden={!expanded} className="p-3">
        {rows.length === 0 ? <p className="text-sm text-muted-foreground">{t("undated.empty")}</p> : (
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
        )}
      </div>
    </section>
  );
}

export function SummaryScreen() {
  const { items } = useOrbit();
  const { openItem } = useBoard();
  const { agenda, plan } = useTodayModel();
  if (items.length === 0) {
    return <EmptyBlock title={t("state.empty.today.title")} body={t("state.empty.today.body")} action={<NewItemAction />} />;
  }
  return (
    <div className="flex min-w-0 flex-col gap-2">
      <Panel title={t("today.first")} aside={<span className="text-xs text-muted-foreground">{t("today.due")}</span>}>
        <DueModule compact />
      </Panel>
      <Panel title={t("today.day")} aside={<span className="text-xs text-muted-foreground">
        {agenda.length === 1 ? t("today.event") : t("today.events").replace("{n}", String(agenda.length))}
      </span>}>
        {agenda.length === 0 ? <p className="text-sm text-muted-foreground">{t("today.noEvents")}</p> : (
          <ul className="divide-y divide-border">
            {agenda.map(event => (
              <li key={event.id}>
                <button type="button" className="flex min-h-9 w-full cursor-pointer items-center gap-3 rounded-control px-2 py-1.5 text-left text-sm hover:bg-muted"
                  onClick={() => openItem(items.find(item => item.id === event.id) ?? null)}>
                  <span className="shrink-0 rounded-field bg-ok-soft px-2 py-1 font-mono text-xs text-ok">{event.start}</span>
                  <span className="min-w-0 break-words">{event.title}</span>
                </button>
              </li>
            ))}
          </ul>
        )}
        {plan.some(block => block.status !== "dismissed") && <div className="mt-2"><PlanModule compact /></div>}
      </Panel>
      <Undated />
    </div>
  );
}
