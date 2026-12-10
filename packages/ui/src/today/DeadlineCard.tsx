import { useState } from "react";
import { BorderBeam } from "border-beam";
import { Calculator } from "lucide-react";
import type { Calculation } from "@orbit/shared";
import { Badge } from "../components/badge";
import { Button } from "../components/button";
import { Dialog, DialogContent, DialogTrigger } from "../components/dialog";
import type { Deadline } from "../types";
import { DeadlineExplanation } from "./DeadlineExplanation";

const toneByUrgency = { today: "danger", soon: "warn", later: "neutral" } as const;

export interface DeadlineCardProps {
  deadline: Deadline;
  dark: boolean;
  /** Fetches the real explanation when the card has none yet (`GET /api/items/:id`). */
  loadCalculation?: (itemId: string) => Promise<Calculation | null>;
}

type CalcState = { kind: "idle" } | { kind: "loading" } | { kind: "error" } | { kind: "ready"; calc: Calculation | null };

export function DeadlineCard({ deadline, dark, loadCalculation }: DeadlineCardProps) {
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
    <article className="rounded-card bg-surface p-5" data-deadline-card>
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <h3 className="truncate text-[15px] font-semibold">{deadline.title}</h3>
          <p className="mt-0.5 truncate text-sm text-muted-foreground">{deadline.matterName}</p>
        </div>
        <Badge tone={toneByUrgency[deadline.urgency]} className="shrink-0">
          {deadline.dueLabel}
        </Badge>
      </div>
      <p className="mt-3 font-mono text-xs text-muted-foreground">{deadline.norm}</p>
      <div className="mt-4 flex items-center justify-between">
        {deadline.isNew ? <Badge tone="accent">Recién creado</Badge> : <span />}
        <Dialog onOpenChange={(open) => open && load()}>
          <DialogTrigger asChild>
            <Button variant="soft" size="sm">
              <Calculator /> Ver cálculo
            </Button>
          </DialogTrigger>
          <DialogContent title="Cómo se calculó" description={`${deadline.title} · ${deadline.matterName}`}>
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
  if (!deadline.isNew) return card;
  return (
    <BorderBeam colorVariant="ocean" theme={dark ? "dark" : "light"} size="md">
      {card}
    </BorderBeam>
  );
}
