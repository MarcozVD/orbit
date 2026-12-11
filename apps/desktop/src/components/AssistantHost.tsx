import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import { Button, type OrbState } from "@orbit/ui";
import { Sparkles } from "lucide-react";
import { createClient, ASSISTANT_CONFIG_EVENT, type AssistantStatus } from "../api/client.ts";
import { resolveApiConfig } from "../api/config.ts";
import { OrbitApiClient, OrbitChatProvider, useAssistantRun, useVoiceInput } from "../assistant/index.ts";
import type { VoiceMode } from "../assistant/index.ts";
import { useOrbit } from "../data/OrbitProvider.tsx";

interface AssistantView {
  thinking: boolean;
  unavailable?: string;
  onSubmit?: (text: string) => void;
  steps: { id: string; label: string; status: "running" | "ok" | "error" }[];
  answer: string;
  error: string | null;
  /** Why the run is waiting for the provider, in plain Spanish (T41). */
  waiting: string | null;
  /** Non-blocking warning: the connected model cannot use tools (T43). */
  notice?: string;
  /** Which Thinking Orb animation matches the current state (T41). */
  orbState: OrbState;
  /** Voice is two buttons: dictate into the composer, or talk to the assistant (T41). */
  voice: {
    state: "idle" | "recording" | "transcribing";
    level: number;
    error: string | null;
    partial: string;
    transcript: { text: string; nonce: number; mode: VoiceMode } | null;
    mode: VoiceMode | null;
    start: (mode: VoiceMode) => void;
    stop: () => void;
    cancel: () => void;
  };
}

const IDLE: AssistantView = {
  thinking: false,
  steps: [],
  answer: "",
  error: null,
  waiting: null,
  orbState: "breathing",
  voice: {
    state: "idle",
    level: 0,
    error: null,
    partial: "",
    transcript: null,
    mode: null,
    start: () => undefined,
    stop: () => undefined,
    cancel: () => undefined,
  },
};
const Ctx = createContext<AssistantView>(IDLE);

/** Maps what the assistant is doing to the orb animation the person sees (T41). */
function orbStateFor(
  status: "idle" | "running" | "done" | "error",
  steps: { status: "running" | "ok" | "error" }[],
  waiting: string | null,
  voice: { mode: VoiceMode | null; state: "idle" | "recording" | "transcribing" },
): OrbState {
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
  const [status, setStatus] = useState<AssistantStatus | null>(null);
  const connected = status === null ? null : status.connected;
  const run = useAssistantRun({
    provider,
    api,
    profileId: profile?.id,
    profileKind: profile?.kind,
    ruleIds: profile?.rule_ids,
    spaces: spaces.map((space) => ({ id: space.id, name: space.name })),
    projects: projects.map((project) => ({ id: project.id, name: project.name })),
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
  const voiceEnabled = connected !== false && status?.transcribes !== false;
  const voice = useVoiceInput({ transcriber: api, enabled: voiceEnabled });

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
  }, [run.error]);

  // The assistant may have created or changed things: refresh the views when a run ends, even
  // when the model fails after successful actions (T36: the blocks must show up).
  const okSteps = run.steps.filter((step) => step.status === "ok").length;
  useEffect(() => {
    if (run.status === "done" || (run.status === "error" && okSteps > 0)) void reload();
  }, [run.status, okSteps, reload]);

  const view = useMemo<AssistantView>(
    () => ({
      thinking: run.status === "running",
      unavailable: connected === false ? "Asistente sin conectar · configúralo en Configuración" : undefined,
      onSubmit: (text) => void run.run(text),
      steps: run.steps.map((s) => ({ id: s.id, label: s.label, status: s.status })),
      answer: run.answer,
      error: run.error,
      waiting: run.waiting,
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
      orbState: orbStateFor(run.status, run.steps, run.waiting, { mode: voice.mode, state: voice.state }),
      voice: {
        state: voice.state,
        level: voice.level,
        error: voice.error,
        partial: voice.partial,
        transcript: voice.transcript,
        mode: voice.mode,
        start: voice.start,
        stop: voice.stop,
        cancel: voice.cancel,
      },
    }),
    [
      run,
      connected,
      status,
      voice.state,
      voice.level,
      voice.error,
      voice.partial,
      voice.transcript,
      voice.mode,
      voice.start,
      voice.stop,
      voice.cancel,
    ],
  );
  return <Ctx.Provider value={view}>{children}</Ctx.Provider>;
}

/**
 * One assistant for the whole app: the side panel and the Chat module share this run (T5's
 * `useAssistantRun`), so a question asked in one place shows its answer in the other.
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

/** The chat as a box of a board. */
export function ChatModule() {
  // T42 Q6: the assistant lives in its side panel; an old board that still has a Chat box points there.
  return (
    <div className="flex h-full flex-col items-start justify-center gap-2 p-2">
      <p className="text-[13px] text-muted-foreground">El asistente ahora vive en el panel de la derecha, junto a tu trabajo.</p>
      <Button size="sm" variant="outline" onClick={() => window.dispatchEvent(new Event(ASSISTANT_OPEN_EVENT))}>
        <Sparkles /> Abrir asistente
      </Button>
    </div>
  );
}

/** Any view can ask the shell to open the assistant panel. */
export const ASSISTANT_OPEN_EVENT = "orbit:assistant-open";

/** Read the shared assistant from any view (Inicio, T34). */
export function useAssistant(): AssistantView {
  return useContext(Ctx);
}
