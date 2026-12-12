import type { AgentEvent } from "./agent-chain.ts";

/**
 * Development-only demonstration of the agents' chain (T56): rehearses the chain and its honest
 * failures without the agents service. Production builds never play it (`demoScenario` is `null`
 * outside `import.meta.env.DEV`), and a demonstrated proposal can never be confirmed (P2 of #55).
 */

/** Which demonstration plays in development: the normal chain, or one of the honest failures. */
export type DemoScenario = "ok" | "keys" | "quota" | "offline";

const isDev = (): boolean => Boolean((import.meta as { env?: { DEV?: boolean } }).env?.DEV);

/** The development demonstration, if asked for. Production builds always return `null`. */
export function demoScenario(dev: boolean = isDev(), storage: Pick<Storage, "getItem"> | undefined = globalThis.localStorage): DemoScenario | null {
  if (!dev) return null;
  const value = storage?.getItem("orbit.agents.demo");
  return value === "ok" || value === "keys" || value === "quota" || value === "offline" ? value : null;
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

/** Development demonstration only: `[delay before the event in ms, event]`, in the agentd contract (T52). */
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
          { herramienta: "create_item", titulo: "Preparar la contestación", argumentos: { title: "Preparar la contestación de la demanda — Pérez vs. Gómez", space_id: "perfil-activo", kind: "task", due_date: day(now, 7) } },
          { herramienta: "create_item", titulo: "Reunir pruebas", argumentos: { title: "Reunir las pruebas documentales — Pérez vs. Gómez", space_id: "perfil-activo", kind: "task", due_date: day(now, 5) } },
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
