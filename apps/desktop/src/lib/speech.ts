import type { AssistantArtifacts } from "../assistant/types.ts";

/** Generate speech from structured results; model text can contain names, notes or credentials. */
export function spokenReply(outcome: "answered" | "failed", result: AssistantArtifacts, proposals = 0): string {
  if (outcome === "failed") return "No pude completar la solicitud. Dejé los detalles por escrito.";
  if (proposals > 0) return `Te propuse ${proposals} ${proposals === 1 ? "acción" : "acciones"}. Puedes revisarlas en la conversación.`;
  const actions = [];
  if (result.itemId) actions.push("registré un elemento");
  if (result.calculation) actions.push("calculé el vencimiento");
  if (result.blockId) actions.push("reservé un bloque");
  if (result.reminderId) actions.push("programé un recordatorio");
  if (actions.length === 0) return "Te dejé la respuesta por escrito.";
  return `Listo. ${actions.join(", ")}. Puedes ver los detalles en la conversación.`;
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

/** Plays through a local system voice only. The caller provides text safe for the room. */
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
    }, 20_000);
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
