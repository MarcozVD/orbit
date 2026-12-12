import type { AssistantArtifacts } from "../assistant/types.ts";

/** About 40 seconds of speech; longer answers stop at a sentence end and say the rest is on screen. */
export const SPOKEN_LIMIT = 600;
const SENTENCES = new Intl.Segmenter("es", { granularity: "sentence" });
const MORE = "El resto está en pantalla.";

/**
 * Markdown and machine bits out, words in: headings, bullets, emphasis and code marks go; links keep
 * their text; bare URLs and long identifiers are not read aloud.
 */
export function speakable(text: string): string {
  return text
    .split(/\r?\n/)
    .map((line) =>
      line
        .replace(/^\s*(?:#{1,6}\s+|[-*•]\s+|\d+[.)]\s+|>\s*)/, "")
        .replace(/!?\[([^\]]*)\]\([^)]*\)/g, "$1")
        .replace(/https?:\/\/\S+/g, "")
        .replace(/`+/g, "")
        .replace(/[*_~]+/g, "")
        .replace(/\|/g, " ")
        .replace(/\b(?=[\w-]*\d)(?=[\w-]*[a-z])[\w-]{16,}\b/gi, "")
        // Internal ids such as profile:lawyer; hours like 08:00-10:00 start with a digit and stay.
        .replace(/\b[a-z_]+:[\w-]+\b/gi, "")
        .replace(/\s{2,}/g, " ")
        .trim(),
    )
    .filter(Boolean)
    .map((line) => (/[.!?…:;,]$/.test(line) ? line : `${line}.`))
    .join(" ")
    .trim();
}

/** The whole answer, cleaned; cut at a sentence end past the limit (D98: the voice reads the real reply). */
function spokenExcerpt(answer: string, limit = SPOKEN_LIMIT): string {
  const text = speakable(answer);
  if (text.length <= limit) return text;
  let kept = "";
  for (const { segment } of SENTENCES.segment(text)) {
    if ((kept + segment).trim().length > limit) break;
    kept += segment;
  }
  // A single sentence longer than the limit: cut at the last word that fits.
  if (!kept.trim()) kept = `${text.slice(0, limit).replace(/\s+\S*$/, "")}…`;
  return `${kept.trim()} ${MORE}`;
}

const ACTIONS: [keyof AssistantArtifacts, string][] = [
  ["itemId", "registré el elemento"],
  ["calculation", "calculé el vencimiento"],
  ["blockId", "reservé el bloque"],
  ["reminderId", "programé el recordatorio"],
];

/**
 * What the assistant says aloud: the real answer first. Actions only add a short line when the answer
 * does not already say them; proposals end with the question; failures give the short reason.
 */
export function spokenReply(outcome: "answered" | "failed", result: AssistantArtifacts, proposals = 0, answer = ""): string {
  if (outcome === "failed") {
    const reason = spokenExcerpt(answer, 200).replace(/^No pude completar la solicitud\.?\s*/i, "");
    return reason ? `No pude completar la solicitud. ${reason}` : "No pude completar la solicitud.";
  }
  const parts: string[] = [];
  const said = spokenExcerpt(answer);
  if (said) parts.push(said);
  const actions = ACTIONS.filter(([key]) => result[key]).map(([, words]) => words);
  // Only when the answer is silent about it (or empty): never instead of the answer.
  if (actions.length && !/\b(?:registr|calcul|reserv|program|cre[eé]|agend)/i.test(said)) {
    const line = actions.join(", ");
    parts.push(`${line[0]?.toUpperCase() ?? ""}${line.slice(1)}.`);
  }
  if (proposals > 0 && !/¿[^?]*agreg[^?]*\?\s*$/i.test(said)) parts.push(proposals === 1 ? "¿Quieres agregarla?" : "¿Quieres agregarlas?");
  return parts.join(" ").trim() || "Listo.";
}

export function localSpanishVoice(voices: readonly SpeechSynthesisVoice[]): SpeechSynthesisVoice | undefined {
  return voices.find((voice) => voice.localService && /^es-CO$/i.test(voice.lang))
    ?? voices.find((voice) => voice.localService && /^es(?:-|$)/i.test(voice.lang));
}

function findVoice(engine: SpeechSynthesis, signal: AbortSignal): Promise<SpeechSynthesisVoice | undefined> {
  const current = localSpanishVoice(engine.getVoices());
  if (current) return Promise.resolve(current);
  return new Promise((resolve) => {
    const finish = () => {
      clearTimeout(timeout);
      engine.removeEventListener("voiceschanged", voicesChanged);
      signal.removeEventListener("abort", finish);
      resolve(localSpanishVoice(engine.getVoices()));
    };
    const voicesChanged = () => {
      if (localSpanishVoice(engine.getVoices())) finish();
    };
    const timeout = setTimeout(finish, 1_000);
    engine.addEventListener("voiceschanged", voicesChanged);
    signal.addEventListener("abort", finish, { once: true });
    if (signal.aborted) finish();
  });
}

/** Plays through a local system voice only (D98: the caller passes the real answer, cleaned). */
export async function speakLocally(text: string, signal: AbortSignal): Promise<void> {
  signal.throwIfAborted();
  if (typeof speechSynthesis === "undefined" || typeof SpeechSynthesisUtterance === "undefined") {
    throw new Error("Este entorno no permite reproducir la voz del asistente.");
  }
  const engine = speechSynthesis;
  const voice = await findVoice(engine, signal);
  signal.throwIfAborted();
  if (!voice) throw new Error("Instala una voz local en español para oír al asistente.");
  const utterance = new SpeechSynthesisUtterance(text);
  utterance.voice = voice;
  utterance.lang = voice.lang;
  await new Promise<void>((resolve, reject) => {
    const finish = (error?: unknown) => {
      clearTimeout(timeout);
      signal.removeEventListener("abort", abort);
      utterance.onend = null;
      utterance.onerror = null;
      if (error) reject(error);
      else resolve();
    };
    const abort = () => {
      finish(signal.reason);
      engine.cancel();
    };
    const timeout = setTimeout(() => {
      finish(new Error("La voz del sistema no respondió."));
      engine.cancel();
    }, Math.max(20_000, text.length * 120));
    utterance.onend = () => finish();
    utterance.onerror = () => finish(new Error("No se pudo reproducir la voz del asistente."));
    signal.addEventListener("abort", abort, { once: true });
    try {
      engine.speak(utterance);
    } catch (error) {
      finish(error);
    }
  });
}
