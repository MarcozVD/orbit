import type { ItemKind, ProfileKind, ProfileVocabulary } from "@orbit/shared";
import { reminderWindowProblem } from "../assistant/reminder-window.ts";
import { pluralize } from "../lib/vocabulary.ts";

/**
 * The five agents of Orbit's assistant (T52 agentd, D87) as the person sees them: who each one is, the
 * state of the chain while a document is read, what they handed to each other and what they propose.
 * Pure: the store in `components/agent-run.ts` feeds it events and the views draw it.
 */

export type AgentId = "conversador" | "lector" | "sintetizador" | "clasificador" | "planificador";

export interface AgentInfo {
  id: AgentId;
  name: string;
  /** What the agent does, in plain words (no jargon: H10). */
  role: string;
}

export const AGENTS: AgentInfo[] = [
  { id: "conversador", name: "Conversador", role: "Te escucha, entiende lo que pides y te responde." },
  { id: "lector", name: "Lector", role: "Lee el documento que pegas y saca fechas, partes y obligaciones." },
  { id: "sintetizador", name: "Sintetizador", role: "Resume lo importante en pocas líneas." },
  { id: "clasificador", name: "Clasificador", role: "Decide a qué espacio y a qué asunto pertenece." },
  { id: "planificador", name: "Planificador", role: "Propone las tareas, fechas y bloques para que tú confirmes." },
];

/** The agents a document goes through, in order (`POST /v1/run`). The Conversador answers chat. */
export const DOCUMENT_CHAIN: AgentId[] = ["lector", "sintetizador", "clasificador", "planificador"];

export const agentInfo = (id: string): AgentInfo | undefined => AGENTS.find((a) => a.id === id);

export function usesDevelopmentAgents(kind: ProfileKind): boolean {
  return kind === "developer";
}

export type AgentsTab = "assistant" | "team";

/**
 * Which half of the Agents page opens (T79). Development profiles have two tabs: «Tu asistente»
 * (Orbit's five agents) and «Equipo externo» (the file bridge). A question from an agent opens the
 * external team; otherwise the session's last choice, else the assistant. Other profiles: assistant.
 */
export function initialAgentsTab(kind: ProfileKind, questionId: string | undefined, stored: string | null): AgentsTab {
  if (!usesDevelopmentAgents(kind)) return "assistant";
  if (questionId) return "team";
  return stored === "team" ? "team" : "assistant";
}

export function agentRoles(vocabulary: ProfileVocabulary): Record<AgentId, string> {
  return {
    conversador: "Responde preguntas y te ayuda en tu espacio de trabajo.",
    lector: `Lee lo que compartes y encuentra fechas y datos sobre tus ${pluralize(vocabulary.project)}.`,
    sintetizador: "Resume lo importante en pocas líneas.",
    clasificador: "Organiza lo que encuentra por asunto y por espacio.",
    planificador: `Te propone ${pluralize(vocabulary.item)} y ${pluralize(vocabulary.event)} para que los revises.`,
  };
}

// The stream shapes of agentd (T52). The real events arrive already validated by T55's client
// (`lib/agent-client.ts`, zod); these structural types let the pure chain take them and the DEV demo.
export interface StepEvent {
  type: "step";
  step: number;
  agent: string;
  status: "running" | "done" | "error";
  summary: string;
  model?: string;
  provider?: string;
  tokens_in: number;
  tokens_out: number;
  ms: number;
  cached: boolean;
  error?: string;
}
export interface FinalEvent {
  type: "final";
  request_id: string;
  result: unknown;
  actions: unknown[];
  tokens_in: number;
  tokens_out: number;
  cost_usd: number;
  cached_steps: number;
  ms: number;
}
export interface ErrorEvent {
  type: "error";
  message: string;
  status: number;
}
export type AgentEvent = StepEvent | FinalEvent | ErrorEvent;

export type StepState = "waiting" | "working" | "done" | "error";

export interface ChainStep {
  agent: AgentId;
  state: StepState;
  summary: string | null;
  model: string | null;
  tokensIn: number;
  tokensOut: number;
  ms: number;
  cached: boolean;
}

export type FailureKind = "keys" | "quota" | "offline" | "invalid" | "unknown";

export interface Failure {
  kind: FailureKind;
  title: string;
  body: string;
  fix: string;
}

export interface ProposedItem {
  id: string;
  /** Position of the action in the planner's list (what the confirmation sends back). */
  index: number;
  kind: ItemKind;
  title: string;
  due_date: string | null;
  starts_at: string | null;
  ends_at: string | null;
  /** Known before confirming: why this one cannot be created as proposed (it starts unchecked). */
  problem?: string | null;
}

