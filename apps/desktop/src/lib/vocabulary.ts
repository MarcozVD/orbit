/** Naive Spanish plural, enough for profile words ("proceso" → "procesos", "materia" → "materias"). */
export function pluralize(word: string): string {
  const w = word.trim();
  if (w === "") return w;
  if (/ón$/i.test(w)) return `${w.slice(0, -2)}ones`;
  if (/[aeiouáéíóú]$/i.test(w)) return `${w}s`;
  if (/z$/i.test(w)) return `${w.slice(0, -1)}ces`;
  return `${w}es`;
}

export function capitalize(word: string): string {
  return word.charAt(0).toUpperCase() + word.slice(1);
}

/** "proceso" → "Procesos". */
export function plural(word: string): string {
  return capitalize(pluralize(word));
}
