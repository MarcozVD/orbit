import { useSyncExternalStore } from "react";
import { type ChainRun, applyEvent, chainFrom, countWords, failureFor, idleRun, startRun } from "../views/agent-chain.ts";
import type { DemoScenario } from "../views/agent-demo.ts";
import { useAssistant } from "./AssistantHost.tsx";

/**
 * The document run as the views see it (T56), shared by the assistant panel and the Agents page.
 * The real chain is T55's (`useAssistantConversation().agent`: agentd stream, proposal, confirmation
 * through `prepareAgentActions`). A scripted demonstration exists **only in development builds**:
 * it is loaded with a dynamic `import()` behind `import.meta.env.DEV`, so a production bundle does
 * not contain it at all (integrator gate of #55), and it can never write (P2 of #55).
 */

interface Local {
  words: number;
  discarded: boolean;
  /** The chain could not even start (no profile yet). */
  blocked: boolean;
  demo: ChainRun;
}

let local: Local = { words: 0, discarded: false, blocked: false, demo: idleRun() };
let token = 0;
const listeners = new Set<() => void>();
const set = (patch: Partial<Local>) => {
  local = { ...local, ...patch };
  for (const listener of listeners) listener();
};
const useLocal = () =>
  useSyncExternalStore(
    (listener) => {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    () => local,
  );

const wait = (ms: number) => new Promise((resolve) => window.setTimeout(resolve, ms));

async function playDemo(text: string, scenario: DemoScenario, events: (scenario: DemoScenario, now: Date) => ReturnType<typeof import("../views/agent-demo.ts").simulatedEvents>): Promise<void> {
  const mine = ++token;
  set({ demo: startRun(text, true) });
  for (const [delay, event] of events(scenario, new Date())) {
    await wait(delay);
    if (mine !== token) return;
    set({ demo: applyEvent(local.demo, event) });
  }
}

export interface DocumentRun {
  run: ChainRun;
  /** Starts a run; false when the assistant is busy with another turn. */
  read: (text: string) => Promise<boolean>;
  /** Applies the chosen proposals (validated by T55); resolves with how many were created. */
  confirm: (choices: { index: number; title: string }[]) => Promise<number>;
  discard: () => void;
  reset: () => void;
  applying: boolean;
}

export function useDocumentRun(): DocumentRun {
  const { agent } = useAssistant();
  const state = useLocal();
  const demoActive = state.demo.phase !== "idle";

  const run: ChainRun = demoActive
    ? state.demo
    : state.blocked
      ? { ...startRun("", false), words: state.words, phase: "failed", failure: failureFor(503) }
      : agent
        ? chainFrom(
            { status: agent.status, steps: agent.steps, error: agent.error, result: agent.result, proposal: agent.proposal, outcomes: agent.actionOutcomes },
            state.words,
            state.discarded,
          )
        : idleRun();

  const read = async (text: string): Promise<boolean> => {
    const clean = text.trim();
    if (!clean) return false;
    // Vite replaces `import.meta.env.DEV` with `false` in production, which drops this branch and the chunk.
    if (import.meta.env.DEV) {
      const demo = await import("../views/agent-demo.ts");
      const scenario = demo.demoScenario(true);
      if (scenario) {
        void playDemo(clean, scenario, demo.simulatedEvents);
        return true;
      }
    }
    set({ words: countWords(clean), discarded: false, blocked: false, demo: idleRun() });
    if (!agent) {
      set({ blocked: true });
      return true;
    }
    return agent.runDocument(clean);
  };

  const confirm = async (choices: { index: number; title: string }[]): Promise<number> => {
    if (demoActive || !agent?.proposal) throw new Error("Esta propuesta es un ejemplo: no se crea nada.");
    const actions = agent.proposal.actions;
    const selection = choices.map(({ index, title }) => {
      const original = actions[index]?.argumentos ?? {};
      const edited = typeof original.title === "string" && original.title !== title;
      return edited ? { index, argumentos: { ...original, title } } : { index };
    });
    const outcomes = await agent.confirm(agent.proposal.request_id, selection);
    return outcomes.filter((o) => o.status === "applied").length;
  };

  const discard = () => {
    if (demoActive) {
      token += 1;
      set({ demo: { ...local.demo, phase: "discarded", proposal: [] } });
      return;
    }
    agent?.discard();
    set({ discarded: true });
  };

  const reset = () => {
    token += 1;
    if (!demoActive && agent && agent.status !== "running") agent.reset();
    set({ words: 0, discarded: false, blocked: false, demo: idleRun() });
  };

  return { run, read, confirm, discard, reset, applying: Boolean(agent?.applying) };
}
