import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import { AnimatedAIChat, AssistantLauncher } from "@orbit/ui";
import { createClient } from "../api/client.ts";
import { resolveApiConfig } from "../api/config.ts";
import { OrbitApiClient, OrbitChatProvider, useAssistantRun } from "../assistant/index.ts";
import { useOrbit } from "../data/OrbitProvider.tsx";

interface AssistantView {
  thinking: boolean;
  unavailable?: string;
  onSubmit?: (text: string) => void;
  steps: { id: string; label: string; status: "running" | "ok" | "error" }[];
  answer: string;
  error: string | null;
}

const IDLE: AssistantView = { thinking: false, steps: [], answer: "", error: null };
const Ctx = createContext<AssistantView>(IDLE);

function Connected({ api, provider, children }: { api: OrbitApiClient; provider: OrbitChatProvider; children: ReactNode }) {
  const { reload, profile } = useOrbit();
  const run = useAssistantRun({ provider, api, profileId: profile?.id });
  const [connected, setConnected] = useState<boolean | null>(null);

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

  // The assistant may have created or changed things: refresh the views when a run ends.
  useEffect(() => {
    if (run.status === "done") void reload();
  }, [run.status, reload]);

  const view = useMemo<AssistantView>(
    () => ({
      thinking: run.status === "running",
      unavailable: connected === false ? "Asistente sin conectar · configúralo en Configuración" : undefined,
      onSubmit: (text) => void run.run(text),
      steps: run.steps.map((s) => ({ id: s.id, label: s.label, status: s.status })),
      answer: run.answer,
      error: run.error,
    }),
    [run, connected],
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
