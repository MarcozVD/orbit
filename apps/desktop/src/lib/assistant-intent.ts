import { documentIntent } from "./agent-proposals.ts";

// Match the default agentd input guard. The server still enforces its configured limit.
export const MAX_ASSISTANT_TEXT = 12_000;
export const LARGE_DOCUMENT_TEXT = 6_000;
export const MAX_ATTACHMENT_BYTES = MAX_ASSISTANT_TEXT * 4 + 3; // UTF-8 plus an optional BOM.
export const TEXT_TOO_LONG = "El texto supera los 12.000 caracteres. Envíalo por partes.";
export const INTENT_QUESTION = "¿Lo leo como documento o respondo en el chat?";

export type AssistantIntentChoice = "document" | "chat";
export type AssistantInputKind = "text" | "paste" | "talk";
export type AssistantRoutingNotice =
  | { kind: "clarification"; message: string }
  | { kind: "notice"; message: string };

export type AssistantIntent =
  | { kind: "chat" | "clarification" | "missing-document" | "too-long" }
  | { kind: "document"; document: string; instruction?: string };

export function exceedsCharacters(text: string, max: number): boolean {
  if (text.length <= max) return false;
  return text.length > max * 2 || [...text].length > max;
}

const DOCUMENT_HEADER = /^(?:asunto|de|para|fecha|subject|from|to|sent|referencia|radicado)\s*:|^(?:acta|auto|sentencia|notificaci[oó]n|contrato|programa|s[ií]labo)\s+(?:n[.°º]|n[uú]mero\b|de\b|del\b|\d)|^juzgado\s+|^(?:se (?:notifica|informa|resuelve)|por medio de la presente)\b/iu;
const DIRECT_REQUEST = /^(?:por favor[, ]+)?(?:ay[uú]dame|necesito|quiero|puedes|podr[ií]as|crea|agrega|a[nñ]ade|agenda|anota|calcula|cambia|dame|dime|expl[ií]ca(?:me)?|haz|muestra(?:me)?|mueve|organiza|planifica|programa|recu[eé]rda(?:me)?|registra|responde|resume|traduce|busca|elimina|marca|actualiza|lista|cu[aá]ndo|cu[aá]l(?:es)?|cu[aá]nt[oa]s?|c[oó]mo|qu[eé]|d[oó]nde)(?=$|[^\p{L}\p{M}])/iu;

/** Route locally, before asking permission or sending anything to a model. */
export function classifyAssistantIntent(prompt: string, input: AssistantInputKind = "text"): AssistantIntent {
  if (exceedsCharacters(prompt, MAX_ASSISTANT_TEXT + 502)) return { kind: "too-long" };
  const text = prompt.trim();
  const explicit = documentIntent(text);
  if (explicit?.document) {
    if (exceedsCharacters(explicit.document, MAX_ASSISTANT_TEXT) || exceedsCharacters(explicit.instruction, 500)) {
      return { kind: "too-long" };
    }
    return { kind: "document", ...explicit };
  }
  if (exceedsCharacters(text, MAX_ASSISTANT_TEXT)) return { kind: "too-long" };
  if (explicit) return { kind: "missing-document" };
  if (input === "talk") return { kind: "chat" };

  const lines = text.split(/\r?\n/).map((line) => line.trim()).filter(Boolean);
  const first = lines[0] ?? "";
  const header = lines.slice(0, 5).some((line) => DOCUMENT_HEADER.test(line));
  if (DOCUMENT_HEADER.test(first)) return { kind: "document", document: text };
  if (first.startsWith("¿") || /^[^.!?]{1,240}\?$/.test(first) || DIRECT_REQUEST.test(first)) {
    return { kind: header ? "clarification" : "chat" };
  }
  if (header || text.length >= 600 || (lines.length >= 3 && text.length >= 160)
    || (input === "paste" && text.length >= 100 && /[.!?]\s+\p{Lu}/u.test(text))) {
    return { kind: "document", document: text };
  }
  if (text.length >= 240 || lines.length >= 2 || (input === "paste" && text.length >= 80)) {
    return { kind: "clarification" };
  }
  return { kind: "chat" };
}

export function readIntentChoice(text: string): AssistantIntentChoice | undefined {
  const choice = text.trim().toLowerCase().replace(/[.!]+$/, "");
  if (/^(?:l[eé]elo|lee el texto|documento)$/.test(choice)) return "document";
  if (/^(?:chat|mensaje|tr[aá]talo como (?:un )?mensaje)$/.test(choice)) return "chat";
  return undefined;
}

/** Read only bounded, explicitly supplied UTF-8 text files. */
export async function readAssistantAttachment(file: File): Promise<string> {
  if (file.size > MAX_ATTACHMENT_BYTES) throw new Error(TEXT_TOO_LONG);
  if (!file.type.startsWith("text/") && !/\.(?:txt|md|csv|tsv)$/i.test(file.name)) {
    throw new Error("Adjunta un archivo de texto o pega aquí el contenido del documento.");
  }
  let text: string;
  try {
    text = new TextDecoder("utf-8", { fatal: true }).decode(await file.arrayBuffer()).trim();
  } catch {
    throw new Error("No pude leer el archivo. Guárdalo como texto UTF-8 o pega su contenido.");
  }
  if (!text) throw new Error("El archivo está vacío.");
  if (text.includes("\0")) throw new Error("El archivo contiene caracteres que no puedo leer.");
  if (exceedsCharacters(text, MAX_ASSISTANT_TEXT)) throw new Error(TEXT_TOO_LONG);
  return text;
}
