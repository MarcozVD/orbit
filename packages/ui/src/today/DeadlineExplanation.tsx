import { Scale } from "lucide-react";
import type { Calculation, ExclusionReason } from "@orbit/shared";
import { countedRange, groupExceptions, longDate } from "./format";

const REASON: Record<ExclusionReason, string> = {
  weekend: "Fin de semana",
  holiday: "Festivo",
  judicial_recess: "Vacancia judicial",
};

export function DeadlineSummary({ calc, labels }: { calc: Calculation; labels: { due: string; counted: string; from: string } }) {
  const { request, result } = calc;
  const range = countedRange(result, request.unit);
  return (
    <section className="rounded-control bg-brand-soft p-3 text-brand">
      <div className="label-mono mb-1 !text-brand">{labels.due}</div>
      <div className="font-mono text-[15px] font-medium">{longDate(result.due_date)}</div>
      <p className="mt-1 text-[13px]">
        {range ? <>{labels.counted} ({result.counted_days.length}) · {range}</> : <>{labels.from} {longDate(request.start_date)}</>}
      </p>
    </section>
  );
}

/** Cálculo explicado del vencimiento: norma, días contados y excluidos con su razón (L8.2). */
export function DeadlineExplanation({ calc, detailsOnly = false }: { calc: Calculation; detailsOnly?: boolean }) {
  const { request, result } = calc;
  const range = countedRange(result, request.unit);
  return (
    <div className="flex flex-col gap-5">
      <section>
        <div className="label-mono mb-2 flex items-center gap-1.5">
          <Scale className="size-3.5" /> Norma
        </div>
        <p className="rounded-control bg-surface-2 p-3 font-mono text-[13px] leading-relaxed">
          {result.rule.norm} · {result.rule.name}
        </p>
      </section>

      <section>
        <div className="label-mono mb-2">Cómo se contó</div>
        <p className="text-sm leading-relaxed">{result.explanation_es}</p>
        <p className="mt-1 font-mono text-[13px] text-muted-foreground">Desde: {longDate(request.start_date)}</p>
      </section>

      {!detailsOnly && <section>
        <div className="label-mono mb-2">Días contados ({result.counted_days.length})</div>
        <p className="rounded-control bg-ok-soft px-3 py-2 font-mono text-[13px] text-ok">
          {range ?? `Desde ${longDate(request.start_date)} · Vence ${longDate(result.due_date)}`}
        </p>
      </section>}

      <section>
        <div className="label-mono mb-2">Excepciones ({result.excluded_days.length})</div>
        {result.excluded_days.length === 0 ? (
          <p className="text-sm text-muted-foreground">Sin excepciones.</p>
        ) : (
          <ul className="flex flex-col gap-1.5">
            {groupExceptions(result.excluded_days).map((d) => (
              <li key={d.date} className="rounded-control bg-muted px-3 py-2">
                <div className="font-mono text-[13px]">
                  {d.date === d.end ? longDate(d.date) : `Del ${longDate(d.date)} al ${longDate(d.end)}`}
                </div>
                <div className="mt-0.5 text-[13px] text-muted-foreground">
                  {REASON[d.reason]}{d.reason !== "weekend" && `: ${d.label}`}
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>

      {!detailsOnly && <section className="rounded-control bg-brand-soft p-3">
        <div className="label-mono mb-1 !text-brand">Vence</div>
        <div className="font-mono text-[15px] font-medium text-brand">{longDate(result.due_date)}</div>
      </section>}
    </div>
  );
}
