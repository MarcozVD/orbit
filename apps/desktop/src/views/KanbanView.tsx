import { useEffect, useMemo, useState } from "react";
import { DndContext, DragOverlay, PointerSensor, useDraggable, useDroppable, useSensor, useSensors, type DragEndEvent, type DragStartEvent } from "@dnd-kit/core";
import type { Item, ItemStatus } from "@orbit/shared";
import { GetStartedButton, cn, useToast } from "@orbit/ui";
import { EmptyBlock, ViewHeader } from "../components/States.tsx";
import { ItemCard } from "../components/ItemCard.tsx";
import { SpaceChips } from "../components/SpaceChips.tsx";
import { useBoard } from "../board/BoardContext.tsx";
import { useOrbit } from "../data/OrbitProvider.tsx";
import { groupByColumn } from "../lib/board.ts";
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
      className={cn("cursor-grab touch-none active:cursor-grabbing", isDragging && "opacity-40")}
    >
      <ItemCard item={item} today={today} projectName={projectName} selected={selected} />
    </div>
  );
}

const BAR: Record<ItemStatus, string> = { backlog: "bg-muted-foreground", todo: "bg-accent", in_progress: "bg-warn", blocked: "bg-danger", done: "bg-ok", cancelled: "bg-muted-foreground" };

/** A column as in the reference board: a colour bar, the name, a count and the cards below. */
function Lane({ status, title, count, children }: { status: ItemStatus; title: string; count: number; children: React.ReactNode }) {
  const { setNodeRef, isOver } = useDroppable({ id: status });
  return (
    <section
      ref={setNodeRef}
      aria-label={title}
      className={cn("flex min-h-[240px] min-w-[240px] flex-1 flex-col rounded-card border border-border bg-background p-2.5 transition-colors", isOver && "border-accent bg-accent-soft")}
    >
      <h2 className="mb-3 flex items-center gap-2 px-1 text-sm font-semibold">
        <span className={cn("h-4 w-1 rounded-full", BAR[status])} aria-hidden />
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
      () => toast(t("toast.moved")),
      () => toast(t("toast.failed"), "error"),
    );
  };

  return (
    <div className="flex min-h-0 flex-col">
      <ViewHeader
        title={space.name}
        actions={
          <GetStartedButton variant="accent" size="sm" onClick={() => onOpenItem(null, { spaceId: space.id })}>
            {t("action.create")}
          </GetStartedButton>
        }
      />
      {spaceId === null ? <SpaceChips spaces={spaces} value={space.id} onChange={setSelected} /> : null}
      <DndContext sensors={sensors} onDragStart={onDragStart} onDragEnd={onDragEnd} onDragCancel={() => setDragging(null)}>
        <div className="flex gap-3 overflow-x-auto pb-2">
          {lanes.map(({ column, items: laneItems }) => (
            <Lane key={column.id} status={column.status} title={column.title} count={laneItems.length}>
              {laneItems.length === 0 ? <p className="rounded-control border border-dashed border-border p-4 text-center text-sm text-muted-foreground">{t("board.empty")}</p> : null}
              {laneItems.map((item) => (
                <DraggableCard
                  key={item.id}
                  item={item}
                  today={today}
                  projectName={item.project_id ? projectName.get(item.project_id) : undefined}
                  onOpen={() => onOpenItem(item)}
                  selected={selectedId === item.id}
                />
              ))}
            </Lane>
          ))}
        </div>
        <DragOverlay>{dragging ? <ItemCard item={dragging} today={today} className="shadow-lg" /> : null}</DragOverlay>
      </DndContext>
    </div>
  );
}
