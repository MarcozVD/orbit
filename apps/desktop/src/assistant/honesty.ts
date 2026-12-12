/**
 * The assistant may only confirm what a tool really did (L1, H4, T66).
 *
 * With `gpt-oss-120b` the model wrote «lo notifiqué» after merely creating the item, while no
 * reminder existed. The loop now schedules the legal notice itself and passes the artifacts
 * here: a past-tense claim («lo notifiqué», «te avisé», «he notificado») or «recordatorio listo»
 * becomes what the run actually did — the day the reminder fires, or the plain fact that none
 * was scheduled. Future tense («te aviso el 15») is left alone.
 */

import type { AssistantArtifacts } from "./types.ts";

/** Next letter after a claim: accented letters are not word characters, so `\b` cannot close them. */
const NOT_LETTER = "(?![a-záéíóúüñ])";

/** Claims that a notice already went out; only a stored reminder can back them. */
const PAST_CLAIMS: RegExp[] = [
  new RegExp(`\\b(?:ya\\s+)?(?:te\\s+)?lo\\s+notifiqu[eé]${NOT_LETTER}`, "giu"),
  new RegExp(`\\b(?:ya\\s+)?(?:te\\s+)?notifiqu[eé]${NOT_LETTER}`, "giu"),
  new RegExp(`\\b(?:ya\\s+)?(?:te\\s+)?avis[eé]${NOT_LETTER}`, "giu"),
  new RegExp(`\\bhe\\s+(?:notificado|avisado)${NOT_LETTER}`, "giu"),
];

/** «recordatorio listo» says it is done; only a stored reminder makes that true. */
const REMINDER_READY =
  /\b(recordatorio)(\s+(?:est[áa]|queda|ya))?\s+(?:listo|programado|creado)(?![a-záéíóúüñ])/giu;

function shortDay(iso: string): string | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})/.exec(iso);
  return match ? `${match[3]}/${match[2]}` : null;
}

function matches(pattern: RegExp, text: string): boolean {
  pattern.lastIndex = 0;
  return pattern.test(text);
}

/** Replaces the unbacked claims with what `artifacts` prove; returns `answer` unchanged otherwise. */
export function honestReply(answer: string, artifacts: AssistantArtifacts): string {
  const claimed = PAST_CLAIMS.some((pattern) => matches(pattern, answer)) || matches(REMINDER_READY, answer);
  if (!claimed) return answer;
  const day = artifacts.reminderAt ? shortDay(artifacts.reminderAt) : null;
  const instead = day ? `programé el aviso para el ${day}` : "no programé ningún aviso";
  let next = answer;
  for (const pattern of PAST_CLAIMS) {
    pattern.lastIndex = 0;
    next = next.replace(pattern, instead);
  }
  REMINDER_READY.lastIndex = 0;
  next = next.replace(REMINDER_READY, (_match, word: string, lead?: string) =>
    day
      ? `${word}${lead ?? ""} programado`
      : `${word}${lead ?? ""} sin programar`,
  );
  return next;
}
