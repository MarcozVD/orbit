/** A polling response allocates new objects even when the stored records are unchanged. */
export function reuseUnchanged<T extends { id: string }>(previous: T[], incoming: T[]): T[] {
  const previousById = new Map(previous.map((record) => [record.id, record]));
  const next = incoming.map((record) => {
    const old = previousById.get(record.id);
    return old && JSON.stringify(old) === JSON.stringify(record) ? old : record;
  });
  if (next.length === previous.length && next.every((record, index) => record === previous[index])) {
    return previous;
  }
  return next;
}
