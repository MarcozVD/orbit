import { Scale } from "lucide-react";
import type { DeadlineCalculation } from "../types";
import { longDate } from "./format";

/** Cálculo explicado del vencimiento: norma, días contados y excluidos con su razón (L8.2). */
export function DeadlineExplanation({ calc }: { calc: DeadlineCalculation }) {
  return (
    <div className="flex flex-col gap-5">
      <section>
        <div className="label-mono mb-2 flex items-center gap-1.5">
          <Scale className="size-3.5" /> Norma
        </div>
        <p className="rounded-control bg-surface-2 p-3 font-mono text-[13px] leading-relaxed">{calc.norm}</p>
      </section>

      <section>
        <div className="label-mono mb-2">Desde cuándo corre</div>
        <p className="text-sm leading-relaxed">{calc.startRule}</p>
        <p className="mt-1 font-mono text-[13px] text-muted-foreground">{longDate(calc.startDate)}</p>
      </section>

      <section>
        <div className="label-mono mb-2">Días contados ({calc.countedDays.length})</div>
        <ol className="flex flex-col gap-1.5">
          {calc.countedDays.map((d, i) => (
            <li key={d} className="flex items-center gap-3 rounded-control bg-ok-soft px-3 py-2 font-mono text-[13px]">
              <span className="flex size-5 items-center justify-center rounded-full bg-ok text-[11px] text-background">{i + 1}</span>
              <span className="text-ok">{longDate(d)}</span>
            </li>
          ))}
        </ol>
      </section>

      <section>
        <div className="label-mono mb-2">Días excluidos ({calc.excludedDays.length})</div>
        {calc.excludedDays.length === 0 ? (
          <p className="text-sm text-muted-foreground">Ningún día excluido.</p>
        ) : (
          <ul className="flex flex-col gap-1.5">
            {calc.excludedDays.map((d) => (
              <li key={d.date} className="rounded-control bg-muted px-3 py-2">
                <div className="font-mono text-[13px]">{longDate(d.date)}</div>
                <div className="mt-0.5 text-[13px] text-muted-foreground">{d.reason}</div>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className="rounded-control bg-accent-soft p-3">
        <div className="label-mono mb-1 !text-accent">Vence</div>
        <div className="font-mono text-[15px] font-medium text-accent">{longDate(calc.resultDate)}</div>
      </section>
    </div>
  );
}
