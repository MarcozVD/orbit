import type { Profile } from "@orbit/shared";

const strip = (s: string) =>
  s
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "");

const words = (s: string) => strip(s).split(/[^a-z0-9]+/).filter((w) => w.length >= 4);

/** Shared prefix long enough to count "abogada" and "abogado" as the same word. */
function sameWord(a: string, b: string): boolean {
  if (a === b) return true;
  const n = Math.min(a.length, b.length, 5);
  return n >= 5 && a.slice(0, n) === b.slice(0, n);
}

/**
 * Simple word match for "soy abogada litigante" (no LLM): the profile whose name shares a word with
 * the text. Only profiles that exist and are available can match; ties go to the first one.
 */
export function matchProfile(text: string, profiles: Profile[]): Profile | null {
  const said = words(text);
  if (said.length === 0) return null;
  let best: { profile: Profile; score: number } | null = null;
  for (const profile of profiles) {
    if (!profile.available) continue;
    const own = words(profile.name);
    const score = said.filter((w) => own.some((o) => sameWord(w, o))).length;
    if (score > 0 && (!best || score > best.score)) best = { profile, score };
  }
  return best?.profile ?? null;
}
