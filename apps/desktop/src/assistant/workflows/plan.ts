/**
 * Turning a natural-language request into a workflow draft (T24). The model only proposes a tool
 * name and an argument object; `parseDraft` validates both against the real registry and the
 * tool's own zod schema, so model text never becomes code (L4.2, L4.5).
 */

import type { ChatProvider } from "../types.ts";
import type { AssistantTool } from "../tools.ts";
import { parseDraft, type WorkflowDraft } from "./model.ts";

/** "crea un flujo: …" / "/flujo …" → the request text; anything else → null. */
export function createIntent(prompt: string): string | null {
  const text = prompt.trim();
  const slash = /^\/(?:flujo|flujos|workflow)\b[\s:]*([\s\S]*)$/i.exec(text);
  if (slash) return slash[1].trim() || "Crea un flujo con lo que te acabo de pedir.";
  const words = /^(?:crea|crear|escribe|escribir|arma|armar|guarda|guardar|define|definir)\s+(?:un|el|mi)?\s*flujo(?:\s+de\s+trabajo)?\b[\s:.-]*([\s\S]*)$/i.exec(text);
  if (words) return words[1].trim();
  return null;
}

/** Pulls the first JSON object out of a model answer (it may come fenced or with prose). */
export function parseJsonObject(content: string): unknown {
  const withoutFence = content.replace(/```(?:json)?/gi, "").trim();
  const start = withoutFence.indexOf("{");
  const end = withoutFence.lastIndexOf("}");
  if (start < 0 || end <= start) throw new Error("El modelo no devolvió un flujo en JSON.");
  try {
    return JSON.parse(withoutFence.slice(start, end + 1));
  } catch {
    throw new Error("El flujo que propuso el modelo no es JSON válido.");
  }
}

function catalog(tools: AssistantTool[]): string {
  return tools
    .filter((tool) => tool.name !== "run_workflow")
    .map(
      (tool) =>
        `- ${tool.name}: ${tool.description}\n  parámetros: ${JSON.stringify(tool.parameters)}`,
    )
    .join("\n");
}

const SYSTEM = [
  "Eres el planificador de flujos de Orbit.",
  "Devuelve SOLO un objeto JSON válido, sin texto alrededor, con esta forma:",
  '{"name": "nombre corto", "trigger": "frase de ejemplo que diría la persona", "steps": [{"tool": "nombre", "args": {}}]}',
  "",
  "Reglas:",
  "- Usa solo las herramientas del catálogo y su forma exacta de parámetros.",
  "- El nombre del flujo va en español natural, con espacios y sin guiones bajos.",
  "- Ordena los pasos como los haría una persona competente.",
  "- En los campos de texto usa variables con doble llave cuando el dato cambie entre casos: {{titulo}}, {{fecha}}, {{proceso}}, {{recordatorio}}.",
  "- Orbit rellena {{space_id}}, {{project_id}} y {{item_id}} con lo que devuelven find_project y create_item; puedes usarlas en pasos posteriores.",
  "- Para un plazo con regla, usa compute_deadline con rule_id (por ejemplo «co.cgp.318.reposicion») y sin amount ni unit.",
  "- {{fecha}} se sustituye por AAAA-MM-DD. Para horas escribe la hora literal: «{{fecha}}T09:00:00-05:00», «{{fecha}}T10:00:00-05:00». No pongas variables dentro de una fecha u hora.",
  "- Para recordar el día antes, usa schedule_reminder con at «{{recordatorio}}T09:00:00-05:00» (o in_minutes literal).",
  "- Los números, booleanos y valores de lista van literales; no uses variables ahí.",
  "- No incluyas comentarios, markdown ni explicaciones.",
  "",
  "Catálogo de herramientas:",
].join("\n");

/** Asks the model for a draft and validates it. Throws a Spanish error when it cannot. */
export async function planWorkflow(
  provider: ChatProvider,
  request: string,
  tools: AssistantTool[],
): Promise<WorkflowDraft> {
  const message = await provider.chat({
    messages: [
      { role: "system", content: `${SYSTEM}\n${catalog(tools)}` },
      { role: "user", content: request },
    ],
    tools: [],
  });
  const content = (message.content ?? "").trim();
  if (!content) throw new Error("El modelo no propuso ningún paso para el flujo.");
  return parseDraft(parseJsonObject(content), tools);
}
