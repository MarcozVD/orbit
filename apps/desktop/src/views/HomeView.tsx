/**
 * Inicio (T42 Q11/Q21, T50 Q23/Q24): the assistant box with the four figures beside it, then the
 * weekly "done vs due" chart next to the latest items, and the projects at the foot. The answer never
 * pushes the page: it opens in the side panel or in a card floating under the box (the person compares
 * both and picks one). Everything comes from the store.
 */

import type { ComponentType } from "react";
import { CalendarClock, CircleDot, FolderKanban, Inbox, Plus, Sunrise } from "lucide-react";
import type { Item } from "@orbit/shared";
import { Area, AreaChart, Button, CartesianGrid, ChartContainer, ChartTooltip, ChartTooltipContent, XAxis, YAxis, cn, type ChartConfig } from "@orbit/ui";
import { useOrbit } from "../data/OrbitProvider.tsx";
import { t, tDynamic } from "../i18n.ts";
import { dueLabel, isoDay } from "../lib/dates.ts";
import { SPACE_DOT } from "../shell/AppSidebar.tsx";
import { dashboardStats, projectProgress, recentItems, weeklySeries } from "./dashboard.ts";
import { buildHomeBrief } from "./home.ts";
import { setAnswerPlace, useAnswerPlace } from "../shell/conversation.ts";
import { templatesFor } from "./templates.ts";
import { AssistantConversation } from "../shell/AssistantPanel.tsx";

const NAME_KEY = "orbit.name";

/** One figure beside the assistant box: compact, the whole card is the link (T50 Q24). */
function Stat({ label, value, hint, icon: Icon, tone, onClick }: { label: string; value: number; hint: string; icon: ComponentType<{ className?: string; strokeWidth?: number }>; tone?: "danger" | "warn"; onClick: () => void }) {
  return (
    <button type="button" onClick={onClick} data-reveal className="panel group flex min-w-0 cursor-pointer flex-col justify-between gap-3 p-3.5 text-left transition-shadow hover:relief-hover">
      <span className="flex items-start justify-between gap-2">
        <span className="text-[13px] leading-snug text-muted-foreground">{label}</span>
        <span className="flex size-8 shrink-0 items-center justify-center rounded-control border border-border bg-surface-2 text-muted-foreground relief transition-colors group-hover:text-foreground">
          <Icon className="size-4" strokeWidth={1.5} />
        </span>
      </span>
      <span>
        <span className={cn("block text-[28px] font-semibold leading-none tracking-tight tabular-nums", value > 0 && tone === "danger" && "text-danger", value > 0 && tone === "warn" && "text-warn")}>{value}</span>
        <span className="mt-1.5 block truncate text-xs text-muted-foreground">{hint}</span>
      </span>
    </button>
  );
}

/**
 * T50 Q23: the person asked to see both shapes before choosing. Visible on purpose and labelled as a
 * trial. HUECO: remove the switch and keep the chosen shape once the persona decides.
 */
function AnswerPlaceSwitch() {
  const place = useAnswerPlace();
  return (
    <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground" role="radiogroup" aria-label="Dónde ver la respuesta (prueba)">
      <span className="rounded-field border border-dashed border-border px-1.5 py-0.5">Prueba</span>
      <span>La respuesta se ve</span>
      {(["panel", "card"] as const).map((p) => (
        <button
          key={p}
          type="button"
          role="radio"
          aria-checked={place === p}
          onClick={() => setAnswerPlace(p)}
          className={cn(
            "cursor-pointer rounded-control border px-2 py-1 transition-colors",
            place === p ? "border-foreground/40 bg-surface-2 text-foreground relief" : "border-border hover:bg-muted",
          )}
          data-testid={`answer-place-${p}`}
        >
          {p === "panel" ? "en el panel lateral" : "bajo la caja"}
        </button>
      ))}
    </div>
  );
}

const chartConfig = {
  done: { label: "Hechos", color: "var(--foreground)" },
  due: { label: "Por vencer", color: "var(--muted-foreground)" },
} satisfies ChartConfig;

