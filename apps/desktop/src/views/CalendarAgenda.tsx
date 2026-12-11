import { useMemo } from "react";
import { Calendar } from "@orbit/ui";
import { CalendarClock, Clock, Timer } from "lucide-react";
import { EmptyBlock } from "../components/States.tsx";
import { useBoard } from "../board/BoardContext.tsx";
import { useOrbit } from "../data/OrbitProvider.tsx";
import { isoDay } from "../lib/dates.ts";
import { busyDays, entriesOn } from "../lib/summary.ts";
import { CalendarFrame, parseDay, useCalendarPlace } from "./CalendarFrame.tsx";

const longDay = (day: string) => new Intl.DateTimeFormat("es-CO", { weekday: "long", day: "numeric", month: "long" }).format(parseDay(day));

/** Agenda: the month on the left (days with something carry a dot), the chosen day's agenda on the right, in one panel. */
export function CalendarAgenda() {
  const { items, today } = useOrbit();
  const { openItem, selectedId } = useBoard();
  const place = useCalendarPlace(today);
  const busy = useMemo(() => busyDays(items), [items]);
  const entries = useMemo(() => entriesOn(items, place.day), [items, place.day]);
  const busyDates = useMemo(() => [...busy].map(parseDay), [busy]);

  return (
    <CalendarFrame label="Agenda" month={place.month} onMove={place.moveMonth} onToday={place.goToday}>
      <div className="grid lg:grid-cols-[minmax(280px,340px)_minmax(0,1fr)]">
        <div className="flex justify-center border-b border-border p-4 lg:border-b-0 lg:border-r">
          <Calendar
            mode="single"
            hideNavigation
            selected={parseDay(place.day)}
            onSelect={(d) => d && place.setDay(isoDay(d))}
            month={parseDay(place.month)}
            modifiers={{ busy: busyDates }}
            modifiersClassNames={{ busy: "[&>button]:after:absolute [&>button]:after:bottom-1 [&>button]:after:size-1 [&>button]:after:rounded-full [&>button]:after:bg-current" }}
            classNames={{ month_caption: "hidden" }}
            className="w-full bg-transparent p-0 [--cell-size:2.4rem]"
          />
        </div>
        <section aria-label="Agenda del día" className="min-w-0 p-4">
          <h3 className="text-[15px] font-medium first-letter:uppercase">{longDay(place.day)}</h3>
          <p className="mb-3 text-xs text-muted-foreground">{place.day === today ? "Hoy" : "Día elegido"} · {entries.length === 0 ? "sin nada" : `${entries.length} ${entries.length === 1 ? "cosa" : "cosas"}`}</p>
          {entries.length === 0 ? (
            <EmptyBlock title="Día libre" body="No hay citas ni vencimientos este día." />
          ) : (
            <ul className="flex flex-col gap-2">
              {entries.map(({ item, kind, time }) => {
                const Icon = kind === "due" ? CalendarClock : kind === "block" ? Timer : Clock;
                return (
                  <li key={item.id}>
                    <button
                      type="button"
                      onClick={() => openItem(item)}
                      data-item-id={item.id}
                      className={`flex w-full cursor-pointer items-center gap-3 rounded-control border bg-surface-2 p-2.5 text-left relief transition-colors hover:border-foreground/30 ${selectedId === item.id ? "border-foreground/40" : "border-border"}`}
                    >
                      <span className="flex size-8 shrink-0 items-center justify-center rounded-control border border-border bg-surface text-muted-foreground">
                        <Icon className="size-4" strokeWidth={1.75} />
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-[13px] font-medium">{item.title}</span>
                        <span className="block text-xs text-muted-foreground">{kind === "due" ? "Vencimiento" : kind === "block" ? `Bloque · ${time}` : `Cita · ${time}`}</span>
                      </span>
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </section>
      </div>
    </CalendarFrame>
  );
}
