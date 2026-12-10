import type { BoardColumn, Item } from "@orbit/shared";

export interface BoardLane {
  column: BoardColumn;
  items: Item[];
}

/** Columns by `order`, each with the items whose status the column holds. Items in no column are left out. */
export function groupByColumn(columns: BoardColumn[], items: Item[]): BoardLane[] {
  return [...columns]
    .sort((a, b) => a.order - b.order)
    .map((column) => ({ column, items: items.filter((i) => i.status === column.status) }));
}

/** Columns whose status is "done", used to tell if a card counts as finished. */
export function isDone(item: Item): boolean {
  return item.status === "done";
}