export type RunPhase = "idle" | "running" | "proposal" | "done" | "discarded" | "failed";

export interface ChainRun {
  phase: RunPhase;
  steps: ChainStep[];
  /** Words of the document that was read (the text itself is never kept here). */
  words: number;
  proposal: ProposedItem[];
  /** Actions the planner proposed that the app cannot turn into an item, or that failed validation. */
  skipped: number;
  totals: { tokens: number; ms: number } | null;
  failure: Failure | null;
  /** The events came from the built-in demonstration (development only), not from the agents service. */
  simulated: boolean;
  /** After confirming: how many were created, and why the rest were not. */
  created: number;
  outcomeError: string | null;
}

export const idleRun = (): ChainRun => ({
  phase: "idle",
  steps: [],
  words: 0,
  proposal: [],
  skipped: 0,
  totals: null,
  failure: null,
  simulated: false,
  created: 0,
  outcomeError: null,
});

export const countWords = (text: string): number => text.trim().split(/\s+/).filter(Boolean).length;

export function startRun(text: string, simulated: boolean): ChainRun {
  return {
    ...idleRun(),
    phase: "running",
    simulated,
    words: countWords(text),
    steps: DOCUMENT_CHAIN.map((agent) => ({ agent, state: "waiting", summary: null, model: null, tokensIn: 0, tokensOut: 0, ms: 0, cached: false })),
  };
}

const MAX_SUMMARY = 240;
const clip = (text: string, max: number) => (text.length > max ? `${text.slice(0, max - 1).trimEnd()}…` : text);

/** One event from the stream applied to the run. Unknown agents and late events are ignored. */
export function applyEvent(run: ChainRun, event: AgentEvent): ChainRun {
  if (run.phase !== "running") return run;
  if (event.type === "error") return { ...run, phase: "failed", failure: failureFor(event.status, event.message), steps: stopWorking(run.steps) };
  if (event.type === "final") {
    const { items, skipped } = proposalFrom(event.actions);
    return {
      ...run,
      phase: items.length ? "proposal" : "done",
      proposal: items,
      skipped,
      totals: { tokens: safeCount(event.tokens_in) + safeCount(event.tokens_out), ms: safeCount(event.ms) },
      steps: run.steps.map((s) => (s.state === "working" ? { ...s, state: "done" } : s)),
    };
  }
  const index = run.steps.findIndex((s) => s.agent === event.agent);
  if (index < 0) return run;
  const steps = run.steps.slice();
  const state: StepState = event.status === "running" ? "working" : event.status === "done" ? "done" : "error";
  steps[index] = {
    ...steps[index],
    state,
    summary: event.status === "running" ? steps[index].summary : clip(String(event.summary ?? "").trim(), MAX_SUMMARY) || null,
    model: event.model ? clip(event.model, 60) : steps[index].model,
    tokensIn: safeCount(event.tokens_in),
    tokensOut: safeCount(event.tokens_out),
    ms: safeCount(event.ms),
    cached: Boolean(event.cached),
  };
  if (state === "error") return { ...run, steps, phase: "failed", failure: failureFor(0, event.error ?? event.summary, true) };
  return { ...run, steps };
}

const safeCount = (n: unknown): number => (typeof n === "number" && Number.isFinite(n) && n > 0 ? Math.round(n) : 0);
const stopWorking = (steps: ChainStep[]) => steps.map((s) => (s.state === "working" ? { ...s, state: "error" as const } : s));

