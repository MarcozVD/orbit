import { useEffect, useState } from "react";
import type { Item, Profile } from "@orbit/shared";
import { Button } from "@orbit/ui";
import { AgentsView } from "../board/AgentsModule.tsx";
import { AgentChainView } from "./AgentChainView.tsx";
import { initialAgentsTab, usesDevelopmentAgents, type AgentsTab } from "./agent-chain.ts";

const KEY = "orbit.agents.tab";

/**
 * The Agents page. Development profiles (Ingeniería de sistemas) get two tabs again (T56, T79):
 * «Tu asistente» (Orbit's five agents) and «Equipo externo» (the orchestrator reporting through the
 * file bridge). A question from an agent opens the external team so its answer box is in view; the
 * choice is remembered for the session. Every other profile sees only its assistant.
 */
export function AgentsPage({ profile, questionId, selectedId, openItem }: {
  profile: Profile;
  questionId?: string;
  selectedId?: string | null;
  openItem: (item: Item) => void;
}) {
  const twoTabs = usesDevelopmentAgents(profile.kind);
  const [tab, setTab] = useState<AgentsTab>(() => initialAgentsTab(profile.kind, questionId, window.sessionStorage.getItem(KEY)));
  useEffect(() => {
    if (questionId && twoTabs) setTab("team");
  }, [questionId, twoTabs]);
  const choose = (next: AgentsTab) => {
    setTab(next);
    window.sessionStorage.setItem(KEY, next);
  };

  if (!twoTabs) {
    return (
      <div className="orbit-scroll h-full px-6 py-5">
        <AgentChainView profile={profile} />
      </div>
    );
  }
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
          <AgentChainView profile={profile} />
        </div>
      ) : (
        <div className="min-h-0 flex-1">
          <AgentsView page questionId={questionId} selectedId={selectedId} openItem={openItem} />
        </div>
      )}
    </div>
  );
}
