import { useEffect, useRef, useState } from "react";
import { Badge, Button, Input, Skeleton, cn, useToast } from "@orbit/ui";
import { CalendarClock, Check, ChevronDown, FileText, FolderTree, MessageCircle, PenLine, ScrollText, ShieldCheck, TriangleAlert, X, type LucideIcon } from "lucide-react";
import { popIn } from "../motion/index.ts";
import {
  COMING_AGENTS,
  STATE_LABEL,
  agentInfo,
  formatMs,
  formatTokens,
  handoffTo,
  type ChainRun,
  type ChainStep,
  type Failure,
  type ProposedItem,
} from "../views/agent-chain.ts";
import type { DocumentRun } from "./agent-run.ts";

export const AGENT_ICONS: Record<string, LucideIcon> = {
  conversador: MessageCircle,
  lector: FileText,
  sintetizador: ScrollText,
  clasificador: FolderTree,
  planificador: CalendarClock,
  redactor: PenLine,
  verificador: ShieldCheck,
};

const STATE_TONE: Record<ChainStep["state"], string> = {
  waiting: "bg-muted-foreground/30",
  working: "bg-foreground animate-pulse",
  done: "bg-ok",
  error: "bg-danger",
};

/** Label shown on anything that came from the built-in demonstration (H2: visible shortcut). */
export function SimulatedBadge() {
  return (
    <Badge variant="outline" className="text-[11px] font-normal text-muted-foreground" title="Demostración de desarrollo: no se envió nada y no se puede crear nada.">
      Simulado
    </Badge>
  );
}

/** Appears with a short rise when its text arrives (the person sees the agent's work land, T56). */
function Arrive({ children, className, watch }: { children: React.ReactNode; className?: string; watch: unknown }) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => popIn(ref.current, 6), [watch]);
  return <div ref={ref} className={className}>{children}</div>;
}

function Meta({ step }: { step: ChainStep }) {
  if (step.state !== "done" && step.state !== "error") return null;
  const parts = [step.model, step.tokensIn + step.tokensOut ? `${formatTokens(step.tokensIn + step.tokensOut)} tokens` : null, step.ms ? formatMs(step.ms) : null, step.cached ? "de memoria" : null].filter(Boolean);
  return parts.length ? <p className="mt-1 truncate text-[11px] tabular-nums text-muted-foreground">{parts.join(" · ")}</p> : null;
}

/** One agent of the chain: state, what it did, and on demand what it received and handed over. */
function StepRow({ run, step, index, compact }: { run: ChainRun; step: ChainStep; index: number; compact: boolean }) {
  const [open, setOpen] = useState(false);
  const info = agentInfo(step.agent);
  const Icon = AGENT_ICONS[step.agent] ?? FileText;
  const working = step.state === "working";
  return (
    <li className={cn("relative rounded-card border bg-surface-2 transition-colors", working ? "border-foreground/30 relief-hover" : "border-border relief", step.state === "waiting" && "opacity-70")} data-state={step.state} data-testid={`chain-step-${step.agent}`}>
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        disabled={step.state === "waiting"}
        className="flex w-full cursor-pointer items-start gap-3 p-3 text-left disabled:cursor-default"
      >
        <span className={cn("flex size-8 shrink-0 items-center justify-center rounded-control border border-border bg-surface", working && "border-foreground/40")} aria-hidden="true">
          <Icon className="size-4" strokeWidth={1.5} />
        </span>
        <span className="min-w-0 flex-1">
          <span className="flex items-center gap-2">
            <span className="text-[13px] font-medium">{info?.name ?? step.agent}</span>
            <span className="flex items-center gap-1.5 text-[11px] text-muted-foreground">
              <span className={cn("size-1.5 rounded-full", STATE_TONE[step.state])} aria-hidden="true" />
              {STATE_LABEL[step.state]}
            </span>
          </span>
          {working ? (
            <span className="mt-2 block space-y-1.5" aria-label="Trabajando">
              <Skeleton className="h-2.5 w-11/12" />
              <Skeleton className="h-2.5 w-2/3" />
            </span>
          ) : step.summary ? (
            <Arrive watch={step.summary} className="mt-1 text-[13px] leading-snug text-foreground">{step.summary}</Arrive>
          ) : (
            <span className={cn("mt-1 block text-[12px] leading-snug text-muted-foreground", compact && "line-clamp-1")}>{info?.role}</span>
          )}
          <Meta step={step} />
        </span>
        {step.state !== "waiting" ? <ChevronDown className={cn("mt-1 size-4 shrink-0 text-muted-foreground transition-transform", open && "rotate-180")} aria-hidden="true" /> : null}
      </button>
      {open ? (
        <div className="space-y-2 border-t border-border px-3 py-2.5 text-[12px] leading-relaxed">
          <p><span className="font-medium">Recibió: </span><span className="text-muted-foreground">{handoffTo(run, index)}</span></p>
          <p><span className="font-medium">Entregó: </span><span className="text-muted-foreground">{step.summary ?? "Todavía nada."}</span></p>
        </div>
      ) : null}
    </li>
  );
}

