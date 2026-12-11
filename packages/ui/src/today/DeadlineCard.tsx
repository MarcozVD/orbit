import { useState } from "react";
import { Calculator } from "lucide-react";
import type { Calculation } from "@orbit/shared";
import { Badge } from "@/ui/badge";
import { Button } from "@/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from "@/ui/dialog";
import type { Deadline } from "../types";
import { DeadlineExplanation } from "./DeadlineExplanation";

const toneByUrgency = { today: "danger", soon: "warn", later: "neutral" } as const;

export interface DeadlineCardProps {
  deadline: Deadline;
  /** Marks the card as the shared selection. */
  selected?: boolean;
  onSelect?: () => void;
  /** Fetches the real explanation when the card has none yet (`GET /api/items/:id`). */
  loadCalculation?: (itemId: string) => Promise<Calculation | null>;
}

type CalcState = { kind: "idle" } | { kind: "loading" } | { kind: "error" } | { kind: "ready"; calc: Calculation | null };

export function DeadlineCard({ deadline, selected, onSelect, loadCalculation }: DeadlineCardProps) {
  const [state, setState] = useState<CalcState>(
    deadline.calculation !== undefined ? { kind: "ready", calc: deadline.calculation } : { kind: "idle" },
  );
  const load = () => {
    if (!loadCalculation || state.kind === "ready" || state.kind === "loading") return;
    setState({ kind: "loading" });
    loadCalculation(deadline.id).then(
      (calc) => setState({ kind: "ready", calc }),
      () => setState({ kind: "error" }),
    );
  };
  const card = (
    <article className={`rounded-control border bg-surface-2 p-3 relief transition-colors ${selected ? "border-foreground/40" : "border-border"}`} data-deadline-card data-item-id={deadline.id} data-reveal onClick={onSelect}>
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <h3 className="line-clamp-2 text-[13px] font-medium leading-snug">
            {/* The title is the keyboard way in (T50, Tab + Enter); the whole card stays clickable. */}
            {onSelect ? (
              <button
                type="button"
                className="cursor-pointer rounded-field text-left"
                aria-pressed={selected}
                onClick={(event) => {
                  event.stopPropagation();
                  onSelect();
                }}
              >
                {deadline.title}
              </button>
            ) : (
              deadline.title
            )}
          </h3>
          <p className="mt-0.5 truncate text-xs text-muted-foreground">{deadline.matterName}</p>
        </div>
        <Badge variant={toneByUrgency[deadline.urgency]} className="shrink-0">
          {deadline.dueLabel}
        </Badge>
      </div>
      {deadline.norm ? <p className="mt-2 font-mono text-xs text-muted-foreground">{deadline.norm}</p> : null}
      <div className="mt-2 flex items-center justify-between">
        <span />
        <Dialog onOpenChange={(open: boolean) => open && load()}>
          <DialogTrigger render={<Button variant="soft" size="sm" />}>
            <Calculator /> Ver cálculo
          </DialogTrigger>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>Cómo se calculó</DialogTitle>
              <DialogDescription>{`${deadline.title} · ${deadline.matterName}`}</DialogDescription>
            </DialogHeader>
            {state.kind === "ready" && state.calc ? (
              <DeadlineExplanation calc={state.calc} />
            ) : state.kind === "ready" || state.kind === "idle" ? (
              <p className="text-sm text-muted-foreground">Este vencimiento aún no tiene un cálculo guardado.</p>
            ) : state.kind === "loading" ? (
              <p className="animate-pulse text-sm text-muted-foreground" aria-busy="true">Cargando el cálculo…</p>
            ) : (
              <p role="alert" className="text-sm text-danger">
                No pudimos cargar el cálculo.{" "}
                <button type="button" className="cursor-pointer underline" onClick={() => setState({ kind: "idle" }) }>
                  Reintentar
                </button>
              </p>
            )}
          </DialogContent>
        </Dialog>
      </div>
    </article>
  );
  return card;
}
