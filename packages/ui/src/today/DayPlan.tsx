import { Check, MoveRight, X } from "lucide-react";
import { Badge } from "@/ui/badge";
import { Button } from "@/ui/button";
import { cn } from "../lib/utils";
import type { PlanBlock } from "../types";

export interface DayPlanProps {
  compact?: boolean;
  blocks: PlanBlock[];
  onAccept: (id: string) => void;
  onMove: (id: string) => void;
  onDismiss: (id: string) => void;
}

export function DayPlan({ blocks, onAccept, onMove, onDismiss, compact = false }: DayPlanProps) {
  const visible = blocks.filter((b) => b.status !== "dismissed");
  if (visible.length === 0) {
    return <p className="rounded-card bg-surface p-5 text-sm text-muted-foreground">No hay bloques sugeridos. Tu día está libre de vencimientos cercanos.</p>;
  }
  return (
    <ul className="flex flex-col gap-3" data-day-plan>
      {visible.map((b) => (
        <li
          key={b.id}
          className={cn("rounded-card border border-border bg-surface", compact ? "flex flex-wrap items-center gap-x-3 gap-y-1 px-2 py-1.5" : "p-2.5", b.status === "accepted" && "ring-1 ring-ok/40")}
        >
          <div className="flex items-center justify-between gap-2">
            <span className="font-mono text-[13px] font-medium">
              {b.start}–{b.end}
            </span>
            {b.status === "accepted" ? <Badge variant="ok">Aceptado</Badge> : <Badge variant="accent">Sugerido</Badge>}
          </div>
          <p className={cn("font-medium", compact ? "min-w-0 flex-1 break-words text-sm" : "mt-1.5 text-[15px]")}>{b.title}</p>
          {b.context && <p className={cn("text-sm text-muted-foreground", compact && "w-full")}>{b.context}</p>}
          {b.status === "suggested" && (
            <div className={cn("flex flex-wrap gap-2", !compact && "mt-3")}>
              <Button size="sm" onClick={() => onAccept(b.id)}>
                <Check /> Aceptar
              </Button>
              <Button size="sm" variant="outline" onClick={() => onMove(b.id)}>
                <MoveRight /> Mover
              </Button>
              <Button size="sm" variant="ghost" onClick={() => onDismiss(b.id)}>
                <X /> Descartar
              </Button>
            </div>
          )}
        </li>
      ))}
    </ul>
  );
}
