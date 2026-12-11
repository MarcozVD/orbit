/**
 * Workflows (T24): a named chain of the assistant's own tools, with `{{variables}}` in the text
 * arguments. Written by the person, learned from a run, or edited in the Flujos module.
 *
 * Everything here is plain TypeScript and validated with zod before it can become an action
 * (L4.2): the model never supplies executable code, only a tool name and an argument object that
 * must pass the tool's own schema.
 */

import { z } from "zod";

import type { AssistantTool } from "../tools.ts";

export const variableName = z
  .string()
  .regex(/^[a-zA-Z][a-zA-Z0-9_-]{0,31}$/, "Nombre de variable inválido.");

const VARIABLE = /\{\{\s*([a-zA-Z][a-zA-Z0-9_-]{0,31})\s*\}\}/g;

export const workflowStepSchema = z.strictObject({
  /** Name of an existing assistant tool (checked against the registry). */
  tool: z.string().min(1).max(60),
  /** Arguments for that tool; string values may contain `{{variable}}` references. */
  args: z.record(z.string(), z.unknown()),
});

export const workflowDraftSchema = z.strictObject({
  name: z.string().min(1, "El flujo necesita un nombre.").max(80),
  /** An example phrase the person would say to trigger it. */
  trigger: z.string().min(1, "El flujo necesita un disparador.").max(200),
  steps: z.array(workflowStepSchema).min(1, "Un flujo necesita al menos un paso.").max(12),
});

export const workflowSchema = workflowDraftSchema.extend({
  id: z.string().min(1),
  createdFrom: z.enum(["escrito", "aprendido"]),
  runs: z.number().int().nonnegative(),
});

export type WorkflowStep = z.infer<typeof workflowStepSchema>;
export type WorkflowDraft = z.infer<typeof workflowDraftSchema>;
export type Workflow = z.infer<typeof workflowSchema>;

/** What `run_workflow` returns for the app to show the confirmation card (T24b). */
export interface WorkflowProposal {
  workflow: { id: string; name: string; trigger: string };
  steps: Array<{ tool: string; label: string }>;
  variables: string[];
  values: Record<string, string>;
  missing_variables: string[];
  message?: string;
}

/** Every variable name used anywhere in the steps, in order of appearance, normalized. */
export function variablesIn(steps: WorkflowStep[]): string[] {
  const names: string[] = [];
  const visit = (value: unknown) => {
    if (typeof value === "string") {
      for (const match of value.matchAll(VARIABLE)) {
        const name = canonicalVariable(match[1]);
        if (!names.includes(name)) names.push(name);
      }
    } else if (Array.isArray(value)) {
      value.forEach(visit);
    } else if (value && typeof value === "object") {
      Object.values(value).forEach(visit);
    }
  };
  steps.forEach((step) => visit(step.args));
  return names;
}

const SYNONYMS: Record<string, string> = {
  deadline: "fecha",
  vencimiento: "fecha",
  fecha_limite: "fecha",
  felimite: "fecha",
  title: "titulo",
  asunto: "titulo",
  nombre: "titulo",
  project: "proceso",
  cliente: "proceso",
  client: "proceso",
  expediente: "proceso",
  reminder: "recordatorio",
  aviso: "recordatorio",
  espacio: "space_id",
  space: "space_id",
  proyecto: "project_id",
  item: "item_id",
  source_item: "item_id",
};

/** Maps the names the model invents to the small canonical vocabulary. */
export function canonicalVariable(name: string): string {
  return SYNONYMS[name.toLowerCase()] ?? name;
}

/** Rewrites every `{{variable}}` to its canonical name. */
export function normalizeSteps(steps: WorkflowStep[]): WorkflowStep[] {
  const visit = (value: unknown): unknown => {
    if (typeof value === "string") {
      return value.replace(VARIABLE, (_, name: string) => `{{${canonicalVariable(name)}}}`);
    }
    if (Array.isArray(value)) return value.map(visit);
    if (value && typeof value === "object") {
      return Object.fromEntries(
        Object.entries(value as Record<string, unknown>).map(([key, item]) => [key, visit(item)]),
      );
    }
    return value;
  };
  return steps.map((step) => ({ tool: step.tool, args: visit(step.args) as Record<string, unknown> }));
}

/** Replaces `{{name}}` in every string, recursively. Unknown names are left untouched. */
export function fillVariables<T>(value: T, variables: Record<string, string>): T {
  if (typeof value === "string") {
    return value.replace(VARIABLE, (whole, name: string) =>
      Object.hasOwn(variables, name) ? variables[name] : whole,
    ) as T;
  }
  if (Array.isArray(value)) return value.map((item) => fillVariables(item, variables)) as T;
  if (value && typeof value === "object") {
    return Object.fromEntries(
      Object.entries(value as Record<string, unknown>).map(([key, item]) => [
        key,
        fillVariables(item, variables),
      ]),
    ) as T;
  }
  return value;
}