function WeeklyChart({ items }: { items: Item[] }) {
  const data = weeklySeries(items, new Date());
  const empty = data.every((p) => p.done === 0 && p.due === 0);
  return (
    <section data-reveal className="panel flex min-w-0 flex-col p-4" aria-labelledby="home-chart">
      <div className="flex items-start justify-between gap-3">
        <div>
          <h2 id="home-chart" className="text-[14px] font-medium">Hechos y vencimientos</h2>
          <p className="mt-0.5 text-xs text-muted-foreground">Por semana · 5 atrás y 2 por delante</p>
        </div>
        <div className="flex items-center gap-3 text-xs text-muted-foreground">
          <span className="flex items-center gap-1.5"><span className="h-0.5 w-3.5 rounded bg-foreground" aria-hidden />Hechos</span>
          <span className="flex items-center gap-1.5"><span className="h-0 w-3.5 border-t border-dashed border-muted-foreground" aria-hidden />Por vencer</span>
        </div>
      </div>
      {empty ? (
        <p className="flex flex-1 items-center justify-center py-16 text-[13px] text-muted-foreground">Cuando termines o agendes cosas, aquí verás su ritmo.</p>
      ) : (
        <ChartContainer config={chartConfig} className="mt-3 aspect-auto h-[220px] w-full">
          <AreaChart data={data} margin={{ left: -18, right: 8, top: 8, bottom: 0 }}>
            <defs>
              <pattern id="orbit-hatch" width="6" height="6" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
                <line x1="0" y1="0" x2="0" y2="6" stroke="var(--border)" strokeWidth="2" />
              </pattern>
            </defs>
            <CartesianGrid vertical={false} stroke="var(--border)" strokeDasharray="2 4" />
            <XAxis dataKey="label" tickLine={false} axisLine={false} tickMargin={8} tick={{ fill: "var(--muted-foreground)", fontSize: 11 }} />
            <YAxis allowDecimals={false} tickLine={false} axisLine={false} width={40} tick={{ fill: "var(--muted-foreground)", fontSize: 11 }} />
            <ChartTooltip cursor={{ stroke: "var(--border)" }} content={<ChartTooltipContent indicator="line" />} />
            <Area dataKey="due" type="monotone" stroke="var(--color-due)" strokeDasharray="4 4" strokeWidth={1.5} fill="transparent" isAnimationActive={false} />
            <Area dataKey="done" type="monotone" stroke="var(--color-done)" strokeWidth={2} fill="url(#orbit-hatch)" isAnimationActive={false} />
          </AreaChart>
        </ChartContainer>
      )}
    </section>
  );
}

