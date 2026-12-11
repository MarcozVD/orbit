import { Gavel, Users, CalendarClock } from "lucide-react";
import type { AgendaEvent } from "../types";

const icons = { hearing: Gavel, meeting: Users, other: CalendarClock } as const;

export function AgendaList({ events }: { events: AgendaEvent[] }) {
  if (events.length === 0) {
    return <p className="rounded-card bg-surface p-5 text-sm text-muted-foreground">Sin eventos en el calendario hoy.</p>;
  }
  return (
    <ul className="flex flex-col gap-3">
      {[...events].sort((a, b) => a.start.localeCompare(b.start)).map((e) => {
        const Icon = icons[e.kind];
        return (
          <li key={e.id} className="flex items-center gap-4 rounded-card border border-border bg-surface p-2.5">
            <span className="flex size-10 shrink-0 items-center justify-center rounded-control bg-accent-soft text-accent">
              <Icon className="size-[18px]" />
            </span>
            <div className="min-w-0">
              <p className="truncate text-[15px] font-medium">{e.title}</p>
              <p className="truncate text-sm text-muted-foreground">
                <span className="font-mono">
                  {e.start}–{e.end}
                </span>
                {e.place ? ` · ${e.place}` : ""}
              </p>
            </div>
          </li>
        );
      })}
    </ul>
  );
}
