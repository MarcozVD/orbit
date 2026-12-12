import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import { type OrbState } from "@orbit/ui";
import { createClient, ASSISTANT_CONFIG_EVENT, type AssistantStatus } from "../api/client.ts";
import { resolveApiConfig } from "../api/config.ts";
import { OrbitApiClient, OrbitChatProvider } from "../assistant/index.ts";
import type { VoiceMode } from "../assistant/index.ts";
import { useOrbit } from "../data/OrbitProvider.tsx";
import type { ConversationTurn, TurnSource } from "../lib/conversation.ts";
import { useAssistantConversation } from "../lib/use-assistant-conversation.ts";

export interface LiveTurn {
  id: string;
  prompt: string;
  source: TurnSource;
  /** The turn reads a pasted document with the agents' chain (T55/T56). */
  document?: boolean;
}

/** The agents' chain of T55 (`useAgentRun` through the conversation), as the views need it (T56). */
export type AssistantAgent = ReturnType<typeof useAssistantConversation>["agent"];

interface AssistantView {
  thinking: boolean;
  unavailable?: string;
  /** Sends a typed turn. Kept for callers that only need to ask (Flujos). */
  onSubmit?: (text: string) => void;
  /** Sends a turn; resolves false when the assistant cannot take it now (busy, speaking, listening). */
  submit?: ReturnType<typeof useAssistantConversation>["submit"];
  submitAttachment?: ReturnType<typeof useAssistantConversation>["submitAttachment"];
  routing: ReturnType<typeof useAssistantConversation>["routing"];
  resolveIntent?: ReturnType<typeof useAssistantConversation>["resolveIntent"];
  dismissRouting: () => void;
  /** Finished turns of the conversation, per profile and persisted on this device (T49/T50 Q22). */
  turns: ConversationTurn[];
  /** The turn in progress, if any. Its steps and answer are the fields below. */
  active: LiveTurn | null;
  steps: { id: string; label: string; status: "running" | "ok" | "error" }[];
  answer: string;
  error: string | null;
  /** Why the run is waiting for the provider, in plain Spanish (T41). */
  waiting: string | null;
  /** Non-blocking warning: the connected model cannot use tools (T43). */
  notice?: string;
  /** Which Thinking Orb animation matches the current state (T41). */
  orbState: OrbState;
  /** The assistant is reading its reply aloud (talk mode, T50 Q25). */
  speaking: boolean;
  speechError: string | null;
  persistenceError: boolean;
  /** Stops everything: microphone, voice playback and the run in progress. */
  cancel: () => void;
  clearHistory: () => boolean;
  /** The real agents' chain: document runs, proposal and its confirmation. `null` without a profile. */
  agent: AssistantAgent | null;
  /** Voice is two buttons: dictate into the composer, or talk to the assistant (T41). */
  voice: {
    state: "idle" | "recording" | "transcribing";
    level: number;
    error: string | null;
    partial: string;
    /** Only dictation transcripts reach the composers; talk turns are sent by the host. */
    transcript: { text: string; nonce: number; mode: VoiceMode } | null;
    mode: VoiceMode | null;
    start: (mode: VoiceMode) => void;
    stop: () => void;
    cancel: () => void;
  };
}

const noop = () => undefined;
const IDLE: AssistantView = {
  thinking: false,
  turns: [],
  active: null,
  routing: null,
  dismissRouting: noop,
  steps: [],
  answer: "",
  error: null,
  waiting: null,
  orbState: "breathing",
  speaking: false,
  speechError: null,
  persistenceError: false,
  cancel: noop,
  clearHistory: () => false,
  agent: null,
  voice: {
    state: "idle",
    level: 0,
    error: null,
    partial: "",
    transcript: null,
    mode: null,
    start: noop,
    stop: noop,
    cancel: noop,
  },
};
const Ctx = createContext<AssistantView>(IDLE);

/** Maps what the assistant is doing to the orb animation the person sees (T41). */
function orbStateFor(
  status: "idle" | "running" | "done" | "error",
  steps: { status: "running" | "ok" | "error" }[],
  waiting: string | null,
  voice: { mode: VoiceMode | null; state: "idle" | "recording" | "transcribing" },
  speaking: boolean,
): OrbState {
  if (speaking) return "composing";
  if (voice.mode === "talk" && voice.state === "recording") return "listening";
  if (voice.state === "transcribing") return "searching";
  if (waiting) return "searching";
  if (status === "running") {
    return steps.some((step) => step.status === "running") ? "solving" : "working";
  }
  return "breathing";
}

