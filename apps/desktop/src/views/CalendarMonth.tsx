import { useMemo } from "react";
import { cn } from "@orbit/ui";
import { useBoard } from "../board/BoardContext.tsx";
import { useOrbit } from "../data/OrbitProvider.tsx";
import { isoDay } from "../lib/dates.ts";
import { entriesOn } from "../lib/summary.ts";
import { CalendarFrame, parseDay, useCalendarPlace } from "./CalendarFrame.tsx";

const WEEKDAYS = ["lu", "ma", "mi", "ju", "vi", "sá", "do"];
const MAX_ROWS = 3;

/** Six weeks starting on the Monday on or before the 1st. */
function gridDays(month: string): string[] {
  const first = parseDay(month);
  const offset = (first.getDay() + 6) % 7;
  const start = new Date(first.getFullYear(), first.getMonth(), 1 - offset);
  return Array.from({ length: 42 }, (_, i) => isoDay(new Date(start.getFullYear(), start.getMonth(), start.getDate() + i)));
}

const DOT = { due: "bg-warn", event: "bg-foreground", block: "bg-muted-foreground" } as const;

/**
 * Mes: the same frame, day cells and marks as Agenda (T42, añadido 2), with what each day holds.
 * A day opens in Agenda; an entry opens its sheet.
 */
export function CalendarMonth({ onOpenDay }: { onOpenDay: () => void }) {
  const { items, today } = useOrbit();
  const { openItem, selectedId } = useBoard();
  const place = useCalendarPlace(today);
  const days = useMemo(() => gridDays(place.month), [place.month]);
  const inMonth = place.month.slice(0, 7);

  return (
    <CalendarFrame label="Mes" month={place.month} onMove={place.moveMonth} onToday={place.goToday}>
      <div className="grid grid-cols-7 border-b border-border bg-surface-2">
        {WEEKDAYS.map((d) => (
          <div key={d} className="px-2 py-2 text-center text-xs text-muted-foreground">
            {d}
          </div>
        ))}
      </div>
      <div className="grid grid-cols-7">
        {days.map((day, i) => {
          const entries = entriesOn(items, day);
          const outside = day.slice(0, 7) !== inMonth;
          const isToday = day === today;
          const chosen = day === place.day;
          return (
            <div
              key={day}
              className={cn("flex min-h-[104px] min-w-0 flex-col gap-1 border-border p-1.5", i % 7 !== 6 && "border-r", i < 35 && "border-b", outside && "bg-surface-2/60")}
              data-day={day}
            >
              <button
                type="button"
                onClick={() => {
                  place.setDay(day);
                  onOpenDay();
                }}
                aria-label={`Ver ${day} en Agenda`}
                className={cn(
                  "flex size-7 cursor-pointer items-center justify-center self-start rounded-control text-[13px] tabular-nums transition-colors hover:bg-muted",
                  outside && "text-muted-foreground",
                  isToday && "bg-foreground text-background hover:bg-foreground",
                  chosen && !isToday && "ring-1 ring-foreground/40",
                )}
              >
                {Number(day.slice(8))}
              </button>
              <ul className="flex min-w-0 flex-col gap-0.5">
                {entries.slice(0, MAX_ROWS).map(({ item, kind, time }) => (
                  <li key={item.id} className="min-w-0">
                    <button
                      type="button"
                      onClick={() => openItem(item)}
                      data-item-id={item.id}
                      className={cn(
                        "flex w-full cursor-pointer items-center gap-1.5 rounded-field px-1.5 py-0.5 text-left text-xs transition-colors hover:bg-muted",
                        selectedId === item.id && "bg-muted",
                        item.status === "done" && "text-muted-foreground line-through",
                      )}
                      title={item.title}
                    >
                      <span className={cn("size-1.5 shrink-0 rounded-full", DOT[kind])} aria-hidden />
                      {time ? <span className="shrink-0 tabular-nums text-muted-foreground">{time}</span> : null}
                      <span className="min-w-0 truncate">{item.title}</span>
                    </button>
                  </li>
                ))}
                {entries.length > MAX_ROWS ? (
                  <li>
                    <button
                      type="button"
                      onClick={() => {
                        place.setDay(day);
                        onOpenDay();
                      }}
                      className="cursor-pointer px-1.5 text-xs text-muted-foreground hover:text-foreground"
                    >
                      +{entries.length - MAX_ROWS} más
                    </button>
                  </li>
                ) : null}
              </ul>
            </div>
          );
        })}
      </div>
    </CalendarFrame>
  );
}
