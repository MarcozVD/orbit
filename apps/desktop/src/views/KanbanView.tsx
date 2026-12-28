import { useEffect, useMemo, useState } from "react";
import { DndContext, DragOverlay, PointerSensor, useDraggable, useDroppable, useSensor, useSensors, type DragEndEvent, type DragStartEvent } from "@dnd-kit/core";
import type { Item, ItemStatus } from "@orbit/shared";
import { cn, useToast } from "@orbit/ui";
import { EmptyBlock, ViewHeader } from "../components/States.tsx";
import { ItemCard } from "../components/ItemCard.tsx";
import { SpaceChips } from "../components/SpaceChips.tsx";
import { NewItemAction, useBoard } from "../board/BoardContext.tsx";
import { useOrbit } from "../data/OrbitProvider.tsx";
import { groupByColumn } from "../lib/board.ts";
import { nudgeManual } from "../shell/nudge.ts";
import { t } from "../i18n.ts";

interface Props {
  spaceId: string | null;
  /** Only this project's items. */
  projectId?: string | null;
  onOpenItem: (item: Item | null, defaults?: { spaceId?: string | null }) => void;
}

function DraggableCard({ item, today, projectName, onOpen, selected }: { item: Item; today: string; projectName?: string; onOpen: () => void; selected: boolean }) {
  const { attributes, listeners, setNodeRef, isDragging } = useDraggable({ id: item.id });
  return (
    <div
      ref={setNodeRef}
      {...attributes}
      {...listeners}
      onClick={onOpen}
      // Tab reaches each card; Enter or Space opens its sheet.
      onKeyDown={(event) => {
        if (event.key === "Enter" || event.key === " ") {
          event.preventDefault();
          onOpen();
        }
      }}
      aria-label={item.title}
      className={cn("cursor-grab rounded-card touch-none active:cursor-grabbing", isDragging && "opacity-40")}
    >
      <ItemCard item={item} today={today} projectName={projectName} selected={selected} />
    </div>
  );
}

const DOT: Record<ItemStatus, string> = { backlog: "bg-muted-foreground", todo: "bg-foreground", in_progress: "bg-warn", blocked: "bg-danger", done: "bg-ok", cancelled: "bg-muted-foreground" };

const LANE_LIMIT = 5;

/** A column: a status dot, the name, a count and the cards below; the lane is pressed in, the cards sit on it (T42 Q2). */
function Lane({ status, title, count, children }: { status: ItemStatus; title: string; count: number; children: React.ReactNode }) {
  const { setNodeRef, isOver } = useDroppable({ id: status });
  return (
    <section
      ref={setNodeRef}
      aria-label={title}
      className={cn("flex min-h-[240px] min-w-[240px] flex-1 flex-col rounded-card border border-border bg-surface-2 p-2.5 relief-inset transition-colors", isOver && "border-foreground/30 bg-muted")}
    >
      <h2 className="mb-3 flex items-center gap-2 px-1 text-[13px] font-medium">
        <span className={cn("size-1.5 rounded-full", DOT[status])} aria-hidden />
        <span className="min-w-0 flex-1 truncate">{title}</span>
        <span className="rounded-field border border-border bg-surface px-1.5 text-xs font-medium text-muted-foreground">{count}</span>
      </h2>
      <div className="flex flex-1 flex-col gap-2.5">{children}</div>
    </section>
  );
}

export function KanbanView({ spaceId, projectId = null, onOpenItem }: Props) {
  const { spaces, items, projects, today, moveItem } = useOrbit();
  const toast = useToast();
  const { selectedId } = useBoard();
  const [selected, setSelected] = useState<string | null>(spaceId);
  const [dragging, setDragging] = useState<Item | null>(null);
  // T50: at most five cards per column; the rest one click away. The selected card always shows.
  const [openLanes, setOpenLanes] = useState<Record<string, boolean>>({});
  const visible = (lane: string, list: Item[]) =>
    openLanes[lane] || list.length <= LANE_LIMIT ? list : list.filter((item, i) => i < LANE_LIMIT || item.id === selectedId);
  const sensors = useSensors(useSensor(PointerSensor, { activationConstraint: { distance: 6 } }));

  useEffect(() => setSelected(spaceId), [spaceId]);

  const space = spaces.find((s) => s.id === selected) ?? spaces[0] ?? null;
  const projectName = useMemo(() => new Map(projects.map((p) => [p.id, p.name])), [projects]);
  const lanes = useMemo(
    () => (space ? groupByColumn(space.columns, items.filter((i) => i.space_id === space.id && (!projectId || i.project_id === projectId))) : []),
    [space, items, projectId],
  );

  if (!space) return <EmptyBlock title={t("board.nospace")} body={t("state.empty.items.body")} />;

  const onDragStart = (e: DragStartEvent) => setDragging(items.find((i) => i.id === e.active.id) ?? null);
  const onDragEnd = (e: DragEndEvent) => {
    setDragging(null);
    const item = items.find((i) => i.id === e.active.id);
    const target = e.over?.id as ItemStatus | undefined;
    if (!item || !target || item.status === target) return;
    moveItem(item.id, target).then(
      () => {
        toast(t("toast.moved"));
        nudgeManual("move");
      },
      () => toast(t("toast.failed"), "error"),
    );
  };

  return (
    <div className="flex min-h-0 flex-col">
      <ViewHeader title={space.name} />
      {spaceId === null ? <SpaceChips spaces={spaces} value={space.id} onChange={setSelected} /> : null}
      {lanes.every((lane) => lane.items.length === 0) && (
        <EmptyBlock title={t("state.empty.items.title")} body={t("state.empty.items.body")} action={<NewItemAction defaults={{ spaceId: space.id, projectId }} />} />
      )}
      <DndContext sensors={sensors} onDragStart={onDragStart} onDragEnd={onDragEnd} onDragCancel={() => setDragging(null)}>
        <div className="flex gap-3 overflow-x-auto pb-2">
          {lanes.map(({ column, items: laneItems }) => (
            <Lane key={column.id} status={column.status} title={column.title} count={laneItems.length}>
              {laneItems.length === 0 ? <p className="rounded-control border border-dashed border-border p-4 text-center text-sm text-muted-foreground">{t(dragging ? "board.drop" : "board.empty")}</p> : null}
              {visible(column.id, laneItems).map((item) => (
                <DraggableCard
                  key={item.id}
                  item={item}
                  today={today}
                  projectName={item.project_id ? projectName.get(item.project_id) : undefined}
                  onOpen={() => onOpenItem(item)}
                  selected={selectedId === item.id}
                />
              ))}
              {laneItems.length > LANE_LIMIT ? (
                <button
                  type="button"
                  onClick={() => setOpenLanes((prev) => ({ ...prev, [column.id]: !prev[column.id] }))}
                  className="cursor-pointer rounded-control border border-dashed border-border px-3 py-2 text-[13px] text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
                  aria-expanded={Boolean(openLanes[column.id])}
                >
                  {openLanes[column.id] ? t("board.showLess") : t("board.showMore").replace("{n}", String(laneItems.length - LANE_LIMIT))}
                </button>
              ) : null}
            </Lane>
          ))}
        </div>
        <DragOverlay>{dragging ? <ItemCard item={dragging} today={today} className="shadow-lg" /> : null}</DragOverlay>
      </DndContext>
    </div>
  );
}
