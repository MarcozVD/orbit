import { useEffect, useState } from "react";
import { AssistantLauncher } from "@orbit/ui";
import { createClient } from "../api/client.ts";
import { resolveApiConfig } from "../api/config.ts";
import { OrbitApiClient, OrbitChatProvider, useAssistantRun, useVoiceInput } from "../assistant/index.ts";
import { useOrbit } from "../data/OrbitProvider.tsx";

function Connected({ api, provider, dark }: { api: OrbitApiClient; provider: OrbitChatProvider; dark: boolean }) {
  const { reload, profile, spaces } = useOrbit();
  const run = useAssistantRun({ provider, api, profileId: profile?.id, spaces: spaces.map((space) => ({ id: space.id, name: space.name })) });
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

  // The assistant may have created or changed things: refresh the views when a run ends.
  useEffect(() => {
    if (run.status === "done") void reload();
  }, [run.status, reload]);

  return (
    <AssistantLauncher
      dark={dark}
      thinking={run.status === "running"}
      unavailable={connected === false ? "Asistente sin conectar · configúralo en Configuración" : undefined}
      onSubmit={(text) => void run.run(text)}
      steps={run.steps.map((s) => ({ id: s.id, label: s.label, status: s.status }))}
      answer={run.answer}
      error={run.error}
      voice={{
        state: voice.state,
        level: voice.level,
        error: voice.error,
        toggle: voice.toggle,
        transcript: voice.transcript,
      }}
    />
  );
}

/** Connects the floating assistant to the agent loop of T5 (`useAssistantRun`) once the API config is known. */
export function AssistantHost({ dark }: { dark: boolean }) {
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
  return deps ? <Connected api={deps.api} provider={deps.provider} dark={dark} /> : null;
}

