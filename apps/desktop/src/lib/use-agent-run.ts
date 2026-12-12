import { useCallback, useEffect, useRef, useState } from "react";

import { requestAgentRun, type AgentRequest, type AgentResult, type AgentStep } from "./agent-client.ts";
import { withTransientRetry } from "./agent-retry.ts";

export interface AgentRunState {
  status: "idle" | "running" | "done" | "error" | "cancelled";
  steps: AgentStep[];
  result: AgentResult | null;
  error: string | null;
}

const IDLE: AgentRunState = { status: "idle", steps: [], result: null, error: null };

/** Owns one stream. Replacing a run or leaving its surface drops the previous response. */
export function useAgentRun() {
  const [state, setState] = useState(IDLE);
  const active = useRef<AbortController | null>(null);

  const cancel = useCallback(() => {
    if (!active.current) return;
    active.current.abort();
    active.current = null;
    setState((current) => ({ ...current, status: "cancelled" }));
  }, []);

  const reset = useCallback(() => {
    cancel();
    setState(IDLE);
  }, [cancel]);

  useEffect(() => () => {
    active.current?.abort();
    active.current = null;
  }, []);

  const run = useCallback(async (request: AgentRequest): Promise<AgentResult | null> => {
    active.current?.abort();
    const controller = new AbortController();
    active.current = controller;
    setState({ ...IDLE, status: "running" });
    const attempt = () =>
      requestAgentRun(request, (step) => {
        if (active.current !== controller) return;
        setState((current) => ({
          ...current,
          steps: [...current.steps.filter((previous) => previous.step !== step.step), step]
            .sort((left, right) => left.step - right.step),
        }));
      }, controller.signal);
    try {
      // One silent retry when the local service or the network dropped the run (T66).
      const result = await withTransientRetry(attempt, () => {
        if (active.current !== controller) return;
        setState((current) => ({ ...current, steps: [] }));
      });
      if (active.current !== controller) return null;
      setState((current) => ({ ...current, result, status: "done" }));
      return result;
    } catch (error) {
      if (active.current !== controller) return null;
      const message = error instanceof Error ? error.message : "Falló la cadena de agentes.";
      setState((current) => ({ ...current, error: message, status: "error" }));
      return null;
    } finally {
      if (active.current === controller) active.current = null;
    }
  }, []);

  return { ...state, run, cancel, reset };
}
