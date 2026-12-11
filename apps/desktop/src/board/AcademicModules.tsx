import { useState } from "react";
import { Badge, Button, Input } from "@orbit/ui";
import { EmptyBlock } from "../components/States.tsx";
import { useOrbit } from "../data/OrbitProvider.tsx";
import { clockOf, dayOf } from "../lib/dates.ts";
import { studyLoad, upcomingStudyBlocks, weightedGrades } from "../lib/trade-engines.ts";
import { TradeItemLink } from "./TradeModules.tsx";

const number = (text: string) => text.trim() === "" ? Number.NaN : Number(text.replace(",", "."));
const decimal = new Intl.NumberFormat("es-CO", { maximumFractionDigits: 4 });
const duration = (minutes: number) => `${Math.floor(minutes / 60)} h ${minutes % 60} min`;

function GradeInput({ label, value, onChange }: { label: string; value: string; onChange: (value: string) => void }) {
  return <label className="flex min-w-0 flex-col gap-1 text-xs">
    {label}
    <Input inputMode="decimal" value={value} onChange={(event) => onChange(event.target.value)} />
  </label>;
}

export function RequiredGradeModule() {
  const [grades, setGrades] = useState([{ id: 0, grade: "", weight: "" }]);
  const [nextId, setNextId] = useState(1);
  const [maximum, setMaximum] = useState("");
  const [target, setTarget] = useState("");
  const [remaining, setRemaining] = useState("");
  const [outcome, setOutcome] = useState<ReturnType<typeof weightedGrades> | undefined>();
  function edit(id: number, key: "grade" | "weight", value: string) {
    setOutcome(undefined);
    setGrades((rows) => rows.map((row) => row.id === id ? { ...row, [key]: value } : row));
  }
  return (
    <form className="space-y-3" onSubmit={(event) => {
      event.preventDefault();
      setOutcome(weightedGrades(grades.map(({ grade, weight }) => ({ grade: number(grade), weight: number(weight) })), number(remaining), number(target), number(maximum)));
    }}>
      <div className="grid grid-cols-2 gap-2">
        <GradeInput label="Nota máxima" value={maximum} onChange={(value) => { setOutcome(undefined); setMaximum(value); }} />
        <GradeInput label="Nota para aprobar" value={target} onChange={(value) => { setOutcome(undefined); setTarget(value); }} />
      </div>
      {grades.map((row, index) => (
        <fieldset key={row.id} className="grid grid-cols-2 gap-2 border-t border-border pt-2">
          <legend className="pr-2 text-xs font-medium">Evaluación {index + 1}</legend>
          <GradeInput label="Nota obtenida" value={row.grade} onChange={(value) => edit(row.id, "grade", value)} />
          <GradeInput label="Peso (%)" value={row.weight} onChange={(value) => edit(row.id, "weight", value)} />
          {grades.length > 1 ? <Button type="button" variant="ghost" size="sm" onClick={() => { setOutcome(undefined); setGrades((rows) => rows.filter(({ id }) => id !== row.id)); }}>Quitar evaluación {index + 1}</Button> : null}
        </fieldset>
      ))}
      <Button type="button" variant="outline" size="sm" onClick={() => {
        setOutcome(undefined);
        setGrades((rows) => [...rows, { id: nextId, grade: "", weight: "" }]);
        setNextId((id) => id + 1);
      }}>Añadir evaluación</Button>
      <GradeInput label="Peso que falta por evaluar (%)" value={remaining} onChange={(value) => { setOutcome(undefined); setRemaining(value); }} />
      <Button type="submit" variant="accent" size="sm">Calcular</Button>
      <div aria-live="polite">
        {outcome === null ? <p className="text-sm text-danger">Completa la escala y las notas. Los pesos deben sumar 100 % y las notas estar dentro de la escala.</p> : null}
        {outcome ? <div className="space-y-1 border-t border-border pt-2">
          <p className="text-sm">Promedio de lo evaluado <strong>{decimal.format(outcome.average)}</strong></p>
          <p className="text-sm">Acumulado en la nota final <strong>{decimal.format(outcome.points)}</strong></p>
          <p className="text-sm font-semibold">{outcome.possible
            ? outcome.required ? `Necesitas aproximadamente ${decimal.format(outcome.required)} en lo que falta` : "Ya alcanzaste la nota objetivo"
            : "La nota objetivo queda fuera del alcance con estos pesos"}</p>
          <p className="text-xs text-muted-foreground">Acumulado = suma de cada nota por su peso. Nota necesaria = (objetivo − acumulado) ÷ peso pendiente. Usa la escala y el redondeo de tu curso.</p>
        </div> : null}
      </div>
    </form>
  );
}

export function StudyLoadModule() {
  const { items, today } = useOrbit();
  const [offset, setOffset] = useState(0);
  const week = studyLoad(items, today, offset);
  return (
    <div className="space-y-2">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-sm font-medium">{week[0]?.date} – {week.at(-1)?.date}</p>
        <div className="flex flex-wrap gap-1">
          <Button variant="outline" size="sm" onClick={() => setOffset(offset - 1)}>Anterior</Button>
          <Button variant="outline" size="sm" disabled={!offset} onClick={() => setOffset(0)}>Esta semana</Button>
          <Button variant="outline" size="sm" onClick={() => setOffset(offset + 1)}>Siguiente</Button>
        </div>
      </div>
      <ul>
        {week.map((day) => (
          <li key={day.date} className="border-b border-border py-2">
            <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1 text-sm">
              <time className="font-medium" dateTime={day.date}>{day.date}</time>
              <span>{duration(day.scheduledMinutes)} en agenda</span>
              {day.due.length ? <span>{day.due.length} entregas · {duration(day.estimatedMinutes)} estimadas</span> : null}
              {day.missingEstimate ? <span className="text-xs text-muted-foreground">{day.missingEstimate} sin estimación</span> : null}
              {day.conflicts.length ? <Badge variant="warn">{day.conflicts.length} citas o bloques se cruzan</Badge> : null}
            </div>
            {day.conflicts.map((item) => <TradeItemLink key={item.id} item={item} />)}
          </li>
        ))}
      </ul>
      <p className="text-xs text-muted-foreground">El tiempo en agenda cuenta una sola vez cuando hay cruces. El esfuerzo de entregas usa las estimaciones registradas.</p>
    </div>
  );
}

export function StudyBlocksModule() {
  const { items, projects } = useOrbit();
  const blocks = upcomingStudyBlocks(items, Date.now());
  const names = new Map(projects.map((project) => [project.id, project.name]));
  if (!blocks.length) return <EmptyBlock title="Sin bloques de estudio próximos" body="Pide al asistente que reparta el tiempo para un examen o una entrega. Los bloques del calendario aparecen aquí." />;
  return (
    <ul>
      {blocks.map(({ item, minutes }) => (
        <li key={item.id} className="flex flex-wrap items-center justify-between gap-x-2 border-b border-border py-2">
          <div className="min-w-0">
            <TradeItemLink item={item} />
            <p className="px-2 text-xs text-muted-foreground">
              {dayOf(item.starts_at ?? "")} · {clockOf(item.starts_at ?? "")}–{clockOf(item.ends_at ?? "")} · {duration(minutes)}
              {item.project_id && names.has(item.project_id) ? ` · ${names.get(item.project_id)}` : ""}
            </p>
          </div>
          <Badge variant={item.status === "backlog" ? "neutral" : "ok"}>{item.status === "backlog" ? "Sugerido" : "Reservado"}</Badge>
        </li>
      ))}
    </ul>
  );
}
