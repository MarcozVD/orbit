import type { AssistantArtifacts } from "../assistant/types.ts";

const SPOKEN_LIMIT = 220;
const SENTENCES = new Intl.Segmenter("es", { granularity: "sentence" });
const SENSITIVE_DETAIL = /\b(?:client[ea]s?|pacientes?|diagn[oó]stic[oa]s?|expedientes?|radicado|c[eé]dula|identificaci[oó]n|contrase[nñ]a|credenciales?|direcci[oó]n|tel[eé]fono|correo|historia cl[ií]nica|cuenta bancaria)\b|@|https?:\/\/|\d{5,}|[«»“”"`]/iu;
const COMMON_OPENING = /^(?:[¿¡])?(?:hoy|ma[nñ]ana|ayer|tienes?|hay|no|s[ií]|te|tu|tus|el|la|los|las|un[ao]?|ya|en|para|puedes?|podemos|puedo|quieres?|qu[eé]|c[oó]mo|seg[uú]n|listo|encontr[eé]|revis[eé]|faltan?|quedan?|son|es|est[aá]s?|a|de|por|recuerda|primero|despu[eé]s|claro|bien|exacto|depende|se|gracias|buenos?|buenas?)(?=$|[^\p{L}\p{M}])/iu;
const NAME_LIKE = /\p{Lu}[\p{L}\p{M}]+/u;

/** Use a short extract of the answer, keeping possibly identifying sentences on screen. */
function spokenExcerpt(answer: string): string {
  const lines = answer.split(/\r?\n/)
    .map((line) => line.replace(/^\s*(?:#{1,6}\s+|[-*•]\s+|\d+[.)]\s+)/, "").replace(/[*_]+/g, "").trim())
    .filter(Boolean);
  const sentences = lines.flatMap((line) => Array.from(SENTENCES.segment(line), ({ segment }) => segment.trim()));
  const safe: string[] = [];
  let omitted = false;
  for (const sentence of sentences) {
    if (safe.length === 3) { omitted = true; break; }
    const opening = COMMON_OPENING.exec(sentence);
    const detail = sentence.slice(opening?.[0].length ?? 0);
    if (SENSITIVE_DETAIL.test(sentence) || NAME_LIKE.test(detail) || [...safe, sentence].join(" ").length > SPOKEN_LIMIT) {
      omitted = true;
      continue;
    }
    safe.push(/[.!?…]$/.test(sentence) ? sentence : `${sentence}.`);
  }
  if (!safe.length) return "La respuesta está en pantalla para que puedas revisar los detalles en privado.";
  if (!omitted) return safe.join(" ");
  return `${safe.slice(0, 2).join(" ")} El detalle está por escrito.`;
}

export function spokenReply(outcome: "answered" | "failed", result: AssistantArtifacts, proposals = 0, answer = ""): string {
  if (outcome === "failed") return "No pude completar la solicitud. Dejé los detalles por escrito.";
  if (proposals === 1) return "Preparé una propuesta. ¿Quieres agregarla? Puedes confirmarla en pantalla.";
  if (proposals > 1) return `Preparé ${proposals} propuestas. ¿Quieres agregarlas? Puedes confirmarlas en pantalla.`;
  const actions = [];
  if (result.itemId) actions.push("registré un elemento");
  if (result.calculation) actions.push("calculé el vencimiento");
  if (result.blockId) actions.push("reservé un bloque");
  if (result.reminderId) actions.push("programé un recordatorio");
  if (actions.length === 0) return spokenExcerpt(answer);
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
