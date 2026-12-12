import type { Profile } from "@orbit/shared";
import { Button } from "@orbit/ui";
import { ArrowUpRight, MessageCircle } from "lucide-react";
import { ChainSteps } from "../components/AgentChain.tsx";
import { ASSISTANT_OPEN_EVENT, useAssistant } from "../components/AssistantHost.tsx";
import { useDocumentRun } from "../components/agent-run.ts";
import { agentRoles, startRun } from "./agent-chain.ts";

export function AgentChainView({ profile }: { profile: Profile }) {
  const assistant = useAssistant();
  const { run } = useDocumentRun();
  const roles = agentRoles(profile.vocabulary);
  const chat = assistant.turns.filter((turn) => !turn.document && turn.outcome === "answered").at(-1);
  const lastRead = assistant.turns.filter((turn) => turn.document && turn.outcome === "answered").at(-1);
  const shown = run.phase === "idle" ? startRun("", false) : run;
  const openAssistant = () => window.dispatchEvent(new Event(ASSISTANT_OPEN_EVENT));

  return (
    <div className="mx-auto max-w-[760px] space-y-5" data-testid="agent-chain-view">
      <header className="flex flex-wrap items-end justify-between gap-3 border-b border-border pb-4">
        <div>
          <h1 className="text-[24px] font-semibold tracking-tight">Tu asistente</h1>
          <p className="mt-1 text-[13px] text-muted-foreground">Lee, organiza y propone. Tú decides qué agregar.</p>
        </div>
        <Button size="sm" variant="outline" onClick={openAssistant}>
          {run.phase === "proposal" ? "Revisar propuesta" : "Abrir asistente"}<ArrowUpRight aria-hidden="true" />
        </Button>
      </header>

      <section className="space-y-2" aria-label="Actividad del asistente">
        <div className="flex gap-3 rounded-control border border-border bg-surface-2 p-3" data-testid="chain-step-conversador">
          <MessageCircle className="mt-0.5 size-4 shrink-0 text-muted-foreground" aria-hidden="true" />
          <div className="min-w-0">
            <h2 className="text-[13px] font-medium">Conversador</h2>
            <p className="mt-0.5 text-[13px] leading-snug text-muted-foreground">{roles.conversador}</p>
            {chat ? <p className="mt-1 line-clamp-2 text-[13px] leading-snug">{chat.answer}</p> : null}
          </div>
        </div>
        <ChainSteps run={shown} roles={roles} />
        {run.phase === "idle" && lastRead ? (
          <div className="rounded-control border border-border bg-surface-2 p-3">
            <h2 className="text-[13px] font-medium">Última lectura</h2>
            <p className="mt-1 line-clamp-4 text-[13px] leading-snug text-muted-foreground">{lastRead.answer}</p>
          </div>
        ) : null}
      </section>
    </div>
  );
}
