/**
 * Ids that appear after the first load, for the "new deadline" beam (T27). The first call only
 * remembers what is there (nothing is new on opening the app); later calls return what was not
 * seen before. Pure: the caller keeps the `seen` set.
 */
export function newIds(seen: Set<string> | null, current: string[]): { seen: Set<string>; fresh: string[] } {
  if (seen === null) return { seen: new Set(current), fresh: [] };
  const fresh = current.filter((id) => !seen.has(id));
  return { seen: new Set([...seen, ...current]), fresh };
}
