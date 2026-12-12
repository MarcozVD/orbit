/**
 * React hook that publishes an assistant run and owns the workflow conversation (T24): writing a
 * flow, confirming its save, learning from a finished chain and listing the saved ones.
 *
 * The view (builder-app) only paints `steps`/`answer` and refreshes the views named in
 * `artifacts`; it does not know how the loop or the workflows work. Everything here is plain
 * TypeScript and tested without React.
 */

import { useCallback, useMemo, useRef, useState } from "react";

import type { AssistantApi } from "./api.ts";
import { runAssistant } from "./loop.ts";
import { assistantText } from "./messages.ts";
import { requestNavigation } from "./navigation.ts";
import { resolveLocalNavigation } from "./localNavigation.ts";
import { createRateLimitedProvider, dailyUsageIn, type RateLimitInfo } from "./rateLimit.ts";
import { addressName, readIdentity } from "../shell/plan.ts";
import { ASSISTANT_TOOLS, formatLocalDate, selectTools } from "./tools.ts";
import type { AssistantArtifacts, AssistantStep, ChatProvider } from "./types.ts";
import { planWorkflow, createIntent } from "./workflows/plan.ts";
import { clearChainAttempt, chainSignature, draftFromChain, recordChainAttempt } from "./workflows/learn.ts";
import { executeWorkflow } from "./workflows/execute.ts";
import {
  savedSteps,
  toWorkflow,
  variablesIn,
  type Workflow,
  type WorkflowDraft,
} from "./workflows/model.ts";
import { createWorkflowStore, type WorkflowStore } from "./workflows/store.ts";
import { addWorkflowOffer } from "../notify/pending.ts";

export type AssistantStatus = "idle" | "running" | "done" | "error";

export interface AssistantRunState {
  status: AssistantStatus;
  steps: AssistantStep[];
  answer: string;
  error: string | null;
  artifacts: AssistantArtifacts;
  /** Saved workflows of this profile, for the Flujos module and the answer text. */
  workflows: Workflow[];
  /** A workflow waiting for "guardar flujo". */
  pending: WorkflowDraft | null;
  /** Why the run is waiting (provider limit or pace), in plain Spanish; `null` when it is not. */
  waiting: string | null;
}

const initialState: AssistantRunState = {
  status: "idle",
  steps: [],
  answer: "",
  error: null,
  artifacts: {},
  workflows: [],
  pending: null,
  waiting: null,
};

const CONFIRM = /^(?:s[ií],?\s*)?(?:guardar|guarda|gu[aá]rdalo)\b(?:\s+flujo)?/i;
const DISCARD = /^(?:no|cancelar|cancela|olv[ií]dalo|descartar)\b/i;
const LIST = /^\/flujos?\b/i;

export interface UseAssistantRunOptions {
  provider: ChatProvider;
  api: AssistantApi;
  /** Profile whose workflows are used (`orbit.workflows.<id>`). */
  profileId?: string;
  /** Kind of the active profile: the model only gets the tools that context needs (T37). */
  profileKind?: string | null;
  /** Rules of the active profile; a lawyer's deadline tools always make sense (T37). */
  ruleIds?: string[] | null;
  /** Storage override for tests. */
  storage?: Storage;
  /** Spaces of the profile, so the model can pick a `space_id`. */
  spaces?: Array<{ id: string; name: string }>;
  /** Projects of the profile, so "enséñame el proceso Pérez" resolves locally (T41). */
  projects?: Array<{ id: string; name: string }>;
  maxSteps?: number;
  now?: () => Date;
  /** Pace of the connected provider (T43). Defaults to the measured Groq free plan. */
  limits?: { requestsPerMinute: number; tokensPerMinute: number; tokensPerDay?: number };
}

function preview(draft: WorkflowDraft, kind: "escrito" | "aprendido", repeated: boolean): string {
  const steps = draft.steps
    .map((step, index) => `${index + 1}. ${ASSISTANT_TOOLS.find((tool) => tool.name === step.tool)?.label ?? step.tool}`)
    .join("\n");
  return [
    `He preparado el flujo «${draft.name}» (${draft.steps.length} pasos) con el disparador «${draft.trigger}».`,
    steps,
    variablesIn(draft.steps).length > 0
      ? `Usa las variables ${variablesIn(draft.steps).map((name) => `{{${name}}}`).join(", ")}.`
      : "No necesita datos extra.",
    repeated
      ? "Ya has hecho esta cadena dos veces; guárdala para no repetirla."
      : kind === "aprendido"
        ? "¿Guardo esto como flujo?"
        : "¿Lo guardo?",
    "Responde «guardar flujo» o edítalo luego en el módulo Flujos.",
  ].join("\n");
}