function Recent({ items, onOpenItem }: { items: Item[]; onOpenItem: (item: Item) => void }) {
  const { spaces, projects } = useOrbit();
  const recent = recentItems(items, 6);
  const today = isoDay(new Date());
  return (
    <section data-reveal className="panel flex min-w-0 flex-col p-4" aria-labelledby="home-recent">
      <h2 id="home-recent" className="text-[14px] font-medium">Recientes</h2>
      <div className="mt-3 grid grid-cols-[minmax(0,1fr)_auto] gap-x-3 px-1 pb-1.5 text-xs text-muted-foreground">
        <span>Nombre</span>
        <span>Estado</span>
      </div>
      {recent.length === 0 ? (
        <p className="py-8 text-center text-[13px] text-muted-foreground">Aún no hay movimiento.</p>
      ) : (
        <ul className="flex flex-col gap-1">
          {recent.map((item) => {
            const where = projects.find((p) => p.id === item.project_id)?.name ?? spaces.find((s) => s.id === item.space_id)?.name;
            return (
              <li key={item.id}>
                <button type="button" onClick={() => onOpenItem(item)} data-item-id={item.id} className="grid w-full cursor-pointer grid-cols-[minmax(0,1fr)_auto] items-center gap-x-3 rounded-control border border-transparent bg-surface-2 px-2.5 py-2 text-left transition-colors hover:border-border hover:bg-muted">
                  <span className="min-w-0">
                    <span className="block truncate text-[13px]">{item.title}</span>
                    <span className="block truncate text-xs text-muted-foreground">
                      {where}
                      {item.due_date ? ` · ${dueLabel(item.due_date, today)}` : ""}
                    </span>
                  </span>
                  <span className={cn("rounded-field border border-border px-1.5 py-0.5 text-[11px]", item.status === "done" ? "text-ok" : "text-muted-foreground")}>{tDynamic("status", item.status)}</span>
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}

function Projects({ onGo }: { onGo: (section: string) => void }) {
  const { projects, items, spaces, profile } = useOrbit();
  const rows = projectProgress(projects, items);
  const today = isoDay(new Date());
  const ordered = [...spaces].sort((a, b) => a.order - b.order);
  const word = profile?.vocabulary.project ?? "proyecto";
  return (
    <section data-reveal className="panel p-4" aria-labelledby="home-projects">
      <div className="flex items-center justify-between gap-3">
        <h2 id="home-projects" className="text-[14px] font-medium first-letter:uppercase">{word}s</h2>
        <span className="text-xs text-muted-foreground tabular-nums">{rows.length}</span>
      </div>
      {rows.length === 0 ? (
        <p className="py-8 text-center text-[13px] text-muted-foreground">Crea tu primer {word} desde un espacio del menú.</p>
      ) : (
        <ul className="mt-3 grid gap-3 [grid-template-columns:repeat(auto-fill,minmax(220px,1fr))]">
          {rows.map(({ project, done, total, next }) => {
            const spaceIndex = ordered.findIndex((s) => s.id === project.space_id);
            const pct = total === 0 ? 0 : Math.round((done / total) * 100);
            return (
              <li key={project.id} data-reveal>
                <button type="button" onClick={() => onGo(`project:${project.id}`)} className="flex h-full w-full cursor-pointer flex-col rounded-card border border-border bg-surface-2 p-3.5 text-left relief transition-shadow hover:relief-hover">
                  <div className="flex items-center justify-between gap-2">
                    <span className="flex size-9 items-center justify-center rounded-control border border-border bg-surface text-muted-foreground">
                      <FolderKanban className="size-4" strokeWidth={1.5} />
                    </span>
                    <span className="flex items-center gap-1.5 text-xs text-muted-foreground">
                      <span className={cn("size-2 rounded-[2px]", SPACE_DOT[Math.max(spaceIndex, 0) % SPACE_DOT.length])} aria-hidden />
                      {ordered[spaceIndex]?.name}
                    </span>
                  </div>
                  <p className="mt-3 line-clamp-2 text-[13px] font-medium leading-snug">{project.name}</p>
                  <p className="mt-1 text-xs text-muted-foreground">{next ? dueLabel(next, today) : "Sin vencimientos"}</p>
                  <div className="mt-auto pt-3">
                    <div className="flex items-center justify-between text-xs text-muted-foreground">
                      <span>{done} de {total}</span>
                      <span className="tabular-nums">{pct}%</span>
                    </div>
                    <div className="mt-1.5 h-1 overflow-hidden rounded-full bg-muted relief-inset">
                      <div className="h-full rounded-full bg-foreground/80" style={{ width: `${pct}%` }} />
                    </div>
                  </div>
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}

export function HomeView({ onGo, onOpenItem }: { onGo: (section: string) => void; onOpenItem: (item: Item | null) => void }) {
  const { items, projects, spaces, profile } = useOrbit();
  const brief = buildHomeBrief({ name: window.localStorage.getItem(NAME_KEY), now: new Date(), items, projects, spaces, vocabulary: profile?.vocabulary });
  const stats = dashboardStats(items, new Date());
  const place = useAnswerPlace();

  return (
    <div className="orbit-scroll h-full" data-testid="home">
      <div className="mx-auto flex max-w-[1400px] flex-col gap-5 px-6 py-6">
        {/* T50 Q24: the box and the figures share the first row; the chart and the latest items follow right after. */}
        <div className="@container" data-reveal>
          <div className="grid items-start gap-4 pt-2 @4xl:grid-cols-[minmax(0,1fr)_minmax(300px,400px)]">
            <div className="flex min-w-0 flex-col gap-2">
              <AssistantConversation
                variant="hero"
                dark={false}
                answerIn={place}
                greeting={brief.greeting}
                context={brief.context}
                aside={
                  <Button variant="outline" size="sm" className="shrink-0" onClick={() => onOpenItem(null)}>
                    <Plus /> {t("action.create")}
                  </Button>
                }
                suggestions={templatesFor(profile?.id)}
              />
              <AnswerPlaceSwitch />
            </div>
            <div className="grid grid-cols-2 gap-3 @4xl:mt-[52px]">
              <Stat label="Vence hoy o venció" value={stats.dueToday} hint="Lo primero que miras" icon={CalendarClock} tone="danger" onClick={() => onGo("today")} />
              <Stat label="Vence esta semana" value={stats.dueWeek} hint="Próximos 7 días" icon={Sunrise} tone="warn" onClick={() => onGo("today")} />
              <Stat label="En curso y por hacer" value={stats.active} hint="Trabajo abierto" icon={CircleDot} onClick={() => onGo("calendar")} />
              <Stat label="Por planificar" value={stats.inbox} hint="Esperan en la bandeja" icon={Inbox} onClick={() => onGo("inbox")} />
            </div>
          </div>
        </div>

        <div className="grid gap-4 xl:grid-cols-[minmax(0,1.45fr)_minmax(0,1fr)]">
          <WeeklyChart items={items} />
          <Recent items={items} onOpenItem={onOpenItem} />
        </div>

        <Projects onGo={onGo} />
      </div>
    </div>
  );
}
