import { useSyncExternalStore, type ReactNode } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { Button } from "@orbit/ui";
import { isoDay } from "../lib/dates.ts";

/**
 * What Agenda and Mes share (T42, añadido 2): the chosen day and the month on screen, and the frame
 * they sit in, so switching tabs keeps the same place and the same look.
 */
let day: string | null = null;
let month: string | null = null; // YYYY-MM-01
const listeners = new Set<() => void>();
const emit = () => listeners.forEach((l) => l());
const subscribe = (l: () => void) => {
  listeners.add(l);
  return () => listeners.delete(l);
};

export const parseDay = (d: string) => new Date(`${d}T12:00:00`);
const firstOf = (d: string) => `${d.slice(0, 7)}-01`;

export function useCalendarPlace(today: string) {
  const current = useSyncExternalStore(subscribe, () => `${day ?? ""}|${month ?? ""}`, () => "|");
  const [d, m] = current.split("|");
  const chosen = d || today;
  const shown = m || firstOf(chosen);
  const setDay = (next: string) => {
    day = next;
    month = firstOf(next);
    emit();
  };
  const moveMonth = (delta: number) => {
    const base = parseDay(shown);
    month = isoDay(new Date(base.getFullYear(), base.getMonth() + delta, 1));
    emit();
  };
  const goToday = () => setDay(today);
  return { day: chosen, month: shown, setDay, moveMonth, goToday };
}

const monthTitle = (m: string) => new Intl.DateTimeFormat("es-CO", { month: "long", year: "numeric" }).format(parseDay(m));

/** One panel for both calendar tabs: month name, today and arrows on top, the content below. */
export function CalendarFrame({ month: m, onMove, onToday, aside, children, label }: { month: string; onMove: (delta: number) => void; onToday: () => void; aside?: ReactNode; children: ReactNode; label: string }) {
  return (
    <section aria-label={label} className="panel overflow-hidden" data-reveal>
      <header className="flex items-center gap-2 border-b border-border px-4 py-3">
        <h2 className="min-w-0 flex-1 truncate text-[15px] font-medium first-letter:uppercase">{monthTitle(m)}</h2>
        {aside}
        <Button variant="outline" size="sm" onClick={onToday}>
          Hoy
        </Button>
        <div className="flex items-center gap-1">
          <Button variant="outline" size="icon-sm" onClick={() => onMove(-1)} aria-label="Mes anterior">
            <ChevronLeft />
          </Button>
          <Button variant="outline" size="icon-sm" onClick={() => onMove(1)} aria-label="Mes siguiente">
            <ChevronRight />
          </Button>
        </div>
      </header>
      {children}
    </section>
  );
}
