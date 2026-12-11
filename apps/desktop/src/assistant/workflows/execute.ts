/**
 * Runs a workflow step by step (T24). Every argument set is substituted and validated against
 * the tool's own zod schema right before the tool runs, and the chain stops at the first error.
 */

import type { AssistantTool, ToolContext } from "../tools.ts";
import { fillVariables, variablesIn, type Workflow } from "./model.ts";

export interface WorkflowStepResult {
  tool: string;
  label: string;
  input: unknown;
  result: unknown;
  status: "ok" | "error";
  error?: string;
}

export interface WorkflowRunResult {
  ok: boolean;
  steps: WorkflowStepResult[];
  error?: string;
}

/** Tools that change data; a workflow cannot run them without the person's click (T24b). */
const MUTATING = new Set(["create_item", "schedule_block", "schedule_reminder"]);

export async function executeWorkflow(
  workflow: Workflow,
  variables: Record<string, string>,
  context: ToolContext,
  tools: AssistantTool[],
): Promise<WorkflowRunResult> {
  // ids that earlier steps produced (find_project, create_item…) resolve automatically, so the
  // person never has to type a database id.
  const contextVariables = (): Record<string, string> => {
    const { spaceId, projectId, itemId, calculationId } = context.artifacts;
    return Object.fromEntries(
      Object.entries({ space_id: spaceId, project_id: projectId, item_id: itemId, calculation_id: calculationId }).filter(
        (entry): entry is [string, string] => typeof entry[1] === "string" && entry[1] !== "",
      ),
    );
  };

  const done: WorkflowStepResult[] = [];
  for (const step of workflow.steps) {
    const tool = tools.find((candidate) => candidate.name === step.tool);
    if (!tool || tool.name === "run_workflow") {
      return { ok: false, steps: done, error: `Paso no permitido: ${step.tool}.` };
    }
    // The model never sets `confirmed`: only the app's "Ejecutar" button does (T24b).
    if (MUTATING.has(tool.name) && context.confirmed !== true) {
      return {
        ok: false,
        steps: done,
        error: "La persona tiene que pulsar «Ejecutar» en la tarjeta del flujo.",
      };
    }
    const merged = { ...contextVariables(), ...variables };
    const missing = variablesIn([step]).filter((name) => typeof merged[name] !== "string");
    if (missing.length > 0) {
      return {
        ok: false,
        steps: done,
        error: `Faltan datos: ${missing.map((name) => `{{${name}}}`).join(", ")}.`,
      };
    }
    const args = fillVariables(step.args, merged);
    const parsed = tool.schema.safeParse(args);
    if (!parsed.success) {
      const error = parsed.error.issues.map((issue) => issue.message).join("; ");
      done.push({ tool: tool.name, label: tool.label, input: args, result: null, status: "error", error });
      return { ok: false, steps: done, error: `Paso ${done.length} (${tool.name}): ${error}` };
    }
    try {
      const result = await tool.run(parsed.data, context);
      done.push({ tool: tool.name, label: tool.label, input: args, result, status: "ok" });
    } catch (error) {
      const message = error instanceof Error && error.message ? error.message : "Falló el paso.";
      done.push({ tool: tool.name, label: tool.label, input: args, result: null, status: "error", error: message });
      return { ok: false, steps: done, error: `Paso ${done.length} (${tool.name}): ${message}` };
    }
  }
  return { ok: true, steps: done };
}
