/**
 * The person's name and the form of address are free text and end up inside the system prompt, so
 * they are cleaned at **every** boundary: when they are saved and again when the prompt is built
 * (P2 of #60).
 *
 * A value can only carry what a name needs — letters, numbers, spaces, hyphen, apostrophe and
 * period — with a hard length. Quotes, angle quotes, backticks, newlines, bidi marks and every other
 * control or format character are dropped, so the value can never close the sentence it travels in
 * or start a new instruction.
 */

/** Longest full name kept (letters). */
export const MAX_NAME = 60;
/** Longest form of address kept ("Dra. Restrepo" fits twice). */
export const MAX_ADDRESS = 40;

/** Anything that is not a letter, a number, a space, a hyphen, an apostrophe or a period. */
const NOT_A_NAME = /[^\p{L}\p{N} '\-.]+/gu;
/** Control (newlines, tabs), format (zero-width, bidi) and line/paragraph separators. */
const INVISIBLE = /[\p{Cc}\p{Cf}\p{Zl}\p{Zp}]+/gu;

/**
 * Keeps only name-safe characters, collapses the spaces it leaves behind and cuts to `max`.
 * Idempotent: cleaning a cleaned value returns it unchanged.
 */
export function cleanIdentityText(text: string, max: number): string {
  return text
    .normalize("NFC")
    .replace(INVISIBLE, " ")
    .replace(NOT_A_NAME, " ")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, max)
    .trim();
}

export const cleanName = (text: string): string => cleanIdentityText(text, MAX_NAME);
export const cleanAddress = (text: string): string => cleanIdentityText(text, MAX_ADDRESS);
