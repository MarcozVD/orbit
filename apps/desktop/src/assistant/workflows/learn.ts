/**
 * Learning a workflow from a finished chain (T24): same tools, same order, arguments turned into
 * `{{variables}}` where a value is clearly instance data (a date, a title, the client's name).
 * Nothing is saved automatically: the hook offers it and the person confirms.
 */

import type { AssistantStep } from "../types.ts";
import type { AssistantTool } from "../tools.ts";
import { parseDraft, type WorkflowDraft, type WorkflowStep } from "./model.ts";

const DATE_ONLY = /^\d{4}-\d{2}-\d{2}$/;
const DATE_TIME = /^(\d{4}-\d{2}-\d{2})(T[\d:.+-]+)$/;

/** Tool names of a successful chain (order kept); a workflow run counts as one step. */
export function successfulChain(steps: AssistantStep[]): string[] {
  return steps
    .filter((step) => step.status === "ok" && step.tool && step.tool !== "run_workflow")
    .map((step) => step.tool as string);
}

/** Stable signature of a chain: `find_project>create_item>compute_deadline`. */
export function chainSignature(steps: AssistantStep[]): string {
  return successfulChain(steps).join(">");
}

const SAFE_LITERAL_KEYS = new Set(["rule_id", "kind", "unit", "calendar", "priority", "status"]);
const ID_VARIABLES: Record<string, string> = {
  space_id: "space_id",
  project_id: "project_id",
  item_id: "item_id",
  calculation_id: "calculation_id",
};

function variableName(key: string): string {
  const name = key.replace(/[^a-zA-Z0-9_]/g, "_").slice(0, 24);
  return name === "" ? "texto" : name;
}

function variableize(value: unknown, key: string): unknown {
  if (typeof value === "string") {
    if (value.includes("{{")) return value;
    if (DATE_ONLY.test(value)) return "{{fecha}}";
    const dateTime = DATE_TIME.exec(value);
    if (dateTime) return `{{fecha}}${dateTime[2]}`;
    if (key === "title") return "{{titulo}}";
    if (key === "query") return "{{proceso}}";
    // Literals that carry no personal data can stay; ids and free text never do (T24b).
    if (SAFE_LITERAL_KEYS.has(key)) return value;
    if (ID_VARIABLES[key]) return `{{${ID_VARIABLES[key]}}}`;
    return `{{${variableName(key)}}}`;
  }
  if (Array.isArray(value)) return value.map((item) => variableize(item, key));
  if (value && typeof value === "object") {
    return Object.fromEntries(
      Object.entries(value as Record<string, unknown>).map(([name, item]) => [
        name,
        variableize(item, name),
      ]),
    );
  }
  return value;
}

/** A draft built from what actually ran, with proposed variables and a name/trigger. */
export function draftFromChain(
  steps: AssistantStep[],
  prompt: string,
  tools: AssistantTool[],
): WorkflowDraft | null {
  const ran = steps.filter(
    (step) => step.status === "ok" && step.tool && step.tool !== "run_workflow",
  );
  if (ran.length < 2) return null;

  const chain: WorkflowStep[] = ran.map((step) => ({
    tool: step.tool as string,
    args: (variableize(step.input ?? {}, "") ?? {}) as Record<string, unknown>,
  }));

  const title = ran
    .map((step) => {
      const input = step.input as Record<string, unknown> | null;
      return typeof input?.title === "string" ? input.title : null;
    })
    .find((value): value is string => Boolean(value));

  const draft = {
    name: (title ?? "Flujo aprendido").slice(0, 80),
    trigger: (prompt.trim() || `Cuando pida «${title ?? "esto"}»`).slice(0, 200),
    steps: chain,
  };
  try {
    return parseDraft(draft, tools);
  } catch {
    return null;
  }
}

/** Counts a chain that was not saved; `2` means "you have done this twice". */
export function recordChainAttempt(storage: Storage, profileId: string, signature: string): number {
  const key = `orbit.chains.${profileId}`;
  let counts: Record<string, number> = {};
  try {
    const parsed: unknown = JSON.parse(storage.getItem(key) ?? "{}");
    if (parsed && typeof parsed === "object") counts = parsed as Record<string, number>;
  } catch {
    counts = {};
  }
  counts[signature] = (counts[signature] ?? 0) + 1;
  try {
    storage.setItem(key, JSON.stringify(counts));
  } catch {
    // Ignore quota errors: the offer still appears once.
  }
  return counts[signature];
}

/** A saved chain is no longer "repeated without saving". */
export function clearChainAttempt(storage: Storage, profileId: string, signature: string): void {
  const key = `orbit.chains.${profileId}`;
  try {
    const parsed: unknown = JSON.parse(storage.getItem(key) ?? "{}");
    if (parsed && typeof parsed === "object") {
      const counts = parsed as Record<string, number>;
      delete counts[signature];
      storage.setItem(key, JSON.stringify(counts));
    }
  } catch {
    // Nothing to clear.
  }
}
