import { BorderBeam } from "border-beam";
import { Calculator } from "lucide-react";
import { Badge } from "../components/badge";
import { Button } from "../components/button";
import { Dialog, DialogContent, DialogTrigger } from "../components/dialog";
import type { Deadline } from "../types";
import { DeadlineExplanation } from "./DeadlineExplanation";

const toneByUrgency = { today: "danger", soon: "warn", later: "neutral" } as const;

export function DeadlineCard({ deadline, dark }: { deadline: Deadline; dark: boolean }) {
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
        <Dialog>
          <DialogTrigger asChild>
            <Button variant="soft" size="sm">
              <Calculator /> Ver cálculo
            </Button>
          </DialogTrigger>
          <DialogContent title="Cómo se calculó" description={`${deadline.title} · ${deadline.matterName}`}>
            <DeadlineExplanation calc={deadline.calculation} />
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
