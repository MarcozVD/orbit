import { useSyncExternalStore } from "react";
import { type AgentEvent, type ChainRun, applyEvent, idleRun, startRun } from "../views/agent-chain.ts";

/**
 * The one document run of the app, shared by the assistant panel and the Agents page so both show the
 * same chain live. A tiny external store: `runDocument` feeds events, the views subscribe.
 *
 * HUECO: the events are simulated (`simulatedEvents`) because the client of the agents service and its
 * hook `useAgentRun` belong to T55 (Codex, `lib/`). When it lands, `runDocument` takes its stream
 * instead of the script; the views stay as they are. Every simulated run is labelled "Simulado" on
 * screen and sends nothing anywhere.
 */

let state: ChainRun = idleRun();
let token = 0;
const listeners = new Set<() => void>();

const emit = (next: ChainRun) => {
  state = next;
  for (const listener of listeners) listener();
};

export function useAgentChain(): ChainRun {
  return useSyncExternalStore(
    (listener) => {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    () => state,
  );
}

export const currentRun = (): ChainRun => state;

/** Back to idle (closing the card) and cancels a run in progress. */
export function resetRun(): void {
  token += 1;
  emit(idleRun());
}

/** The person confirmed or discarded the proposal. */
export function settleRun(outcome: "done" | "discarded", created = 0): void {
  if (state.phase !== "proposal") return;
  token += 1;
  emit({ ...state, phase: outcome, proposal: outcome === "done" ? state.proposal.slice(0, created) : [] });
}

/** Which demonstration plays: the normal chain, or one of the honest failures (to rehearse them). */
export type DemoScenario = "ok" | "keys" | "quota" | "offline";

const readScenario = (): DemoScenario => {
  const value = typeof window === "undefined" ? null : window.localStorage.getItem("orbit.agents.demo");
  return value === "keys" || value === "quota" || value === "offline" ? value : "ok";
};

const wait = (ms: number) => new Promise((resolve) => window.setTimeout(resolve, ms));

/** Reads a pasted document with the chain. Resolves when the chain stops (proposal, nothing, or failure). */
export async function runDocument(text: string, options: { pace?: number; scenario?: DemoScenario; now?: Date } = {}): Promise<void> {
  const mine = ++token;
  emit(startRun(text, true));
  const pace = options.pace ?? 1;
  for (const [delay, event] of simulatedEvents(options.scenario ?? readScenario(), options.now ?? new Date())) {
    await wait(delay * pace);
    if (mine !== token) return;
    emit(applyEvent(state, event));
  }
}

const day = (now: Date, plus: number) => {
  const d = new Date(now.getFullYear(), now.getMonth(), now.getDate() + plus);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
};

const step = (n: number, agent: string, status: "running" | "done", summary = "", tokensIn = 0, tokensOut = 0, ms = 0): AgentEvent => ({
  type: "step",
  step: n,
  agent,
  status,
  summary,
  model: status === "done" ? "deepseek-v4.1-flash" : undefined,
  provider: status === "done" ? "simulado" : undefined,
  tokens_in: tokensIn,
  tokens_out: tokensOut,
  ms,
  cached: false,
});

/** The scripted stream: `[delay before the event in ms, event]`, in the agentd contract (T52). */
export function simulatedEvents(scenario: DemoScenario, now: Date): Array<[number, AgentEvent]> {
  if (scenario === "keys") return [[500, { type: "error", status: 503, message: "faltan claves del servicio" }]];
  if (scenario === "offline") return [[700, { type: "error", status: 0, message: "sin conexión" }]];
  const head: Array<[number, AgentEvent]> = [
    [350, step(1, "lector", "running")],
    [1500, step(1, "lector", "done", "Es un auto de un juzgado: 1 proceso, 2 fechas, 3 obligaciones para las partes.", 407, 417, 1480)],
    [250, step(2, "sintetizador", "running")],
  ];
  if (scenario === "quota") return [...head, [900, { type: "error", status: 429, message: "cuota diaria agotada" }]];
  return [
    ...head,
    [1200, step(2, "sintetizador", "done", "Admiten la demanda de Pérez contra Gómez; 10 días hábiles para contestar; audiencia inicial el 21 de enero a las 9:00.", 612, 188, 1190)],
    [250, step(3, "clasificador", "running")],
    [900, step(3, "clasificador", "done", "Va a Procesos, en el asunto Pérez vs. Gómez.", 520, 64, 880)],
    [250, step(4, "planificador", "running")],
    [1400, step(4, "planificador", "done", "Propongo 3 cosas: preparar la contestación, reunir las pruebas y reservar la audiencia.", 1407, 798, 1390)],
    [
      300,
      {
        type: "final",
        request_id: "simulado",
        result: { respuesta: "Te propongo 3 tareas a partir del auto." },
        actions: [
          { herramienta: "create_item", titulo: "Preparar la contestación", argumentos: { title: "Preparar la contestación de la demanda — Pérez vs. Gómez", space_id: "", kind: "task", due_date: day(now, 7) } },
          { herramienta: "create_item", titulo: "Reunir pruebas", argumentos: { title: "Reunir las pruebas documentales — Pérez vs. Gómez", space_id: "", kind: "task", due_date: day(now, 5) } },
          { herramienta: "schedule_block", titulo: "Audiencia inicial", argumentos: { title: "Audiencia inicial — Pérez vs. Gómez", starts_at: "2027-01-21T09:00:00-05:00", ends_at: "2027-01-21T11:00:00-05:00" } },
        ],
        tokens_in: 2946,
        tokens_out: 1467,
        cost_usd: 0,
        cached_steps: 0,
        ms: 4940,
      },
    ],
  ];
}
