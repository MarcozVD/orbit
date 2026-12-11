/** The command palette (Ctrl+K): what can be reached by typing. Pure filtering and ordering (T32). */

export interface Command {
  id: string;
  title: string;
  /** Group heading: "Ir a", "Acciones". */
  group: string;
  /** Extra words that also match (the trade's vocabulary, the section's old name). */
  keywords?: string[];
}

const fold = (s: string): string => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();

/** Every word typed must appear in the title or keywords, ignoring accents and case; prefix matches first. */
export function filterCommands(commands: Command[], query: string): Command[] {
  const words = fold(query).split(/\s+/).filter(Boolean);
  if (words.length === 0) return commands;
  const scored: { command: Command; score: number }[] = [];
  for (const command of commands) {
    const title = fold(command.title);
    const haystack = `${title} ${(command.keywords ?? []).map(fold).join(" ")}`;
    if (!words.every((w) => haystack.includes(w))) continue;
    const score = title.startsWith(words[0] as string) ? 0 : words.every((w) => title.split(/\s+/).some((t) => t.startsWith(w))) ? 1 : 2;
    scored.push({ command, score });
  }
  return scored.sort((a, b) => a.score - b.score).map((s) => s.command);
}