/** What the person reads when the chain cannot run: what happened and how to fix it, without jargon. */
export function failureFor(status: number, message?: string, inStep = false): Failure {
  const text = (message ?? "").toLowerCase();
  if (status === 503 || /clave|api[_ ]?key|missing|falta/.test(text))
    return {
      kind: "keys",
      title: "Los agentes aún no están conectados",
      body: "Orbit no encontró la conexión con el servicio de agentes en este equipo.",
      fix: "Abre Orbit de escritorio, guarda tu clave en Configuración → Asistente y reinicia Orbit. Mientras tanto puedes crear las tareas a mano.",
    };
  if (status === 429 || /cuota|quota|l[ií]mite/.test(text))
    return {
      kind: "quota",
      title: "Se acabó el uso de hoy",
      body: "Los agentes ya usaron toda la cuota disponible por hoy. No siguen trabajando a escondidas.",
      fix: "Vuelve a intentarlo mañana o cambia a un plan con más uso en Cuenta. Tus tareas y formularios siguen funcionando.",
    };
  if (status === 0 && !inStep)
    return {
      kind: "offline",
      title: "El servicio de agentes está apagado",
      body: "Orbit no pudo comunicarse con los agentes.",
      fix: "Revisa tu conexión a internet y vuelve a intentarlo. Si sigue igual, reinicia Orbit.",
    };
  if (status >= 400 && status < 500)
    return {
      kind: "invalid",
      title: "No pudimos leer este documento",
      body: "Puede ser demasiado largo o venir en un formato que los agentes no entienden.",
      fix: "Pega solo la parte importante (hasta unas 6 000 letras) y vuelve a intentarlo.",
    };
  return {
    kind: "unknown",
    title: "Los agentes no pudieron terminar",
    body: "Algo falló mientras leían el documento. No se creó nada.",
    fix: "Vuelve a intentarlo en un momento.",
  };
}

/**
 * The failure behind a message of T55's client (it keeps the status inside the text): quota, a
 * missing key or a service that does not answer (shown as "not connected", like a 503), or unknown.
 */
export function failureFromMessage(message: string | null | undefined): Failure {
  const text = (message ?? "").toLowerCase();
  if (/cuota|quota/.test(text)) return failureFor(429);
  if (!text || /clave|no responde|abre orbit|no est[aá] disponible|unavailable/.test(text)) return failureFor(503);
  return failureFor(500, message ?? undefined, true);
}

/** What the chain needs from T55's agent state (`useAssistantConversation().agent`). */
export interface AgentSnapshot {
  status: "idle" | "running" | "done" | "error" | "cancelled";
  steps: StepEvent[] | ReadonlyArray<Omit<StepEvent, "type"> & { type: "step" }>;
  error: string | null;
  result: { request_id: string; tokens_in: number; tokens_out: number; ms: number } | null;
  proposal: { request_id: string; actions: unknown[] } | null;
  outcomes: ReadonlyArray<{ index: number; status: "applied" | "failed" | "skipped"; error?: string }>;
}

/** The chain view of a real run. `words` and `discarded` are what the views remember themselves. */
export function chainFrom(agent: AgentSnapshot, words: number, discarded: boolean): ChainRun {
  if ((agent.status === "idle" || agent.status === "cancelled") && agent.steps.length === 0 && agent.outcomes.length === 0) return idleRun();
  let run: ChainRun = { ...startRun("", false), words };
  for (const step of agent.steps) run = applyEvent(run, step as StepEvent);
  if (run.phase === "failed") return run;
  if (agent.status === "error") return { ...run, phase: "failed", failure: failureFromMessage(agent.error), steps: stopWorking(run.steps) };
  if (agent.status === "running") return run;
  const done = run.steps.map((s) => (s.state === "working" ? { ...s, state: "done" as const } : s));
  const totals = agent.result ? { tokens: safeCount(agent.result.tokens_in) + safeCount(agent.result.tokens_out), ms: safeCount(agent.result.ms) } : null;
  const applied = new Set(agent.outcomes.filter((o) => o.status === "applied").map((o) => o.index));
  const all = agent.proposal ? proposalFrom(agent.proposal.actions) : null;
  const note = outcomeNote(all?.items ?? [], agent.outcomes, applied.size);
  if (agent.proposal && all) {
    // After a partial write only what is left stays proposed: retrying never duplicates.
    const remaining = all.items.filter((i) => !applied.has(i.index));
    if (remaining.length) return { ...run, steps: done, totals, phase: "proposal", proposal: remaining, skipped: all.skipped, created: applied.size, outcomeError: note };
  }
  if (agent.outcomes.length) return { ...run, steps: done, totals, phase: "done", created: applied.size, outcomeError: note };
  if (discarded) return { ...run, steps: done, totals, phase: "discarded" };
  if (agent.status === "cancelled") return idleRun();
  return { ...run, steps: done, totals, phase: "done" };
}

const lowerFirst = (text: string) => (text ? text[0].toLowerCase() + text.slice(1) : text);

/** "Creé 3 de 4: «X» no se creó porque …" — which one failed and why, or `null` when none failed. */
export function outcomeNote(items: ProposedItem[], outcomes: AgentSnapshot["outcomes"], created: number): string | null {
  const failed = outcomes.filter((o) => o.status !== "applied");
  if (failed.length === 0) return null;
  const why = failed
    .map((o) => {
      const title = items.find((i) => i.index === o.index)?.title ?? "una propuesta";
      const reason = o.status === "skipped" ? "se detuvo antes de llegar a ella" : lowerFirst((o.error ?? "falló").replace(/\.$/, ""));
      return `«${title}» no se creó porque ${reason}`;
    })
    .join("; ");
  return `Creé ${created} de ${created + failed.length}: ${why}.`;
}


