import { useRef } from "react";
import { gsap } from "gsap";
import { useGSAP } from "@gsap/react";
import type { Calculation } from "@orbit/shared";
import { AlertTriangle, CalendarCheck2, RefreshCw } from "lucide-react";
import { Button } from "../components/button";
import type { PlanBlock, ScreenState, TodayData } from "../types";
import { AgendaList } from "./AgendaList";
import { AssistantBar } from "./AssistantBar";
import { DayPlan } from "./DayPlan";
import { DeadlineCard } from "./DeadlineCard";
import { TodayHeader } from "./TodayHeader";

gsap.registerPlugin(useGSAP);

export interface TodayScreenProps {
  state: ScreenState;
  data: TodayData;
  dark: boolean;
  onRetry: () => void;
  onPlanChange: (blocks: PlanBlock[]) => void;
  onAssistantSubmit?: (text: string) => void;
  /** Text shown in the assistant bar when no model is connected ("sin modelo", CONTRATOS §13b). */
  assistantUnavailable?: string;
  loadCalculation?: (itemId: string) => Promise<Calculation | null>;
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section data-section className="min-w-0">
      <h2 className="label-mono mb-3 px-1">{title}</h2>
      {children}
    </section>
  );
}

function Skeleton({ className }: { className: string }) {
  return <div className={`animate-pulse rounded-card bg-surface ${className}`} />;
}

export function TodayScreen({ state, data, dark, onRetry, onPlanChange, onAssistantSubmit, assistantUnavailable, loadCalculation }: TodayScreenProps) {
  const root = useRef<HTMLDivElement>(null);

  // Coreografía de entrada (respeta prefers-reduced-motion).
  useGSAP(
    () => {
      if (state !== "ready") return;
      const mm = gsap.matchMedia();
      mm.add("(prefers-reduced-motion: no-preference)", () => {
        gsap.from("[data-today-header]", { y: -16, opacity: 0, duration: 0.5, ease: "power3.out" });
        gsap.from("[data-section]", { y: 20, opacity: 0, duration: 0.5, ease: "power3.out", stagger: 0.1, delay: 0.1 });
      });
      return () => mm.revert();
    },
    { scope: root, dependencies: [state] },
  );

  const setStatus = (id: string, status: PlanBlock["status"]) =>
    onPlanChange(data.plan.map((b) => (b.id === id ? { ...b, status } : b)));

  return (
    <div ref={root} className="mx-auto flex min-h-0 flex-1 max-w-[1400px] flex-col gap-6 px-1">
      {state === "ready" || state === "empty" ? (
        <TodayHeader
          greetingName={data.greetingName}
          dateLabel={data.dateLabel}
          summary={state === "empty" ? "Nada urgente por ahora" : data.summary}
        />
      ) : (
        <Skeleton className="h-[132px] !rounded-frame" />
      )}

      {state === "loading" && (
        <div className="grid grid-cols-1 gap-6 xl:grid-cols-3" aria-busy="true" aria-label="Cargando Hoy">
          {[0, 1, 2].map((i) => (
            <div key={i} className="flex flex-col gap-3">
              <Skeleton className="h-4 w-28 !bg-muted" />
              <Skeleton className="h-28" />
              <Skeleton className="h-28" />
            </div>
          ))}
        </div>
      )}

      {state === "error" && (
        <div role="alert" className="flex flex-col items-center gap-3 rounded-card bg-surface px-6 py-14 text-center">
          <span className="flex size-12 items-center justify-center rounded-full bg-danger-soft text-danger">
            <AlertTriangle className="size-6" />
          </span>
          <h2 className="text-lg font-semibold">No pudimos cargar tu día</h2>
          <p className="max-w-md text-sm text-muted-foreground">
            Tus datos están a salvo. Revisa tu conexión e inténtalo de nuevo.
          </p>
          <Button variant="outline" onClick={onRetry}>
            <RefreshCw /> Reintentar
          </Button>
        </div>
      )}

      {state === "empty" && (
        <div className="flex flex-col items-center gap-3 rounded-card bg-surface px-6 py-14 text-center">
          <span className="flex size-12 items-center justify-center rounded-full bg-accent-soft text-accent">
            <CalendarCheck2 className="size-6" />
          </span>
          <h2 className="text-lg font-semibold">Día despejado</h2>
          <p className="max-w-md text-sm text-muted-foreground">
            No tienes vencimientos ni eventos hoy. Cuéntale al asistente qué llegó y lo agrega por ti.
          </p>
        </div>
      )}

      {state === "ready" && (
        <div className="grid grid-cols-1 gap-6 xl:grid-cols-3">
          <Section title="PLAN DEL DÍA">
            <DayPlan
              blocks={data.plan}
              onAccept={(id) => setStatus(id, "accepted")}
              onMove={(id) => setStatus(id, "suggested")}
              onDismiss={(id) => setStatus(id, "dismissed")}
            />
          </Section>
          <Section title="VENCE PRONTO">
            <div className="flex flex-col gap-3">
              {data.deadlines.map((d) => (
                <DeadlineCard key={d.id} deadline={d} dark={dark} loadCalculation={loadCalculation} />
              ))}
            </div>
          </Section>
          <Section title="AGENDA">
            <AgendaList events={data.agenda} />
          </Section>
        </div>
      )}

      <div className="sticky bottom-0 mt-auto bg-gradient-to-t from-[var(--page)] from-70% to-transparent pb-1 pt-4">
        <AssistantBar dark={dark} onSubmit={onAssistantSubmit} unavailable={assistantUnavailable} />
      </div>
    </div>
  );
}
