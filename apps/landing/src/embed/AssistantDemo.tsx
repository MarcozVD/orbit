import { useEffect, useRef, useState } from "react";
import { Keyboard, Mic, Square, X } from "lucide-react";
import { Badge, Button, DeadlineCard, ThinkingOrb, cn } from "@orbit/ui";
import type { Calculation } from "@orbit/shared";
import { frameAt, T } from "./script.ts";

/**
 * The real assistant pieces of the app (`@orbit/ui`: ThinkingOrb, Button, DeadlineCard with its
 * "Ver cálculo" dialog) playing a spoken exchange. Nothing leaves the page and nothing is saved.
 */

// HUECO: precomputed. Same input and output as the engine's fixture "Apelación de auto con festivo"
// (rules/tests/cgp-business-days.json), with the reposición rule (CGP, art. 318: same 3 business days).
const CALC: Calculation = {
  id: "ejemplo",
  item_id: "ejemplo",
  computed_at: "2026-12-04T08:00:00-05:00",
  request: { start_date: "2026-12-04", amount: 3, unit: "business_days", calendar: "co-judicial", rule_id: "reposicion" },
  result: {
    due_date: "2026-12-10",
    rule: { id: "reposicion", name: "Recurso de reposición", norm: "CGP, art. 318" },
    counted_days: ["2026-12-07", "2026-12-09", "2026-12-10"],
    excluded_days: [
      { date: "2026-12-05", reason: "weekend", label: "Sábado" },
      { date: "2026-12-06", reason: "weekend", label: "Domingo" },
      { date: "2026-12-08", reason: "holiday", label: "Inmaculada Concepción" },
    ],
    explanation_es:
      "Recurso de reposición (CGP, art. 318): el plazo de 3 días hábiles desde el 04/12/2026 vence el 10/12/2026. Se excluyeron 3 días, entre ellos el 08/12/2026 (Inmaculada Concepción).",
  },
};

const reduced = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;

export function AssistantDemo() {
  const [ms, setMs] = useState(() => (reduced() ? T.proposal : 0));
  const [answer, setAnswer] = useState<"none" | "added" | "later">("none");
  const playing = useRef(!reduced());
  const visible = useRef(true);

  // The landing tells the frame when it is on screen; only same-origin messages count.
  useEffect(() => {
    const onMessage = (event: MessageEvent) => {
      if (event.origin !== location.origin) return;
      const data: unknown = event.data;
      if (data && typeof data === "object" && "orbitDemo" in data) visible.current = (data as { orbitDemo: unknown }).orbitDemo === "play";
    };
    window.addEventListener("message", onMessage);
    // Tell the landing the demo is drawn, so it can drop its loading veil.
    if (window.parent !== window) window.parent.postMessage({ orbitDemo: "ready" }, location.origin);
    return () => window.removeEventListener("message", onMessage);
  }, []);

  useEffect(() => {
    let last = performance.now();
    let raf = 0;
    const tick = (now: number) => {
      const dt = now - last;
      last = now;
      if (playing.current && visible.current && document.visibilityState === "visible") {
        setMs((prev) => {
          const next = prev + dt;
          // Loop after a pause on the proposal, unless the visitor already answered it.
          return next >= T.end ? 0 : next;
        });
      }
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, []);

  const f = frameAt(ms);
  const restart = () => {
    setAnswer("none");
    setMs(0);
    playing.current = !reduced();
  };
  const decide = (choice: "added" | "later") => {
    setAnswer(choice);
    playing.current = false;
  };

  const list = useRef<HTMLDivElement>(null);
  useEffect(() => {
    list.current?.scrollTo({ top: list.current.scrollHeight, behavior: "smooth" });
  }, [f.said, f.steps.length, f.proposal, answer]);

  return (
    <div className="flex h-full flex-col bg-surface text-foreground">
      <header className="flex items-center gap-3 border-b border-border px-4 py-2.5">
        <ThinkingOrb state={f.orb} size={32} theme="auto" className="size-7" />
        <div className="min-w-0 flex-1">
          <p className="text-sm font-semibold">Asistente</p>
          <p className="truncate text-xs text-muted-foreground">{f.recording ? "Escuchando…" : f.reply && !f.proposal ? "Respondiendo…" : f.steps.length && !f.proposal ? "Trabajando…" : "Listo para ayudarte"}</p>
        </div>
        <Badge variant="accent" className="shrink-0">Ejemplo · simulado</Badge>
        <X className="size-4 text-muted-foreground" aria-hidden />
      </header>

      <div ref={list} className="min-h-0 flex-1 space-y-4 overflow-y-auto px-4 py-4 text-[14px] leading-relaxed" aria-live="polite">
        {f.said ? (
          <p className="ml-auto flex max-w-[85%] items-start gap-1.5 rounded-card border border-border bg-surface-2 px-3 py-2 relief">
            <Mic className="mt-1 size-3.5 shrink-0 text-muted-foreground" aria-hidden />
            {f.said}
          </p>
        ) : (
          <p className="pt-8 text-center text-sm text-muted-foreground">Toca el orbe y cuéntale lo que te llegó.</p>
        )}
        {f.steps.length && !f.reply ? (
          <ul className="space-y-1 text-[13px] text-muted-foreground">
            {f.steps.map((step) => (
              <li key={step} className="flex items-center gap-2">
                <span className="size-1.5 animate-pulse rounded-full bg-ok" aria-hidden /> {step}
              </li>
            ))}
          </ul>
        ) : null}
        {f.reply ? <p className="max-w-[92%]">{f.reply}</p> : null}
        {f.proposal ? (
          <div className="space-y-2" data-proposal>
            <DeadlineCard
              deadline={{
                id: "ejemplo",
                title: "Recurso de reposición",
                matterName: "López vs. Rivas",
                dueDate: "2026-12-10",
                dueLabel: "Vence el 10 dic",
                urgency: "soon",
                norm: "CGP, art. 318",
                calculation: CALC,
              }}
            />
            {answer === "none" ? (
              <div className="flex gap-2">
                <Button size="sm" onClick={() => decide("added")}>Agregar</Button>
                <Button size="sm" variant="ghost" onClick={() => decide("later")}>Ahora no</Button>
              </div>
            ) : (
              <p className="text-[13px] text-muted-foreground" role="status">
                {answer === "added" ? "En la app quedaría agregado con su bloque. Esto es un ejemplo: no se guardó nada." : "Listo, no agrego nada."}
              </p>
            )}
          </div>
        ) : null}
      </div>

      <div className="flex flex-col items-center gap-2 border-t border-border py-4 text-center">
        <button
          type="button"
          onClick={restart}
          aria-label="Repetir el ejemplo"
          className={cn(
            "relative flex size-24 cursor-pointer items-center justify-center rounded-full border border-border bg-surface relief transition-shadow hover:relief-hover",
            f.recording && "ring-2 ring-danger/50 ring-offset-2 ring-offset-background",
          )}
        >
          <ThinkingOrb state={f.orb} size={64} theme="auto" className="size-[80px]" />
        </button>
        <p className="text-[13px] font-medium" role="status">{f.status}</p>
        <p className={cn("line-clamp-2 min-h-[2.6em] max-w-[90%] text-[13px] text-muted-foreground", !f.recording && "invisible")}>{f.partial}</p>
        <div className="flex items-center gap-2">
          <Button type="button" variant="outline" size="sm" tabIndex={-1} aria-hidden>
            <Square /> Detener
          </Button>
          <Button type="button" variant="ghost" size="sm" tabIndex={-1} aria-hidden>
            <Keyboard /> Escribir
          </Button>
        </div>
      </div>
    </div>
  );
}