const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/;
const ISO_TIME = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(:\d{2}(\.\d+)?)?(Z|[+-]\d{2}:?\d{2})?$/;
const KINDS: ItemKind[] = ["task", "event", "deadline", "note", "milestone", "reminder", "time_block"];
const MAX_ITEMS = 12;
const MAX_TITLE = 160;

const record = (v: unknown): Record<string, unknown> | null => (v && typeof v === "object" && !Array.isArray(v) ? (v as Record<string, unknown>) : null);
const text = (v: unknown, max: number): string | null => (typeof v === "string" && v.trim() ? clip(v.trim(), max) : null);
const date = (v: unknown): string | null => (typeof v === "string" && ISO_DATE.test(v) && !Number.isNaN(Date.parse(v)) ? v : null);
const instant = (v: unknown): string | null => (typeof v === "string" && ISO_TIME.test(v) && !Number.isNaN(Date.parse(v)) ? v : null);

/**
 * The planner's actions (`{herramienta, argumentos, titulo}`, the agentd format) turned into items the
 * person can confirm. Everything is validated here before it can become a write (L4.2): unknown tools,
 * missing titles and malformed dates are dropped and counted, never guessed.
 */
export function proposalFrom(actions: unknown[], now: Date = new Date()): { items: ProposedItem[]; skipped: number } {
  const items: ProposedItem[] = [];
  let skipped = 0;
  for (const [index, raw] of (Array.isArray(actions) ? actions : []).entries()) {
    const action = record(raw);
    const args = record(action?.argumentos);
    const tool = action?.herramienta;
    const title = text(args?.title, MAX_TITLE) ?? text(action?.titulo, MAX_TITLE);
    let item: Omit<ProposedItem, "id" | "index"> | null = null;
    if (title && args && tool === "create_item") {
      const kind = KINDS.includes(args.kind as ItemKind) ? (args.kind as ItemKind) : "task";
      const due = args.due_date == null ? null : date(args.due_date);
      if (args.due_date == null || due) item = { kind, title, due_date: due, starts_at: null, ends_at: null };
    } else if (title && args && tool === "schedule_block") {
      const starts = instant(args.starts_at);
      const ends = instant(args.ends_at);
      if (starts && ends && Date.parse(ends) > Date.parse(starts)) item = { kind: "time_block", title, due_date: null, starts_at: starts, ends_at: ends };
    } else if (title && args && tool === "schedule_reminder") {
      const at = instant(args.at);
      if (at) item = { kind: "reminder", title, due_date: null, starts_at: at, ends_at: null, problem: reminderWindowProblem(new Date(at), now) };
    }
    if (item && items.length < MAX_ITEMS) items.push({ ...item, id: `p${index}`, index });
    else skipped += 1;
  }
  return { items, skipped };
}

/** What each agent received: the previous agent's short summary, never the document (T56). */
export function handoffTo(run: ChainRun, index: number): string {
  if (index === 0) return `El documento que pegaste (${run.words} ${run.words === 1 ? "palabra" : "palabras"}). Aquí no se muestra.`;
  return run.steps[index - 1]?.summary ?? "Todavía nada: espera al agente anterior.";
}


export const STATE_LABEL: Record<StepState, string> = {
  waiting: "En espera",
  working: "Trabajando",
  done: "Listo",
  error: "Con error",
};

/**
 * A fictitious notice to try the chain with (the seed's López vs. Rivas case; no real data). It is a
 * sample *input*: it goes through the real agents like any pasted text, nothing is pre-answered.
 */
export const SAMPLE_DOCUMENT = `JUZGADO SEGUNDO CIVIL DEL CIRCUITO (ejemplo ficticio)
Proceso: López vs. Rivas · Radicado 2026-00456
Auto del 10 de diciembre de 2026

Se admite la demanda presentada por Carlos López contra Marta Rivas. Se ordena notificar a la demandada y correrle traslado por el término de diez (10) días hábiles para contestar.
Se fija audiencia inicial para el 14 de enero de 2027 a las 9:00 a. m.
Las partes deberán aportar las pruebas documentales que pretendan hacer valer antes de la audiencia.`;
