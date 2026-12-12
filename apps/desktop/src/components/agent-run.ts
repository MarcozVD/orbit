import { chainFrom, idleRun, type ChainRun } from "../views/agent-chain.ts";
import { useAssistant } from "./AssistantHost.tsx";

export interface DocumentRun {
  run: ChainRun;
  requestId?: string;
  confirm: (choices: { index: number; title: string }[]) => Promise<number>;
  discard: () => void;
  reset: () => void;
  retry: () => Promise<boolean>;
  applying: boolean;
}

/** Both surfaces read the same profile-scoped run owned by the assistant. */
export function useDocumentRun(): DocumentRun {
  const { agent } = useAssistant();
  const document = agent?.documentRun;
  const run = agent && document
    ? chainFrom(
        { status: agent.status, steps: agent.steps, error: agent.error, result: agent.result, proposal: agent.proposal, outcomes: agent.actionOutcomes },
        document.words,
        document.discarded,
      )
    : idleRun();

  const confirm: DocumentRun["confirm"] = async (choices) => {
    if (!agent?.proposal) throw new Error("La propuesta ya no está disponible.");
    const { actions, request_id } = agent.proposal;
    const selection = choices.map(({ index, title }) => {
      const original = actions[index]?.argumentos;
      return typeof original?.title === "string" && original.title !== title
        ? { index, argumentos: { ...original, title } }
        : { index };
    });
    const outcomes = await agent.confirm(request_id, selection);
    return outcomes.filter((outcome) => outcome.status === "applied").length;
  };

  return {
    run, requestId: agent?.proposal?.request_id, confirm,
    discard: () => agent?.discardDocument(), reset: () => agent?.resetDocument(),
    retry: () => agent?.retryDocument() ?? Promise.resolve(false), applying: Boolean(agent?.applying),
  };
}
