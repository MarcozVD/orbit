import type { AssistantApi } from "../assistant/api.ts";
import { findTool } from "../assistant/tools.ts";
import type { AssistantArtifacts } from "../assistant/types.ts";
import { agentActionSchema, type AgentAction } from "./agent-client.ts";

export const DEFAULT_DOCUMENT_INSTRUCTION = "Lee el documento y propón tareas si hacen falta.";

/** Recognize an explicit request to read a document. Ordinary chat keeps its existing path. */
export function documentIntent(prompt: string): { instruction: string; document: string } | null {
  const match = /^(?:lee|leer|analiza|analizar|resume|resumir|revisa|revisar|clasifica|clasificar)\s+(?:esto|este\s+(?:documento|texto|contrato|aviso)|(?:el|un)\s+(?:documento|texto|contrato|aviso))\b/i.exec(prompt);
  if (!match) return null;
  const separator = /:\s*|\r?\n/.exec(prompt.slice(match[0].length));
  if (!separator) return { instruction: prompt, document: "" };
  const index = match[0].length + separator.index;
  return {
    instruction: prompt.slice(0, index).trim(),
    document: prompt.slice(index + separator[0].length).trim(),
  };
}

export interface AgentProposalEdit {
  index: number;
  argumentos?: Record<string, unknown>;
}

export interface AgentActionOutcome {
  index: number;
  status: "applied" | "failed" | "skipped";
  error?: string;
  result?: unknown;
}

interface ActionScope {
  spaces: ReadonlyArray<{ id: string }>;
  projects: ReadonlyArray<{ id: string }>;
  ruleIds: readonly string[];
}

/** Validate the complete selection before the first write. IDs refer to the current profile. */
export function prepareAgentActions(
  actions: readonly AgentAction[],
  selection: readonly AgentProposalEdit[],
  scope: ActionScope,
) {
  if (selection.length === 0 || new Set(selection.map((edit) => edit.index)).size !== selection.length) {
    throw new Error("Selecciona las acciones que quieres aplicar una sola vez.");
  }
  return selection.map(({ index, argumentos }) => {
    const action = agentActionSchema.parse(actions[index]);
    const tool = findTool(action.herramienta);
    if (!tool) throw new Error("La acción propuesta no está disponible.");
    const args = { ...(argumentos ?? action.argumentos) };
    const space = scope.spaces[0]?.id;
    if (args.space_id === "perfil-activo" || (tool.name === "schedule_block" && !args.space_id)) {
      args.space_id = space;
    }
    if ((tool.name === "schedule_reminder" && !space)
      || (args.space_id !== undefined && !scope.spaces.some((entry) => entry.id === args.space_id))) {
      throw new Error("Elige un espacio del perfil activo para esa acción.");
    }
    if (args.project_id != null && !scope.projects.some((entry) => entry.id === args.project_id)) {
      throw new Error("Elige un proyecto del perfil activo.");
    }
    if (args.source_item_id != null) {
      throw new Error("El bloque propuesto no puede vincular un elemento existente.");
    }
    if (args.rule_id !== undefined && !scope.ruleIds.includes(String(args.rule_id))) {
      throw new Error("La regla de vencimiento debe pertenecer al perfil activo.");
    }
    const validated = tool.schema.safeParse(args);
    if (!validated.success) throw new Error(validated.error.issues[0]?.message ?? "Revisa los datos de la acción.");
    return { index, tool, args: validated.data, space };
  });
}

/**
 * Called by the explicit confirm action only. Each action is independent, so one failure does not
 * skip the rest (T56: "se creó 3 de 4"); what was applied is reported and never replayed.
 */
export async function applyAgentActions(
  actions: ReturnType<typeof prepareAgentActions>,
  api: AssistantApi,
  now: () => Date,
  signal: AbortSignal,
): Promise<AgentActionOutcome[]> {
  const outcomes: AgentActionOutcome[] = [];
  for (const { index, tool, args, space } of actions) {
    if (signal.aborted) {
      outcomes.push({ index, status: "skipped" });
      continue;
    }
    const artifacts: AssistantArtifacts = space ? { spaceId: space } : {};
    try {
      const result = await tool.run(args, { api, artifacts, now, confirmed: true });
      outcomes.push({ index, status: "applied", result });
    } catch (error) {
      outcomes.push({ index, status: "failed", error: error instanceof Error ? error.message : "Falló la acción." });
    }
  }
  return outcomes;
}
