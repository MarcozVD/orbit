import { useMemo } from "react";
import { CalendarClock, CheckCircle2, ListChecks, Timer } from "lucide-react";
import { useOrbit } from "../data/OrbitProvider.tsx";
import { buildStats } from "../lib/summary.ts";
import { DueModule, PlanModule } from "../board/modules.tsx";

function StatCard({ label, value, icon: Icon }: { label: string; value: number; icon: typeof Timer }) {
  return (
    <div className="flex items-stretch justify-between overflow-hidden rounded-card border border-border bg-surface">
      <div className="min-w-0 p-3.5">
        <p className="truncate text-xs text-muted-foreground">{label}</p>
        <p className="mt-1.5 text-3xl font-semibold tracking-tight tabular-nums">{value}</p>
      </div>
      <div className="flex w-16 items-center justify-center border-l border-border bg-background" aria-hidden>
        <span className="flex size-9 items-center justify-center rounded-control border border-border bg-surface text-muted-foreground">
          <Icon className="size-4" strokeWidth={1.75} />
        </span>
      </div>
    </div>
  );
}

function Panel({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="flex min-h-0 flex-col rounded-card border border-border bg-surface" aria-label={title}>
      <h2 className="border-b border-border px-4 py-3 text-sm font-semibold">{title}</h2>
      <div className="orbit-scroll max-h-[380px] p-3">{children}</div>
    </section>
  );
}

/** The summary of the day: four figures, then the plan and what is due soon. */
export function SummaryScreen() {
  const { items, today } = useOrbit();
  const stats = useMemo(() => buildStats(items, today), [items, today]);
  return (
    <div className="flex flex-col gap-4">
      <div className="grid gap-3 sm:grid-cols-2 2xl:grid-cols-4">
        <StatCard label="Vencen esta semana" value={stats.dueThisWeek} icon={CalendarClock} />
        <StatCard label="Bloques de hoy" value={stats.plannedToday} icon={Timer} />
        <StatCard label="Pendientes" value={stats.open} icon={ListChecks} />
        <StatCard label="Hechos esta semana" value={stats.doneThisWeek} icon={CheckCircle2} />
      </div>
      <div className="grid gap-4 2xl:grid-cols-2">
        <Panel title="Plan del día">
          <PlanModule />
        </Panel>
        <Panel title="Vence pronto">
          <DueModule />
        </Panel>
      </div>
    </div>
  );
}
