/**
 * Cronograma (T50 Q28): one row per dated item, a bar from its start (or creation) to its end or due
 * date, over six weeks that open with the previous one. A line marks today. Items without a date do
 * not appear here; Lista and Tabla show them.
 */
import { useMemo, useState } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import type { Item } from "@orbit/shared";
import { Button, cn } from "@orbit/ui";
import { NewItemAction, useBoard } from "../board/BoardContext.tsx";
import { t } from "../i18n.ts";
import { EmptyBlock } from "../components/States.tsx";
import { useOrbit } from "../data/OrbitProvider.tsx";
import { timelineBars, timelineStart, weekTicks } from "./table-timeline.ts";

const DAYS = 42;
const MONTHS = ["ene", "feb", "mar", "abr", "may", "jun", "jul", "ago", "sep", "oct", "nov", "dic"];
const short = (iso: string) => `${Number(iso.slice(8, 10))} ${MONTHS[Number(iso.slice(5, 7)) - 1]}`;
const shift = (iso: string, days: number) => {
  const [y, m, d] = iso.split("-").map(Number);
  const x = new Date(y, m - 1, d + days);
  return `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, "0")}-${String(x.getDate()).padStart(2, "0")}`;
};

export function TimelineView({ spaceId, projectId, onOpenItem }: { spaceId: string | null; projectId: string | null; onOpenItem: (item: Item) => void }) {
  const { items, today } = useOrbit();
  const { selectedId } = useBoard();
  const [from, setFrom] = useState(() => timelineStart(today));
  const bars = useMemo(
    () => timelineBars(items.filter((i) => i.kind !== "time_block" && i.status !== "cancelled" && (!spaceId || i.space_id === spaceId) && (!projectId || i.project_id === projectId)), from, DAYS),
    [items, spaceId, projectId, from],
  );
  const ticks = weekTicks(from, DAYS);
  const todayAt = (() => {
    const [y, m, d] = today.split("-").map(Number);
    const [fy, fm, fd] = from.split("-").map(Number);
    const offset = (new Date(y, m - 1, d).getTime() - new Date(fy, fm - 1, fd).getTime()) / 86_400_000;
    return offset >= 0 && offset < DAYS ? (offset + 0.5) / DAYS : null;
  })();

  return (
    <div className="flex flex-col gap-3" data-testid="timeline-view">
      <div className="flex items-center gap-2">
        <p className="text-[13px] font-medium">
          {short(from)} – {short(shift(from, DAYS - 1))}
        </p>
        <span className="ml-auto flex items-center gap-1">
          <Button variant="outline" size="sm" onClick={() => setFrom(timelineStart(today))}>Hoy</Button>
          <Button variant="ghost" size="icon-sm" aria-label="Semanas anteriores" onClick={() => setFrom((f) => shift(f, -14))}>
            <ChevronLeft />
          </Button>
          <Button variant="ghost" size="icon-sm" aria-label="Semanas siguientes" onClick={() => setFrom((f) => shift(f, 14))}>
            <ChevronRight />
          </Button>
        </span>
      </div>
      {bars.length === 0 ? (
        <EmptyBlock title={t("state.empty.timeline.title")} body={t("state.empty.timeline.body")} action={<NewItemAction defaults={{ spaceId, projectId }} />} />
      ) : (
        <div className="panel overflow-hidden p-0">
          <div className="grid grid-cols-[minmax(160px,240px)_minmax(0,1fr)] border-b border-border text-xs text-muted-foreground">
            <span className="px-3 py-2">Nombre</span>
            <span className="relative">
              {ticks.map((tick, i) => (
                <span key={tick} className="absolute top-0 border-l border-border py-2 pl-1.5" style={{ left: `${(i * 7 * 100) / DAYS}%` }}>
                  {short(tick)}
                </span>
              ))}
            </span>
          </div>
          <ul>
            {bars.map((bar) => {
              const overdue = bar.item.status !== "done" && bar.end < today;
              return (
                <li key={bar.item.id} className="grid grid-cols-[minmax(160px,240px)_minmax(0,1fr)] border-b border-border last:border-b-0">
                  <button type="button" onClick={() => onOpenItem(bar.item)} data-item-id={bar.item.id} className={cn("min-w-0 cursor-pointer truncate px-3 py-2 text-left text-[13px] hover:bg-muted", selectedId === bar.item.id && "bg-muted font-medium")}>
                    {bar.item.title}
                  </button>
                  <span className="relative">
                    {ticks.map((tick, i) => (
                      <span key={tick} className="absolute inset-y-0 border-l border-border/60" style={{ left: `${(i * 7 * 100) / DAYS}%` }} aria-hidden />
                    ))}
                    {todayAt !== null ? <span className="absolute inset-y-0 w-px bg-foreground/50" style={{ left: `${todayAt * 100}%` }} aria-hidden /> : null}
                    <button
                      type="button"
                      onClick={() => onOpenItem(bar.item)}
                      title={`${bar.item.title} · ${short(bar.start)} → ${short(bar.end)}`}
                      aria-label={`${bar.item.title}, de ${short(bar.start)} a ${short(bar.end)}`}
                      className={cn(
                        "absolute top-1/2 h-4 -translate-y-1/2 cursor-pointer rounded-full border relief",
                        bar.item.status === "done" ? "border-ok/40 bg-ok-soft" : overdue ? "border-danger/40 bg-danger-soft" : bar.dated ? "border-foreground/30 bg-foreground/70" : "border-muted-foreground/40 bg-muted-foreground/35",
                      )}
                      style={{ left: `${bar.left * 100}%`, width: `max(${bar.width * 100}%, 8px)` }}
                    />
                  </span>
                </li>
              );
            })}
          </ul>
        </div>
      )}
      <p className="text-xs text-muted-foreground">Barra llena: tiene hora de inicio. Gris: desde que se creó hasta que vence. Rojo: venció sin terminar. Verde: hecho.</p>
    </div>
  );
}
