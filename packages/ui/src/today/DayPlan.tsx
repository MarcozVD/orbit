import { Check, MoveRight, X } from "lucide-react";
import { Badge } from "../components/badge";
import { Button } from "../components/button";
import { cn } from "../lib/utils";
import type { PlanBlock } from "../types";

export interface DayPlanProps {
  blocks: PlanBlock[];
  onAccept: (id: string) => void;
  onMove: (id: string) => void;
  onDismiss: (id: string) => void;
}

export function DayPlan({ blocks, onAccept, onMove, onDismiss }: DayPlanProps) {
  const visible = blocks.filter((b) => b.status !== "dismissed");
  if (visible.length === 0) {
    return <p className="rounded-card bg-surface p-5 text-sm text-muted-foreground">No hay bloques sugeridos. Tu día está libre de vencimientos cercanos.</p>;
  }
  return (
    <ul className="flex flex-col gap-3" data-day-plan>
      {visible.map((b) => (
        <li
          key={b.id}
          className={cn("rounded-card border border-border bg-surface p-2.5", b.status === "accepted" && "ring-1 ring-ok/40")}
        >
          <div className="flex items-center justify-between gap-2">
            <span className="font-mono text-[13px] font-medium">
              {b.start}–{b.end}
            </span>
            {b.status === "accepted" ? <Badge tone="ok">Aceptado</Badge> : <Badge tone="accent">Sugerido</Badge>}
          </div>
          <p className="mt-1.5 text-[15px] font-medium">{b.title}</p>
          <p className="text-sm text-muted-foreground">{b.context}</p>
          {b.status === "suggested" && (
            <div className="mt-3 flex flex-wrap gap-2">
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