/** The chain of a document run, top to bottom, with a thin line joining the agents. */
export function ChainSteps({ run, compact = false }: { run: ChainRun; compact?: boolean }) {
  return (
    <ol className={cn("relative space-y-2", "before:absolute before:bottom-4 before:left-[27px] before:top-4 before:w-px before:bg-border")} aria-label="Cadena de agentes" aria-live="polite">
      {run.steps.map((step, index) => <StepRow key={step.agent} run={run} step={step} index={index} compact={compact} />)}
    </ol>
  );
}

export function FailureNote({ failure, onRetry }: { failure: Failure; onRetry?: () => void }) {
  return (
    <Arrive watch={failure.kind} className="rounded-card border border-danger/30 bg-danger/5 p-3" >
      <div role="alert" className="flex gap-2.5">
        <TriangleAlert className="mt-0.5 size-4 shrink-0 text-danger" aria-hidden="true" />
        <div className="min-w-0 space-y-1 text-[13px] leading-snug">
          <p className="font-medium">{failure.title}</p>
          <p className="text-muted-foreground">{failure.body}</p>
          <p><span className="font-medium">Cómo arreglarlo: </span>{failure.fix}</p>
          {onRetry ? <Button size="xs" variant="outline" className="mt-1" onClick={onRetry}>Volver a intentar</Button> : null}
        </div>
      </div>
    </Arrive>
  );
}

const when = (item: ProposedItem): string => {
  if (item.starts_at) {
    const d = new Date(item.starts_at);
    return d.toLocaleString("es-CO", { day: "numeric", month: "short", hour: "numeric", minute: "2-digit" });
  }
  if (item.due_date) {
    const [y, m, dd] = item.due_date.split("-").map(Number);
    return `Para el ${new Date(y, m - 1, dd).toLocaleDateString("es-CO", { day: "numeric", month: "short" })}`;
  }
  return "Sin fecha";
};

const KIND_LABEL: Partial<Record<ProposedItem["kind"], string>> = { task: "Tarea", time_block: "Bloque", reminder: "Recordatorio", event: "Evento", deadline: "Vencimiento", milestone: "Hito", note: "Nota" };

/** "¿Crear estos 3?": confirm, edit the titles, or discard. Nothing is written until the person confirms. */
export function ProposalCard({ run, doc }: { run: ChainRun; doc: DocumentRun }) {
  const toast = useToast();
  const card = useRef<HTMLElement>(null);
  const [editing, setEditing] = useState(false);
  const [items, setItems] = useState(run.proposal);
  // What cannot be created as proposed (a reminder too far ahead…) starts unchecked, with the reason.
  const [chosen, setChosen] = useState<Set<string>>(() => new Set(run.proposal.filter((p) => !p.problem).map((p) => p.id)));
  const retry = run.created > 0;
  const [error, setError] = useState<string | null>(null);
  const picked = items.filter((i) => chosen.has(i.id) && i.title.trim());
  const saving = doc.applying;

  // The proposal takes the focus when it arrives, so keyboard and screen-reader users land on it.
  useEffect(() => {
    card.current?.focus({ preventScroll: false });
  }, []);

  const confirm = async () => {
    if (picked.length === 0 || run.simulated) return;
    setError(null);
    try {
      const created = await doc.confirm(picked.map((i) => ({ index: i.index, title: i.title.trim() })));
      if (created) toast(created === 1 ? "Se creó 1 elemento" : `Se crearon ${created} elementos`);
    } catch (e) {
      setError(e instanceof Error ? e.message : "No se pudo crear. Inténtalo de nuevo.");
    }
  };

  return (
    <Arrive watch="proposal" className="rounded-card border border-foreground/20 bg-surface-2 p-3 relief">
      <section ref={card} tabIndex={-1} aria-label="Propuesta de los agentes" data-testid="agent-proposal" className="outline-none">
        {run.outcomeError ? <p role="alert" className="mb-2 text-[12px] leading-snug text-danger">{run.outcomeError}</p> : null}
        <h3 className="text-[14px] font-semibold">{retry ? (items.length === 1 ? "¿Reintentar este?" : `¿Reintentar estos ${items.length}?`) : `¿Crear ${items.length === 1 ? "esto" : `estos ${items.length}`}?`}</h3>
        {run.simulated ? <p className="mt-1 text-[11px] text-muted-foreground">Ejemplo de desarrollo: no viene de tu documento y no se puede crear.</p> : null}
        <ul className="mt-2.5 space-y-1.5">
          {items.map((item) => (
            <li key={item.id} className="flex items-start gap-2.5 rounded-control border border-border bg-surface px-2.5 py-2">
              <input
                type="checkbox"
                className="mt-1 size-3.5 cursor-pointer accent-foreground"
                checked={chosen.has(item.id)}
                onChange={(e) => setChosen((prev) => { const next = new Set(prev); if (e.target.checked) next.add(item.id); else next.delete(item.id); return next; })}
                aria-label={`Incluir ${item.title}`}
                disabled={saving}
              />
              <span className="min-w-0 flex-1">
                {editing ? (
                  <Input value={item.title} onChange={(e) => setItems((prev) => prev.map((p) => (p.id === item.id ? { ...p, title: e.target.value } : p)))} className="h-7 text-[13px]" aria-label="Título" maxLength={160} />
                ) : (
                  <span className="block text-[13px] leading-snug">{item.title}</span>
                )}
                <span className="mt-0.5 block text-[11px] text-muted-foreground">{KIND_LABEL[item.kind] ?? "Elemento"} · {when(item)}</span>
                {item.problem ? <span className="mt-0.5 block text-[11px] text-warn">{item.problem}</span> : null}
              </span>
            </li>
          ))}
        </ul>
        {run.skipped > 0 ? <p className="mt-2 text-[11px] text-muted-foreground">{run.skipped === 1 ? "1 propuesta no se pudo convertir y se dejó fuera." : `${run.skipped} propuestas no se pudieron convertir y se dejaron fuera.`}</p> : null}
        {error ? <p role="alert" className="mt-2 text-[12px] text-danger">{error}</p> : null}
        <div className="mt-3 flex flex-wrap gap-1.5">
          <Button size="sm" onClick={() => void confirm()} disabled={saving || run.simulated || picked.length === 0} data-testid="proposal-confirm">
            <Check /> {saving ? "Creando…" : `${retry ? "Reintentar" : "Crear"} ${picked.length}`}
          </Button>
          <Button size="sm" variant="outline" onClick={() => setEditing((v) => !v)} aria-pressed={editing} disabled={saving}>
            <PenLine /> {editing ? "Listo" : "Editar"}
          </Button>
          <Button size="sm" variant="ghost" onClick={doc.discard} disabled={saving}>
            <X /> Descartar
          </Button>
        </div>
      </section>
    </Arrive>
  );
}

