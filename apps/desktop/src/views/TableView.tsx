/**
 * Tabla (T50 Q28): the items of a space or project with their fields in columns, sortable by header
 * and filtered by words. Clicking a row opens the item sheet.
 */
import { useMemo, useState } from "react";
import { ArrowDown, ArrowUp, Search } from "lucide-react";
import type { Item } from "@orbit/shared";
import { Input, Table, TableBody, TableCell, TableHead, TableHeader, TableRow, cn } from "@orbit/ui";
import { NewItemAction, useBoard } from "../board/BoardContext.tsx";
import { EmptyBlock } from "../components/States.tsx";
import { useOrbit } from "../data/OrbitProvider.tsx";
import { t, tDynamic } from "../i18n.ts";
import { dueLabel } from "../lib/dates.ts";
import { filterItems, sortItems, type SortDir, type SortKey } from "./table-timeline.ts";

const COLUMNS: { key: SortKey; label: string; className?: string }[] = [
  { key: "title", label: "Nombre" },
  { key: "status", label: "Estado", className: "w-[130px]" },
  { key: "priority", label: "Prioridad", className: "w-[110px]" },
  { key: "due_date", label: "Vence", className: "w-[150px]" },
  { key: "updated_at", label: "Último cambio", className: "w-[130px]" },
];

export function TableView({ spaceId, projectId, onOpenItem }: { spaceId: string | null; projectId: string | null; onOpenItem: (item: Item) => void }) {
  const { items, projects, profile, today } = useOrbit();
  const { selectedId } = useBoard();
  const [sort, setSort] = useState<{ key: SortKey; dir: SortDir }>({ key: "due_date", dir: "asc" });
  const [query, setQuery] = useState("");
  const projectName = useMemo(() => new Map(projects.map((p) => [p.id, p.name])), [projects]);
  const rows = useMemo(() => {
    const scoped = items.filter((i) => i.kind !== "time_block" && (!spaceId || i.space_id === spaceId) && (!projectId || i.project_id === projectId));
    return sortItems(filterItems(scoped, query), sort.key, sort.dir);
  }, [items, spaceId, projectId, query, sort]);
  const word = profile?.vocabulary.project ?? "proyecto";

  const toggle = (key: SortKey) => setSort((s) => (s.key === key ? { key, dir: s.dir === "asc" ? "desc" : "asc" } : { key, dir: "asc" }));

  return (
    <div className="flex flex-col gap-3" data-testid="table-view">
      <label className="relative w-full max-w-sm">
        <span className="sr-only">Filtrar</span>
        <Search className="pointer-events-none absolute left-2.5 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden />
        <Input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Filtrar por palabras…" className="pl-8" />
      </label>
      {rows.length === 0 ? (
        <EmptyBlock
          title={t(query ? "state.empty.search.title" : "state.empty.items.title")}
          body={t(query ? "state.empty.search.body" : "state.empty.items.body")}
          action={query ? undefined : <NewItemAction defaults={{ spaceId, projectId }} />}
        />
      ) : (
        <div className="panel overflow-hidden p-0">
          <Table>
            <TableHeader>
              <TableRow>
                {COLUMNS.map((c) => (
                  <TableHead key={c.key} className={c.className} aria-sort={sort.key === c.key ? (sort.dir === "asc" ? "ascending" : "descending") : "none"}>
                    <button type="button" onClick={() => toggle(c.key)} className="inline-flex cursor-pointer items-center gap-1 rounded-field px-1 py-0.5 hover:bg-muted">
                      {c.key === "title" && !projectId ? `Nombre · ${word}` : c.label}
                      {sort.key === c.key ? sort.dir === "asc" ? <ArrowUp className="size-3" /> : <ArrowDown className="size-3" /> : null}
                    </button>
                  </TableHead>
                ))}
              </TableRow>
            </TableHeader>
            <TableBody>
              {rows.map((item) => (
                <TableRow
                  key={item.id}
                  data-item-id={item.id}
                  tabIndex={0}
                  aria-selected={selectedId === item.id}
                  onClick={() => onOpenItem(item)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" || e.key === " ") {
                      e.preventDefault();
                      onOpenItem(item);
                    }
                  }}
                  className={cn("cursor-pointer", selectedId === item.id && "bg-muted")}
                >
                  <TableCell className="max-w-0">
                    <span className="block truncate text-[13px] font-medium">{item.title}</span>
                    {!projectId && item.project_id ? <span className="block truncate text-xs text-muted-foreground">{projectName.get(item.project_id)}</span> : null}
                  </TableCell>
                  <TableCell className="text-[13px]">{tDynamic("status", item.status)}</TableCell>
                  <TableCell className="text-[13px]">{tDynamic("priority", item.priority)}</TableCell>
                  <TableCell className="text-[13px]">{item.due_date ? dueLabel(item.due_date, today) : <span className="text-muted-foreground">Sin fecha</span>}</TableCell>
                  <TableCell className="text-[13px] tabular-nums text-muted-foreground">{item.updated_at.slice(0, 10)}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      )}
    </div>
  );
}