/** Starts runs, shows the timeline and owns the workflow conversation. */
export function useAssistantRun(options: UseAssistantRunOptions) {
  const { provider, api, profileId, profileKind, ruleIds, storage, maxSteps, now, spaces, projects, limits } = options;
  const profile = profileId || "default";
  const store = useMemo<WorkflowStore>(
    () => createWorkflowStore(storage ?? localStorage, profile),
    [profile, storage],
  );
  const [state, setState] = useState<AssistantRunState>(initialState);
  const controller = useRef<AbortController | null>(null);
  const pendingRef = useRef<WorkflowDraft | null>(null);
  const pendingKind = useRef<Workflow["createdFrom"]>("escrito");
  const pendingSignature = useRef<string | null>(null);

  const finish = useCallback(
    (patch: Partial<AssistantRunState>) => {
      setState((previous) => ({
        ...previous,
        waiting: null,
        ...patch,
        workflows: store.list(),
        pending: pendingRef.current,
      }));
    },
    [store],
  );

  const run = useCallback(
    async (prompt: string) => {
      controller.current?.abort();
      const current = new AbortController();
      controller.current = current;
      const text = prompt.trim();
      setState((previous) => ({
        ...previous, status: "running", steps: [], answer: "", artifacts: {}, error: null, waiting: null,
      }));
      const isCurrent = () => controller.current === current && !current.signal.aborted;

      // Every model call goes through the queue: one at a time, spaced by the free plan's
      // limits, retried with a wait and resumed where it stopped (T41). The wait is shown.
      const waitLabel = (info: RateLimitInfo) =>
        info.reason === "rate" ? assistantText.waitingRate : assistantText.waitingPace;
      const scheduled = createRateLimitedProvider({
        provider,
        signal: current.signal,
        ...(now ? { now: () => now().getTime() } : {}),
        ...(limits ? { limits } : {}),
        // The day's count survives runs, so the daily quota is not spent twice (T47).
        ...(limits?.tokensPerDay
          ? { dailyUsage: dailyUsageIn(storage ?? localStorage, formatLocalDate((now ?? (() => new Date()))())) }
          : {}),
        onWaiting: (info) => {
          if (isCurrent()) setState((previous) => ({ ...previous, waiting: waitLabel(info) }));
        },
        onResumed: () => {
          if (isCurrent()) setState((previous) => ({ ...previous, waiting: null }));
        },
      });

      // 1. Save the workflow the person just confirmed.
      if (pendingRef.current && CONFIRM.test(text)) {
        const kind = pendingKind.current;
        const workflow = toWorkflow(pendingRef.current, kind);
        try {
          store.save(workflow);
        } catch (error) {
          const message = error instanceof Error ? error.message : "No se pudo guardar el flujo.";
          finish({ status: "error", error: message, answer: message, steps: [], artifacts: {} });
          return;
        }
        if (kind === "aprendido" && pendingSignature.current) {
          clearChainAttempt(storage ?? localStorage, profile, pendingSignature.current);
        }
        pendingRef.current = null;
        pendingSignature.current = null;
        finish({
          status: "done",
          answer: `Guardado «${workflow.name}». Lo ejecutas desde Flujos o pidiéndomelo cuando encaje.`,
          steps: [],
          artifacts: {},
        });
        return;
      }
      if (pendingRef.current && DISCARD.test(text)) {
        pendingRef.current = null;
        finish({ status: "done", answer: "Vale, no lo guardo.", steps: [], artifacts: {} });
        return;
      }

      // 2. List the saved workflows.
      if (LIST.test(text)) {
        const workflows = store.list();
        finish({
          status: "done",
          steps: [],
          answer:
            workflows.length === 0
              ? "Todavía no hay flujos guardados. Escríbeme «crea un flujo: …» o guarda una cadena al terminar."
              : [
                  `Tienes ${workflows.length} flujo${workflows.length === 1 ? "" : "s"}:`,
                  ...workflows.map(
                    (workflow) =>
                      `- ${workflow.name} (${workflow.createdFrom}, ${workflow.steps.length} pasos, ${workflow.runs} usos, ${savedSteps(workflow)} pasos ahorrados) — «${workflow.trigger}»`,
                  ),
                ].join("\n"),
          artifacts: {},
        });
        return;
      }

      // 3. "Enséñame X" is a read-only view: resolve it locally so it never waits on the model
      // (T41). If the request also asks for something else, navigate now and let the model explain.
      const direct = resolveLocalNavigation(text, { spaces, projects });
      if (direct) {
        requestNavigation(direct.section, direct.itemId);
        if (direct.onlyNavigation) {
          finish({
            status: "done",
            steps: [],
            answer: direct.spoken,
            error: null,
            artifacts: {},
          });
          return;
        }
      }

      // 4. Write a workflow from natural language.
      const intent = createIntent(text);
      if (intent !== null) {
        try {
          const draft = await planWorkflow(scheduled, intent, ASSISTANT_TOOLS);
          if (!isCurrent()) return;
          pendingRef.current = draft;
          pendingKind.current = "escrito";
          pendingSignature.current = null;
          finish({ status: "done", steps: [], answer: preview(draft, "escrito", false), artifacts: {} });
        } catch (error) {
          if (!isCurrent()) return;
          const message =
            error instanceof Error && error.message
              ? error.message
              : "No pude preparar el flujo.";
          finish({ status: "error", error: message, answer: message, steps: [], artifacts: {} });
        }
        return;
      }

      // 5. A normal run; afterwards, offer to learn the chain.
      try {
        // Only the tools this profile and this prompt need (T37): every schema is re-sent on
        // every round-trip, so the unused ones cost quota for nothing.
        const tools = selectTools({
          profileKind,
          ruleIds,
          hasWorkflows: store.list().length > 0,
          hasSpaces: (spaces?.length ?? 0) > 0,
          prompt,
        });
        const result = await runAssistant({
          prompt,
          provider: scheduled,
          api,
          tools,
          maxSteps,
          now,
          signal: current.signal,
          workflowStore: store,
          spaces,
          address: addressName(readIdentity()),
          onWorkflowProposal: (proposal) => {
            const workflow = store.find(proposal.workflow.id);
            if (!workflow) return;
            addWorkflowOffer({
              id: workflow.id,
              name: workflow.name,
              steps: proposal.steps.map((step) => step.label),
              variables: proposal.variables,
              values: proposal.values,
              onExecute: async (values) => {
                const run = await executeWorkflow(
                  workflow,
                  values,
                  { api, artifacts: {}, now: now ?? (() => new Date()), workflows: store, confirmed: true },
                  ASSISTANT_TOOLS,
                );
                if (!run.ok) throw new Error(run.error ?? "El flujo no se pudo completar.");
                store.incrementRuns(workflow.id);
                setState((previous) => ({
                  ...previous,
                  status: "done",
                  steps: run.steps.map((step, index) => ({
                    id: `flow-${workflow.id}-${index}`,
                    tool: step.tool,
                    label: step.label,
                    input: step.input,
                    result: step.error ?? step.result,
                    status: step.status,
                  })),
                  answer: `Ejecuté «${workflow.name}» (${run.steps.length} pasos).`,
                  error: null,
                  artifacts: {},
                  workflows: store.list(),
                }));
                window.dispatchEvent(new Event("orbit:refresh"));
              },
            });
          },
          onStep: (step) => {
            if (isCurrent()) setState((previous) => ({ ...previous, steps: [...previous.steps, step] }));
          },
        });
        if (!isCurrent()) return;

        const last = result.steps[result.steps.length - 1];
        const usedWorkflow = result.steps.some((step) => step.tool === "run_workflow");
        let answer = usedWorkflow && last?.status === "ok"
          ? "Tienes el flujo en Avisos. Revísalo y pulsa «Ejecutar» cuando quieras iniciar."
          : result.answer;
        let pending: WorkflowDraft | null = null;
        if (!usedWorkflow) {
          const chain = chainSignature(result.steps);
          const draft = draftFromChain(result.steps, prompt, ASSISTANT_TOOLS);
          if (draft) {
            const count = recordChainAttempt(storage ?? localStorage, profile, chain);
            pendingRef.current = draft;
            pendingKind.current = "aprendido";
            pendingSignature.current = chain;
            pending = draft;
            answer = `${answer}\n\n${preview(draft, "aprendido", count >= 2)}`;
          }
        }
        pendingRef.current = pending;
        finish({
          status: last?.status === "error" ? "error" : "done",
          steps: result.steps,
          answer,
          error: last?.status === "error" ? result.answer : null,
          artifacts: result.artifacts,
        });
      } catch (error) {
        if (!isCurrent()) return;
        const message =
          error instanceof Error && error.message
            ? error.message
            : "El asistente no pudo completar el pedido.";
        finish({ status: "error", error: message, answer: message, artifacts: {} });
      }
    },
    [api, finish, limits, maxSteps, now, profile, profileKind, projects, provider, ruleIds, spaces, storage, store],
  );

  const cancel = useCallback(() => {
    controller.current?.abort();
    setState((previous) => previous.status === "running" ? {
      ...previous, status: "idle", waiting: null, answer: "Solicitud cancelada. Los pasos que ya empezaron pueden completarse.",
    } : previous);
  }, []);

  const reset = useCallback(() => {
    controller.current?.abort();
    pendingRef.current = null;
    setState({ ...initialState, workflows: store.list() });
  }, [store]);

  /** Saves the pending draft from code (the module can offer it too). */
  const savePending = useCallback(
    (kind: Workflow["createdFrom"]) => {
      const draft = pendingRef.current;
      if (!draft) return null;
      const workflow = toWorkflow(draft, kind);
      store.save(workflow);
      pendingRef.current = null;
      finish({ status: "done", answer: `Guardado «${workflow.name}».`, steps: [], artifacts: {} });
      return workflow;
    },
    [finish, store],
  );

  /** Called when a chain is saved from the module: its repetition counter resets. */
  const forgetChain = useCallback(
    (signature: string) => clearChainAttempt(storage ?? localStorage, profile, signature),
    [profile, storage],
  );

  return { ...state, run, cancel, reset, savePending, forgetChain, store };
}