/** What happened after confirming or discarding. A partial write says so and is never replayed. */
export function RunOutcome({ run }: { run: ChainRun }) {
  if (run.phase === "discarded") return <p className="text-[13px] text-muted-foreground">Descartado. No se creó nada.</p>;
  if (run.phase !== "done") return null;
  return (
    <Arrive watch="done" className="space-y-1 text-[13px] text-muted-foreground">
      <p>{run.created ? `Listo: ${run.created === 1 ? "se creó 1 elemento" : `se crearon ${run.created} elementos`}.` : run.outcomeError ? "No se creó nada." : "Los agentes leyeron el documento y no encontraron nada que crear."}</p>
      {run.outcomeError ? <p role="alert" className="text-danger">{run.outcomeError}</p> : null}
    </Arrive>
  );
}

/** The document run inside the assistant: chain, then proposal, outcome or honest failure. */
export function DocumentRunCard({ doc, onRetry }: { doc: DocumentRun; onRetry?: () => void }) {
  const { run } = doc;
  if (run.phase === "idle") return null;
  return (
    <Arrive watch={run.words} className="space-y-2.5">
      <section className="space-y-2.5" aria-label="Lectura del documento" data-testid="document-run">
        <div className="flex items-center justify-between gap-2">
          <p className="text-[12px] font-medium text-muted-foreground">Leyendo tu documento · {run.words} palabras</p>
          <div className="flex items-center gap-1">
            {run.simulated ? <SimulatedBadge /> : null}
            {run.phase !== "running" && run.phase !== "proposal" ? (
              <Button size="icon-xs" variant="ghost" aria-label="Cerrar lectura" onClick={doc.reset}><X /></Button>
            ) : null}
          </div>
        </div>
        <ChainSteps run={run} compact />
        {run.phase === "failed" && run.failure ? <FailureNote failure={run.failure} onRetry={onRetry} /> : null}
        {run.phase === "proposal" ? <ProposalCard key={run.proposal.map((p) => p.id).join()} run={run} doc={doc} /> : null}
        <RunOutcome run={run} />
      </section>
    </Arrive>
  );
}

/** The two announced agents, quiet. */
export function ComingAgents() {
  return (
    <ul className="grid gap-2 @lg:grid-cols-2" aria-label="Próximamente">
      {COMING_AGENTS.map((a) => {
        const Icon = AGENT_ICONS[a.id];
        return (
          <li key={a.id} className="flex items-start gap-3 rounded-card border border-dashed border-border p-3 text-muted-foreground">
            <Icon className="mt-0.5 size-4 shrink-0" strokeWidth={1.5} aria-hidden="true" />
            <span className="min-w-0">
              <span className="flex items-center gap-2 text-[13px] font-medium">{a.name}<span className="text-[11px] font-normal">Próximamente</span></span>
              <span className="mt-0.5 block text-[12px] leading-snug">{a.role}</span>
            </span>
          </li>
        );
      })}
    </ul>
  );
}