/** Variables the run still needs (a value is required even if empty? no: empty is a decision). */
export function missingVariables(steps: WorkflowStep[], variables: Record<string, string>): string[] {
  return variablesIn(steps).filter((name) => typeof variables[name] !== "string");
}

/** Replaces every variable with a format-aware value so a schema can be validated. */
function placeholderFor(key: string): string {
  if (key === "ends_at") return "2026-01-01T10:00:00-05:00";
  if (key === "starts_at" || key === "at") return "2026-01-01T09:00:00-05:00";
  if (key === "due_date" || key === "start_date" || key.endsWith("_date") || key === "date") {
    return "2026-01-01";
  }
  if (key === "title") return "Título";
  return "texto";
}

/** A variable's own placeholder when it is embedded in a longer string (e.g. `{{fecha}}T09:00`). */
function placeholderForVariable(name: string): string {
  if (name === "fecha" || name === "recordatorio") return "2026-01-01";
  if (name === "hora") return "09:00";
  if (name === "space_id" || name === "project_id" || name === "item_id" || name === "calculation_id") {
    return "id";
  }
  return "texto";
}

function withPlaceholders(steps: WorkflowStep[]): WorkflowStep[] {
  const visit = (value: unknown, key: string): unknown => {
    if (typeof value === "string") {
      const whole = /^\{\{\s*([a-zA-Z][a-zA-Z0-9_-]{0,31})\s*\}\}$/.exec(value);
      if (whole) return placeholderFor(key);
      return value.replace(VARIABLE, (_, name: string) => placeholderForVariable(name));
    }
    if (Array.isArray(value)) return value.map((item) => visit(item, key));
    if (value && typeof value === "object") {
      return Object.fromEntries(
        Object.entries(value as Record<string, unknown>).map(([name, item]) => [name, visit(item, name)]),
      );
    }
    return value;
  };
  return steps.map((step) => ({ tool: step.tool, args: visit(step.args, "") as Record<string, unknown> }));
}

/**
 * Checks a workflow against the tool registry and each tool's own schema. Variables may only
 * stand for text values: numeric or boolean fields must be literals (the tool schema would reject
 * the substituted value anyway, and we prefer the clear error before saving).
 */
export function validateSteps(steps: WorkflowStep[], tools: AssistantTool[]): string[] {
  const errors: string[] = [];
  const known = new Map(tools.map((tool) => [tool.name, tool]));
  for (const [index, step] of steps.entries()) {
    const tool = known.get(step.tool);
    if (!tool) {
      errors.push(`Paso ${index + 1}: la herramienta «${step.tool}» no existe.`);
      continue;
    }
    if (step.tool === "run_workflow") {
      errors.push(`Paso ${index + 1}: un flujo no puede ejecutar otro flujo.`);
      continue;
    }
    const parsed = tool.schema.safeParse(withPlaceholders([step])[0].args);
    if (!parsed.success) {
      errors.push(
        `Paso ${index + 1} (${step.tool}): ${parsed.error.issues
          .map((issue) => `${issue.path.join(".") || "args"}: ${issue.message}`)
          .join("; ")}`,
      );
    }
  }
  return errors;
}

/** Builds a draft from model output, rejecting unknown tools or steps that break their schema. */
export function parseDraft(raw: unknown, tools: AssistantTool[]): WorkflowDraft {
  const parsed = workflowDraftSchema.parse(raw);
  const normalized = normalizeSteps(parsed.steps);
  // The model sometimes repeats the same step twice in a row; it would run it twice.
  const steps = normalized.filter((step, index) => {
    if (index === 0) return true;
    const previous = normalized[index - 1];
    return previous.tool !== step.tool || JSON.stringify(previous.args) !== JSON.stringify(step.args);
  });
  const errors = validateSteps(steps, tools);
  if (errors.length > 0) throw new Error(errors.join(" "));
  return { ...parsed, steps };
}

/** Turns a validated draft into a storable workflow. */
export function toWorkflow(
  draft: WorkflowDraft,
  createdFrom: Workflow["createdFrom"],
  id: string = crypto.randomUUID(),
): Workflow {
  return { ...draft, id, createdFrom, runs: 0 };
}

/** "Pasos que te ahorraste": the number of steps multiplied by the runs. */
export function savedSteps(workflow: Workflow): number {
  return workflow.steps.length * workflow.runs;
}
