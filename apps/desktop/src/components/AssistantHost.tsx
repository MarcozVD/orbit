import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import { AnimatedAIChat, AssistantLauncher } from "@orbit/ui";
import { createClient } from "../api/client.ts";
import { resolveApiConfig } from "../api/config.ts";
import { OrbitApiClient, OrbitChatProvider, useAssistantRun, useVoiceInput } from "../assistant/index.ts";
import { useOrbit } from "../data/OrbitProvider.tsx";

interface AssistantView {
  thinking: boolean;
  unavailable?: string;
  onSubmit?: (text: string) => void;
  steps: { id: string; label: string; status: "running" | "ok" | "error" }[];
  answer: string;
  error: string | null;
  /** Microphone state shared by the orb and the chat box (T25). */
  voice: {
    state: "idle" | "recording" | "transcribing";
    level: number;
    error: string | null;
    toggle: () => void;
    transcript: { text: string; nonce: number } | null;
    /** Text recognized while the person is still speaking (T34). */
    partial: string;
  };
}

const IDLE: AssistantView = {
  thinking: false,
  steps: [],
  answer: "",
  error: null,
  voice: { state: "idle", level: 0, error: null, toggle: () => undefined, transcript: null, partial: "" },
};
const Ctx = createContext<AssistantView>(IDLE);

function Connected({ api, provider, children }: { api: OrbitApiClient; provider: OrbitChatProvider; children: ReactNode }) {
  const { reload, profile, spaces } = useOrbit();
  const run = useAssistantRun({
    provider,
    api,
    profileId: profile?.id,
    profileKind: profile?.kind,
    ruleIds: profile?.rule_ids,
    spaces: spaces.map((space) => ({ id: space.id, name: space.name })),
  });
  const [connected, setConnected] = useState<boolean | null>(null);
  const voice = useVoiceInput({ transcriber: api, enabled: connected !== false });

  // Is there a model? Asked on mount and again after a failed run (the key may have been set meanwhile).
  useEffect(() => {
    let alive = true;
    void resolveApiConfig()
      .then((cfg) => createClient(cfg).assistantStatus())
      .then((s) => alive && setConnected(s.connected))
      .catch(() => alive && setConnected(null));
    return () => {
      alive = false;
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
      voice: {
        state: voice.state,
        level: voice.level,
        error: voice.error,
        toggle: voice.toggle,
        transcript: voice.transcript,
        partial: voice.partial,
      },
    }),
    [run, connected, voice.state, voice.level, voice.error, voice.toggle, voice.transcript, voice.partial],
  );
  return <Ctx.Provider value={view}>{children}</Ctx.Provider>;
}

/**
 * One assistant for the whole app: the floating orb and the Chat module share this run (T5's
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

/** The floating orb that opens the chat as a layer. */
export function AssistantOrb({ dark }: { dark: boolean }) {
  return <AssistantLauncher dark={dark} {...useContext(Ctx)} />;
}

/** The chat as a box of a board. */
export function ChatModule() {
  return <AnimatedAIChat embedded {...useContext(Ctx)} />;
}

/** Read the shared assistant from any view (Inicio, T34). */
export function useAssistant(): AssistantView {
  return useContext(Ctx);
}

/**
 * The minimized timeline (T34): the last steps next to the orb, in plain language, while the
 * assistant works after leaving Inicio. No ids, tool names or payloads reach the screen.
 */
export function AssistantActivity() {
  const { thinking, steps } = useContext(Ctx);
  if (!thinking && steps.length === 0) return null;
  const latest = steps.slice(-3);
  return (
    <div
      aria-live="polite"
      className="fixed bottom-24 right-5 z-[1900] w-[19rem] rounded-card border border-border bg-card p-3 text-foreground"
    >
      <p className="label-mono mb-2 flex items-center gap-2 text-muted-foreground">
        <span
          className={thinking ? "size-1.5 animate-pulse rounded-full bg-accent" : "size-1.5 rounded-full bg-ok"}
          aria-hidden
        />
        {thinking ? "Trabajando" : "Listo"}
      </p>
      <ol className="space-y-1.5 text-[13px] leading-snug">
        {latest.map((step) => (
          <li key={step.id} className="flex items-start gap-2">
            <span
              className={
                step.status === "error"
                  ? "mt-1.5 size-1.5 shrink-0 rounded-full bg-danger"
                  : step.status === "ok"
                    ? "mt-1.5 size-1.5 shrink-0 rounded-full bg-ok"
                    : "mt-1.5 size-1.5 shrink-0 animate-pulse rounded-full bg-accent"
              }
              aria-hidden
            />
            <span>{step.label}</span>
          </li>
        ))}
      </ol>
    </div>
  );
}

