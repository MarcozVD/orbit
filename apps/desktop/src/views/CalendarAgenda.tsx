import { useMemo, useState } from "react";
import { Calendar } from "@orbit/ui";
import { CalendarClock, Clock } from "lucide-react";
import { EmptyBlock } from "../components/States.tsx";
import { useBoard } from "../board/BoardContext.tsx";
import { useOrbit } from "../data/OrbitProvider.tsx";
import { isoDay } from "../lib/dates.ts";
import { busyDays, entriesOn } from "../lib/summary.ts";

const parse = (day: string) => new Date(`${day}T12:00:00`);
const longDay = (day: string) => new Intl.DateTimeFormat("es-CO", { weekday: "long", day: "numeric", month: "long" }).format(parse(day));

/** The calendar (shadcn Calendar) with the agenda of the chosen day beside it. Days that hold something carry a dot. */
export function CalendarAgenda() {
  const { items, today } = useOrbit();
  const { openItem, selectedId } = useBoard();
  const [day, setDay] = useState(today);
  const busy = useMemo(() => busyDays(items), [items]);
  const entries = useMemo(() => entriesOn(items, day), [items, day]);
  const busyDates = useMemo(() => [...busy].map(parse), [busy]);

  return (
    <div className="grid gap-6 lg:grid-cols-[320px_minmax(0,1fr)]">
      <div className="rounded-card border border-border bg-background p-3">
        <Calendar
          mode="single"
          selected={parse(day)}
          onSelect={(d) => d && setDay(isoDay(d))}
          defaultMonth={parse(day)}
          modifiers={{ busy: busyDates }}
          modifiersClassNames={{ busy: "[&>button]:after:absolute [&>button]:after:bottom-1 [&>button]:after:size-1 [&>button]:after:rounded-full [&>button]:after:bg-brand" }}
        />
      </div>
      <section aria-label="Agenda del día" className="min-w-0">
        <h3 className="text-base font-semibold first-letter:uppercase">{longDay(day)}</h3>
        <p className="mb-3 text-xs text-muted-foreground">{day === today ? "Hoy" : "Día elegido"}</p>
        {entries.length === 0 ? (
          <EmptyBlock title="Día libre" body="No hay citas ni vencimientos este día." />
        ) : (
          <ul className="flex flex-col gap-2">
            {entries.map(({ item, kind, time }) => (
              <li key={item.id}>
                <button type="button" onClick={() => openItem(item)} data-item-id={item.id} className={`flex w-full cursor-pointer items-center gap-3 rounded-card border bg-surface p-3 text-left hover:border-foreground/30 ${selectedId === item.id ? "border-foreground/40" : "border-border"}`}>
                  <span className="flex size-8 shrink-0 items-center justify-center rounded-control border border-border bg-background text-muted-foreground">{kind === "due" ? <CalendarClock className="size-4" /> : <Clock className="size-4" />}</span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-sm font-medium">{item.title}</span>
                    <span className="block text-xs text-muted-foreground">{kind === "due" ? "Vencimiento" : kind === "block" ? `Bloque · ${time}` : `Cita · ${time}`}</span>
                  </span>
                </button>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
