import { useEffect, useState } from "react";
import type { Item } from "@orbit/shared";
import { Button } from "@orbit/ui";
import { AgentsView } from "../board/AgentsModule.tsx";
import { AgentChainView } from "./AgentChainView.tsx";

type Tab = "assistant" | "team";
const KEY = "orbit.agents.tab";

/**
 * The Agents page has two halves (T56): "Tu asistente" (Orbit's five agents and the pasted-document
 * run, D87) and "Equipo externo" (any orchestrator reporting through the file bridge, demo step 6).
 * A question from an agent always opens the external team so its answer box is in view.
 */
export function AgentsPage({ questionId, selectedId, openItem }: { questionId?: string; selectedId?: string | null; openItem: (item: Item) => void }) {
  const [tab, setTab] = useState<Tab>(() => (questionId ? "team" : window.sessionStorage.getItem(KEY) === "team" ? "team" : "assistant"));
  useEffect(() => {
    if (questionId) setTab("team");
  }, [questionId]);
  const choose = (next: Tab) => {
    setTab(next);
    window.sessionStorage.setItem(KEY, next);
  };
  return (
    <div className="flex h-full min-h-0 flex-col">
      <div className="flex shrink-0 px-6 pt-5">
        <div className="flex gap-1 rounded-card border border-border bg-surface-2 p-1 relief-inset" role="tablist" aria-label="Agentes">
          <Button size="sm" role="tab" aria-selected={tab === "assistant"} variant={tab === "assistant" ? "outline" : "ghost"} onClick={() => choose("assistant")} data-testid="agents-tab-assistant">Tu asistente</Button>
          <Button size="sm" role="tab" aria-selected={tab === "team"} variant={tab === "team" ? "outline" : "ghost"} onClick={() => choose("team")} data-testid="agents-tab-team">Equipo externo</Button>
        </div>
      </div>
      {tab === "assistant" ? (
        <div className="orbit-scroll min-h-0 flex-1 px-6 py-5">
          <AgentChainView />
        </div>
      ) : (
        <div className="min-h-0 flex-1">
          <AgentsView page questionId={questionId} selectedId={selectedId} openItem={openItem} />
        </div>
      )}
    </div>
  );
}