function Connected({ api, provider, children }: { api: OrbitApiClient; provider: OrbitChatProvider; children: ReactNode }) {
  const { reload, profile, spaces, projects } = useOrbit();
  const profileSpaces = spaces.filter((space) => space.profile_id === profile?.id);
  const profileSpaceIds = new Set(profileSpaces.map((space) => space.id));
  const [status, setStatus] = useState<AssistantStatus | null>(null);
  const connected = status === null ? null : status.connected;
  const voiceEnabled = connected !== false && status?.transcribes !== false;
  // One owner for the run, the per-profile history, dictation, talk turns and playback (T49).
  const convo = useAssistantConversation({
    provider,
    api,
    transcriber: api,
    voiceEnabled,
    profileId: profile?.id,
    profileKind: profile?.kind,
    ruleIds: profile?.rule_ids,
    spaces: profileSpaces.map((space) => ({ id: space.id, name: space.name })),
    projects: projects.filter((project) => profileSpaceIds.has(project.space_id)).map((project) => ({ id: project.id, name: project.name })),
    // The queue paces itself with the limits of the provider the person connected (T43);
    // before the status arrives it uses the measured Groq defaults.
    ...(status && status.connected
      ? {
          limits: {
            requestsPerMinute: status.requests_per_minute,
            tokensPerMinute: status.tokens_per_minute,
            // Groq's free plan also caps 200 000 tokens per day (T47); other providers, unknown.
            ...(status.kind === "groq" ? { tokensPerDay: 200_000 } : {}),
          },
        }
      : {}),
  });
  const { voice } = convo;

  // Is there a model, and can it use tools? Asked on mount, after a failed run (the key may have
  // been set meanwhile) and when Configuración saves a new provider (T43).
  useEffect(() => {
    let alive = true;
    const load = () =>
      void resolveApiConfig()
        .then((cfg) => createClient(cfg).assistantStatus())
        .then((s) => alive && setStatus(s))
        .catch(() => alive && setStatus(null));
    load();
    window.addEventListener(ASSISTANT_CONFIG_EVENT, load);
    return () => {
      alive = false;
      window.removeEventListener(ASSISTANT_CONFIG_EVENT, load);
    };
  }, [convo.error]);

  // The assistant may have created or changed things: refresh the views when a run ends, even
  // when the model fails after successful actions (T36: the blocks must show up).
  const okSteps = convo.steps.filter((step) => step.status === "ok").length;
  useEffect(() => {
    if (convo.status === "done" || (convo.status === "error" && okSteps > 0)) void reload();
  }, [convo.status, okSteps, reload]);

  const view = useMemo<AssistantView>(
    () => ({
      thinking: convo.status === "running",
      unavailable: connected === false ? "Asistente sin conectar · configúralo en Configuración" : undefined,
      onSubmit: (text) => void convo.submit(text),
      submit: convo.submit,
      submitAttachment: convo.submitAttachment,
      routing: convo.routing,
      resolveIntent: convo.resolveIntent,
      dismissRouting: convo.dismissRouting,
      turns: convo.turns.filter((turn) => turn.profileId === profile?.id),
      active: !convo.routing && convo.active?.profileId === profile?.id && convo.active
        ? { id: convo.active.id, prompt: convo.active.prompt, source: convo.active.source, document: Boolean(convo.active.document) }
        : null,
      steps: convo.steps.map((s) => ({ id: s.id, label: s.label, status: s.status })),
      answer: convo.answer,
      error: convo.error,
      waiting: convo.waiting,
      notice:
        status?.connected && (status.tool_calls === false || status.transcribes === false)
          ? [
              status.tool_calls === false
                ? "Este modelo no acepta herramientas: puedo conversar y responder, pero no crear ni mover cosas por ti. Puedes probar otro en Configuración."
                : null,
              status.transcribes === false
                ? "Este proveedor no puede pasar tu voz a texto: escribe tu petición en el cuadro de texto."
                : null,
            ]
              .filter(Boolean)
              .join(" ")
          : undefined,
      orbState: orbStateFor(convo.status, convo.steps, convo.waiting, { mode: voice.mode, state: voice.state }, convo.speaking),
      speaking: convo.speaking,
      speechError: convo.speechError,
      persistenceError: convo.persistenceError,
      cancel: convo.cancel,
      clearHistory: convo.clearHistory,
      agent: convo.agent,
      voice: {
        state: voice.state,
        level: voice.level,
        error: voice.error,
        partial: voice.partial,
        transcript: voice.transcript,
        mode: voice.mode,
        start: voice.start,
        stop: () => void voice.stop(),
        cancel: voice.cancel,
      },
    }),
    [convo, connected, profile?.id, status, voice],
  );
  return <Ctx.Provider value={view}>{children}</Ctx.Provider>;
}

/**
 * One assistant for the whole app: the side panel and the box on Inicio share this conversation
 * (T49's `useAssistantConversation`), so a question asked in one place shows its answer in the other.
 */
export function AssistantProvider({ children }: { children: ReactNode }) {
  const [deps, setDeps] = useState<{ api: OrbitApiClient; provider: OrbitChatProvider } | null>(null);
  useEffect(() => {
    let alive = true;
    void resolveApiConfig().then((cfg) => {
      if (!alive) return;
      const api = new OrbitApiClient({ baseUrl: cfg.baseUrl, token: cfg.token });
      setDeps({ api, provider: new OrbitChatProvider(api) });
    });
    return () => {
      alive = false;
    };
  }, []);
  return deps ? (
    <Connected api={deps.api} provider={deps.provider}>
      {children}
    </Connected>
  ) : (
    <>{children}</>
  );
}

/** Any view can ask the shell to open the assistant panel. */
export const ASSISTANT_OPEN_EVENT = "orbit:assistant-open";

/** Read the shared assistant from any view (Inicio, T34). */
export function useAssistant(): AssistantView {
  return useContext(Ctx);
}
