/** Back / forward history of the views, like a browser's but kept by the app (T32). Pure: the caller keeps the state. */

export interface NavEntry {
  section: string;
  questionId?: string;
}

export interface NavHistory {
  entries: NavEntry[];
  index: number;
}

export const startHistory = (first: NavEntry): NavHistory => ({ entries: [first], index: 0 });

const same = (a: NavEntry, b: NavEntry) => a.section === b.section && a.questionId === b.questionId;

/** Goes to a view: forgets what was "forward" and ignores a repeat of the current one. */
export function pushEntry(h: NavHistory, entry: NavEntry, limit = 50): NavHistory {
  const current = h.entries[h.index];
  if (current && same(current, entry)) return h;
  const entries = [...h.entries.slice(0, h.index + 1), entry].slice(-limit);
  return { entries, index: entries.length - 1 };
}

export const canBack = (h: NavHistory): boolean => h.index > 0;
export const canForward = (h: NavHistory): boolean => h.index < h.entries.length - 1;
export const back = (h: NavHistory): NavHistory => (canBack(h) ? { ...h, index: h.index - 1 } : h);
export const forward = (h: NavHistory): NavHistory => (canForward(h) ? { ...h, index: h.index + 1 } : h);
export const currentEntry = (h: NavHistory): NavEntry => h.entries[h.index] as NavEntry;

/** Drops the entries that no longer exist (a deleted project) so back never lands on a dead view. */
export function prune(h: NavHistory, exists: (section: string) => boolean): NavHistory {
  const keep = h.entries.map((e, i) => ({ e, i })).filter(({ e }) => exists(e.section));
  if (keep.length === 0) return startHistory({ section: "today" });
  if (keep.length === h.entries.length) return h;
  const entries = keep.map(({ e }) => e);
  const at = keep.findIndex(({ i }) => i >= h.index);
  return { entries, index: at === -1 ? entries.length - 1 : at };
}
