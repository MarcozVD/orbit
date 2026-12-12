import type { Item, Profile } from "@orbit/shared";
import { AgentsView } from "../board/AgentsModule.tsx";
import { AgentChainView } from "./AgentChainView.tsx";
import { usesDevelopmentAgents } from "./agent-chain.ts";

export function AgentsPage({ profile, questionId, selectedId, openItem }: {
  profile: Profile;
  questionId?: string;
  selectedId?: string | null;
  openItem: (item: Item) => void;
}) {
  if (usesDevelopmentAgents(profile.kind)) {
    return <AgentsView page questionId={questionId} selectedId={selectedId} openItem={openItem} />;
  }
  return (
    <div className="orbit-scroll h-full px-6 py-5">
      <AgentChainView profile={profile} />
    </div>
  );
}
