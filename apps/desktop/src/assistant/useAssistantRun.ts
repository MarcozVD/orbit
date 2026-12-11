/**
 * React hook that publishes an assistant run: status, the live timeline and the answer.
 *
 * The view (builder-app) only paints `steps` and refreshes the views named in `artifacts`; it
 * does not know how the loop works. The loop itself is plain TypeScript and tested without React.
 */

import { useCallback, useRef, useState } from "react";

import type { AssistantApi } from "./api.ts";
import { runAssistant } from "./loop.ts";
import type { AssistantArtifacts, AssistantStep, ChatProvider } from "./types.ts";

export type AssistantStatus = "idle" | "running" | "done" | "error";

export interface AssistantRunState {
  status: AssistantStatus;
  steps: AssistantStep[];
  answer: string;
  error: string | null;
  artifacts: AssistantArtifacts;
}

export interface UseAssistantRunOptions {
  provider: ChatProvider;
  api: AssistantApi;
  maxSteps?: number;
  now?: () => Date;
}

const initialState: AssistantRunState = {
  status: "idle",
  steps: [],
  answer: "",
  error: null,
  artifacts: {},
};

/** Starts runs, shows the timeline and lets the person cancel. */
export function useAssistantRun(options: UseAssistantRunOptions) {
  const { provider, api, maxSteps, now } = options;
  const [state, setState] = useState<AssistantRunState>(initialState);
  const controller = useRef<AbortController | null>(null);

  const run = useCallback(
    async (prompt: string) => {
      controller.current?.abort();
      const current = new AbortController();
      controller.current = current;

      setState({ ...initialState, status: "running" });

      try {
        const result = await runAssistant({
          prompt,
          provider,
          api,
          maxSteps,
          now,
          signal: current.signal,
          onStep: (step) =>
            setState((previous) => ({ ...previous, steps: [...previous.steps, step] })),
        });

        const last = result.steps[result.steps.length - 1];
        setState({
          status: last?.status === "error" ? "error" : "done",
          steps: result.steps,
          answer: result.answer,
          error: last?.status === "error" ? result.answer : null,
          artifacts: result.artifacts,
        });
      } catch (error) {
        const message =
          error instanceof Error && error.message
            ? error.message
            : "El asistente no pudo completar el pedido.";
        setState((previous) => ({ ...previous, status: "error", error: message, answer: message }));
      }
    },
    [api, maxSteps, now, provider],
  );

  const cancel = useCallback(() => {
    controller.current?.abort();
  }, []);

  const reset = useCallback(() => {
    controller.current?.abort();
    setState(initialState);
  }, []);

  return { ...state, run, cancel, reset };
}
