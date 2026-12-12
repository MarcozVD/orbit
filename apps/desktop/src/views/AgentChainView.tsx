import { useState } from "react";
import { Button, Textarea, cn } from "@orbit/ui";
import { ArrowDown, FileText, Sparkles } from "lucide-react";
import { AGENT_ICONS, ChainSteps, ComingAgents, FailureNote, ProposalCard, SimulatedBadge } from "../components/AgentChain.tsx";
import { resetRun, runDocument, useAgentChain } from "../components/agent-run.ts";
import { SAMPLE_DOCUMENT, agentInfo, countWords, formatMs, formatTokens, startRun } from "./agent-chain.ts";

/**
 * "Tu asistente": the five agents and a live document run (T56, D87). Built for someone who is not
 * technical: who does what, what each one handed to the next, and nothing is written until you confirm.
 */
export function AgentChainView() {
  const run = useAgentChain();
  const [text, setText] = useState("");
  const shown = run.phase === "idle" ? startRun("", false) : run;
  const busy = run.phase === "running";
  const conversador = agentInfo("conversador");
  const Talk = AGENT_ICONS.conversador;

  const read = (doc: string) => {
    if (!doc.trim() || busy) return;
    void runDocument(doc);
  };

  return (
    <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_minmax(320px,420px)]" data-testid="agent-chain-view">
      <section className="min-w-0 space-y-3" aria-label="Cómo trabajan tus agentes">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <div>
            <h2 className="text-[16px] font-semibold">Tu asistente trabaja con 5 agentes</h2>
            <p className="mt-1 text-[13px] text-muted-foreground">Cada uno hace una parte y le pasa un resumen al siguiente. Tú confirmas antes de que se cree algo.</p>
          </div>
          {run.simulated ? <SimulatedBadge /> : null}
        </div>

        <div className="flex items-start gap-3 rounded-card border border-border bg-surface-2 p-3 relief" data-testid="chain-step-conversador">
          <span className="flex size-8 shrink-0 items-center justify-center rounded-control border border-border bg-surface" aria-hidden="true">
            <Talk className="size-4" strokeWidth={1.5} />
          </span>
          <span className="min-w-0">
            <span className="flex items-center gap-2 text-[13px] font-medium">{conversador?.name}<span className="text-[11px] font-normal text-muted-foreground">En el chat</span></span>
            <span className="mt-1 block text-[12px] leading-snug text-muted-foreground">{conversador?.role} Cuando pegas un documento, se lo pasa a los demás.</span>
          </span>
        </div>
        <div className="flex justify-start pl-[22px] text-muted-foreground" aria-hidden="true"><ArrowDown className="size-3.5" /></div>
        <ChainSteps run={shown} />

        {run.totals ? (
          <p className="text-[12px] tabular-nums text-muted-foreground">
            En total: {formatTokens(run.totals.tokens)} tokens · {formatMs(run.totals.ms)}
          </p>
        ) : null}

        <div className="pt-2">
          <h3 className="mb-2 text-[12px] font-medium text-muted-foreground">Próximamente</h3>
          <ComingAgents />
        </div>
      </section>

      <section className="min-w-0 space-y-3" aria-label="Pruébalo con un documento">
        <div className="rounded-card border border-border bg-surface-2 p-4 relief">
          <h2 className="flex items-center gap-2 text-[14px] font-semibold"><FileText className="size-4" strokeWidth={1.5} aria-hidden="true" />Pega un documento</h2>
          <p className="mt-1 text-[12px] leading-relaxed text-muted-foreground">Una notificación, un correo o un auto. Los agentes lo leen y te proponen qué crear.</p>
          <Textarea
            value={text}
            onChange={(e) => setText(e.target.value)}
            rows={7}
            placeholder="Pega aquí el texto…"
            aria-label="Texto del documento"
            className="mt-3 resize-none text-[13px]"
            disabled={busy}
          />
          <div className="mt-2.5 flex flex-wrap items-center gap-1.5">
            <Button size="sm" onClick={() => read(text)} disabled={busy || !text.trim()} data-testid="chain-read">
              <Sparkles /> {busy ? "Leyendo…" : "Leer con los agentes"}
            </Button>
            <Button size="sm" variant="outline" onClick={() => setText(SAMPLE_DOCUMENT)} disabled={busy}>Usar un ejemplo</Button>
            <span className={cn("ml-auto text-[11px] tabular-nums text-muted-foreground", !text.trim() && "invisible")}>{countWords(text)} palabras</span>
          </div>
        </div>
        {run.phase === "failed" && run.failure ? <FailureNote failure={run.failure} onRetry={text.trim() ? () => read(text) : undefined} /> : null}
        {run.phase === "proposal" ? <ProposalCard key={run.proposal.map((p) => p.id).join()} run={run} /> : null}
        {run.phase === "done" || run.phase === "discarded" ? (
          <div className="flex items-center justify-between gap-2 rounded-card border border-border p-3 text-[13px] text-muted-foreground">
            <span>{run.phase === "discarded" ? "Descartado. No se creó nada." : run.proposal.length ? `Listo: se ${run.proposal.length === 1 ? "creó 1 elemento" : `crearon ${run.proposal.length} elementos`}.` : "No había nada que crear."}</span>
            <Button size="xs" variant="ghost" onClick={resetRun}>Empezar de nuevo</Button>
          </div>
        ) : null}
      </section>
    </div>
  );
}
