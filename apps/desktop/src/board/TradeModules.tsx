import { useEffect, useMemo, useState, type FormEvent, type ReactNode } from "react";
import type { Calculation, Item } from "@orbit/shared";
import { Badge, Button, Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger, DeadlineExplanation, Input, Select } from "@orbit/ui";
import { Calculator, ChevronLeft, ChevronRight, Eye, EyeOff } from "lucide-react";
import { EmptyBlock } from "../components/States.tsx";
import tradeFormulas from "../data/trade-formulas.json";
import { useOrbit } from "../data/OrbitProvider.tsx";
import { clockOf, dayOf } from "../lib/dates.ts";
import { runFormula, type Formula, type FormulaFile, type FormulaOutcome } from "../lib/formulas.ts";
import {
  buildEntityCard,
  buildMatrix,
  buildSemaphore,
  buildStudyPlan,
  buildWeek,
  daysLabel,
  initials,
  isPrivateEntity,
  maskNames,
  monthLabel,
  shiftMonth,
  toneForDays,
  type CellState,
  type Tone,
} from "../lib/trade-modules.ts";
import { capitalize, pluralize } from "../lib/vocabulary.ts";
import { useBoard } from "./BoardContext.tsx";

export function TradeItemLink({ item, children }: { item: Item; children?: ReactNode }) {
  const { openItem } = useBoard();
  return (
    <Button variant="ghost" size="sm" className="h-auto min-w-0 justify-start whitespace-normal text-left" onClick={() => openItem(item)}>
      {children ?? item.title}
    </Button>
  );
}

const DOT: Record<Tone, string> = { danger: "bg-danger", warn: "bg-warn", ok: "bg-ok", neutral: "bg-muted-foreground" };
const WORDS: Record<Tone, string> = { danger: "Urgente", warn: "Próximo", ok: "Con margen", neutral: "" };

function Dot({ tone }: { tone: Tone }) {
  return <span className={`size-2.5 shrink-0 rounded-full ${DOT[tone]}`} role="img" aria-label={WORDS[tone]} />;
}

/** "Ver cálculo": the same explanation the deadline cards show (L8.2). */
export function CalcButton({ itemId, title }: { itemId: string; title: string }) {
  const { loadCalculation } = useOrbit();
  const [state, setState] = useState<{ kind: "idle" } | { kind: "loading" } | { kind: "error" } | { kind: "ready"; calc: Calculation | null }>({ kind: "idle" });
  const load = () => {
    if (state.kind === "ready" || state.kind === "loading") return;
    setState({ kind: "loading" });
    loadCalculation(itemId).then(
      (calc) => setState({ kind: "ready", calc }),
      () => setState({ kind: "error" }),
    );
  };
  return (
    <Dialog onOpenChange={(open: boolean) => open && load()}>
      <DialogTrigger render={<Button variant="soft" size="sm" onClick={(e) => e.stopPropagation()} />}>
        <Calculator /> Ver cálculo
      </DialogTrigger>
      <DialogContent>
<DialogHeader>
<DialogTitle>Cómo se calculó</DialogTitle>
<DialogDescription>{title}</DialogDescription>
</DialogHeader>
        {state.kind === "ready" && state.calc ? (
          <div className="space-y-2">
            <DeadlineExplanation calc={state.calc} />
            <p className="text-xs text-muted-foreground">Calculado el <time dateTime={state.calc.computed_at}>{dayOf(state.calc.computed_at)}</time>.</p>
          </div>
        ) : state.kind === "loading" || state.kind === "idle" ? (
          <p className="text-sm text-muted-foreground">Cargando…</p>
        ) : state.kind === "error" ? (
          <p role="alert" className="text-sm text-danger">No se pudo cargar el cálculo.</p>
        ) : (
          <p className="text-sm text-muted-foreground">Este vencimiento aún no tiene un cálculo guardado.</p>
        )}
      </DialogContent>
    </Dialog>
  );
}

// ── Semáforo por proyecto ────────────────────────────────────────────────────

export function SemaphoreModule() {
  const { items, projects: all, profile, today } = useOrbit();
  const projects = useMemo(() => maskNames(all, profile?.vocabulary.project ?? ""), [all, profile]);
  const { selectedId, openItem } = useBoard();
  const word = profile?.vocabulary.project ?? "proyecto";
  const rows = useMemo(() => buildSemaphore(items, projects, today), [items, projects, today]);
  if (rows.length === 0) return <EmptyBlock title="Sin vencimientos abiertos" body={`Cuando un ${word} tenga un vencimiento, aparece aquí con los días que faltan.`} />;
  return (
    <ul className="flex flex-col gap-2">
      {rows.map((r) => (
        <li key={r.projectId} className={`flex items-center gap-3 rounded-card border bg-surface p-2.5 ${selectedId === r.itemId ? "border-foreground/40" : "border-border"}`}>
          <Dot tone={r.tone} />
          <button type="button" onClick={() => openItem(items.find((i) => i.id === r.itemId) ?? null)} className="min-w-0 flex-1 cursor-pointer text-left">
            <span className="block truncate text-[14px] font-semibold">{r.projectName}</span>
            <span className="block truncate text-xs text-muted-foreground">
              {r.title}
              {r.openCount > 1 ? ` · ${r.openCount} abiertos` : ""}
            </span>
          </button>
          <Badge variant={r.tone} className="shrink-0">
            {daysLabel(r.days)}
          </Badge>
          {r.hasCalculation ? <CalcButton itemId={r.itemId} title={`${r.title} · ${r.projectName}`} /> : null}
        </li>
      ))}
    </ul>
  );
}

// ── Ficha 360 ────────────────────────────────────────────────────────────────

function ItemRow({ item, extra, onOpen }: { item: Item; extra?: string; onOpen: (i: Item) => void }) {
  return (
    <li>
      <button type="button" onClick={() => onOpen(item)} className="flex w-full cursor-pointer items-baseline justify-between gap-3 rounded-control px-2 py-1.5 text-left text-sm hover:bg-muted">
        <span className="min-w-0 truncate">{item.title}</span>
        {extra ? <span className="shrink-0 text-xs text-muted-foreground">{extra}</span> : null}
      </button>
    </li>
  );
}

function Section({ title, count, children }: { title: string; count: number; children: React.ReactNode }) {
  if (count === 0) return null;
  return (
    <section>
      <h3 className="label-mono mb-1">
        {title} · {count}
      </h3>
      <ul className="flex flex-col">{children}</ul>
    </section>
  );
}

export function EntityModule({ projectId: fixedProjectId }: { projectId?: string }) {
  const { items, projects, profile, today } = useOrbit();
  const { selectedId, openItem } = useBoard();
  const word = profile?.vocabulary.project ?? "proyecto";
  const selectedProject = items.find((i) => i.id === selectedId)?.project_id ?? null;
  const [chosen, setChosen] = useState<string | null>(null);
  const [reveal, setReveal] = useState(false);
  const projectId = chosen ?? fixedProjectId ?? selectedProject ?? projects[0]?.id ?? null;
  const project = projects.find((p) => p.id === projectId) ?? null;
  // A choice that no longer exists (profile switched) falls back to the default.
  useEffect(() => {
    if (chosen && !projects.some((p) => p.id === chosen)) setChosen(null);
  }, [chosen, projects]);

  const card = useMemo(() => (project ? buildEntityCard(items, project, today) : null), [items, project, today]);
  if (!project || !card) return <EmptyBlock title={`Aún no hay ${pluralize(word)}`} body={`Crea un ${word} y aquí verás todo lo suyo en una sola ficha.`} />;

  const priv = isPrivateEntity(word);
  const shown = priv && !reveal ? initials(project.name) : project.name;
  return (
    <div className="flex flex-col gap-4">
      <div className="flex items-center gap-2">
        <Select value={project.id} onChange={(e) => setChosen(e.target.value)} aria-label={capitalize(word)} className="min-w-0 flex-1">
          {projects.map((p) => (
            <option key={p.id} value={p.id}>
              {priv && !reveal ? initials(p.name) : p.name}
            </option>
          ))}
        </Select>
        {priv ? (
          <Button variant="outline" size="sm" aria-pressed={reveal} onClick={() => setReveal((v) => !v)}>
            {reveal ? <EyeOff /> : <Eye />} {reveal ? "Ocultar nombre" : "Mostrar nombre"}
          </Button>
        ) : null}
      </div>
      <header>
        <h2 className="text-lg font-semibold tracking-tight">{shown}</h2>
        <p className="text-xs text-muted-foreground">
          {card.done} de {card.total} hechos{project.next_due_date ? ` · próximo vencimiento ${project.next_due_date}` : ""}
          {priv && !reveal ? " · nombre oculto" : ""}
        </p>
      </header>
      {card.total === 0 ? <EmptyBlock title="Todavía sin movimientos" body="Cuando haya vencimientos, citas o notas de este caso aparecen aquí." /> : null}
      <Section title="Vencimientos" count={card.deadlines.length}>
        {card.deadlines.map((d) => (
          <li key={d.item.id} className="flex items-center gap-2">
            <button type="button" onClick={() => openItem(d.item)} className="flex min-w-0 flex-1 cursor-pointer items-center gap-2 rounded-control px-2 py-1.5 text-left text-sm hover:bg-muted">
              <Dot tone={d.tone} />
              <span className="min-w-0 flex-1 truncate">{d.item.title}</span>
              <span className="shrink-0 text-xs text-muted-foreground">{daysLabel(d.days)}</span>
            </button>
            {d.item.calculation_id ? <CalcButton itemId={d.item.id} title={d.item.title} /> : null}
          </li>
        ))}
      </Section>
      <Section title="Citas y bloques" count={card.events.length}>
        {card.events.map((e) => (
          <ItemRow key={e.id} item={e} extra={e.starts_at ? `${dayOf(e.starts_at)} ${clockOf(e.starts_at)}` : undefined} onOpen={openItem} />
        ))}
      </Section>
      <Section title="Tareas" count={card.tasks.length}>
        {card.tasks.map((i) => (
          <ItemRow key={i.id} item={i} extra={i.status === "done" ? "hecha" : undefined} onOpen={openItem} />
        ))}
      </Section>
      <Section title="Notas" count={card.notes.length}>
        {card.notes.map((i) => (
          <ItemRow key={i.id} item={i} extra={i.description ?? undefined} onOpen={openItem} />
        ))}
      </Section>
    </div>
  );
}

// ── Semana académica + plan de estudio ──────────────────────────────────────

const WEEKDAYS = ["lun", "mar", "mié", "jue", "vie", "sáb", "dom"];

export function WeekModule() {
  const { items, projects, today } = useOrbit();
  const { openItem } = useBoard();
  const [offset, setOffset] = useState(0);
  const week = useMemo(() => buildWeek(items, projects, today, offset), [items, projects, today, offset]);
  const plan = useMemo(() => buildStudyPlan(items, projects, today), [items, projects, today]);
  const hasAny = week.some((d) => d.blocks.length > 0 || d.due.length > 0) || plan.length > 0;
  return (
    <div className="flex flex-col gap-4">
      <div className="flex items-center justify-between gap-2">
        <p className="text-sm font-medium">
          {week[0]?.date} → {week[6]?.date}
        </p>
        <div className="flex gap-1">
          <Button variant="outline" size="icon" aria-label="Semana anterior" onClick={() => setOffset((o) => o - 1)}>
            <ChevronLeft />
          </Button>
          <Button variant="outline" size="sm" onClick={() => setOffset(0)} disabled={offset === 0}>
            Esta semana
          </Button>
          <Button variant="outline" size="icon" aria-label="Semana siguiente" onClick={() => setOffset((o) => o + 1)}>
            <ChevronRight />
          </Button>
        </div>
      </div>
      <div className="grid grid-cols-[repeat(auto-fit,minmax(120px,1fr))] gap-2">
        {week.map((d, i) => (
          <section key={d.date} className={`min-w-0 rounded-card border p-2 ${d.isToday ? "border-foreground/40 bg-surface-2" : "border-border bg-surface"}`} aria-label={`${WEEKDAYS[i]} ${d.date}`}>
            <h3 className="label-mono mb-1.5">
              {WEEKDAYS[i]} {d.date.slice(8)}
            </h3>
            <ul className="flex flex-col gap-1.5">
              {d.due.map((x) => (
                <li key={x.id}>
                  <button type="button" onClick={() => openItem(items.find((it) => it.id === x.id) ?? null)} className="w-full cursor-pointer rounded-control border border-danger/40 bg-danger-soft px-1.5 py-1 text-left text-xs text-danger">
                    <span className="block truncate font-medium">{x.title}</span>
                    {x.projectName ? <span className="block truncate">{x.projectName}</span> : null}
                  </button>
                </li>
              ))}
              {d.blocks.map((b) => (
                <li key={b.id}>
                  <button type="button" onClick={() => openItem(items.find((it) => it.id === b.id) ?? null)} className={`w-full cursor-pointer rounded-control border px-1.5 py-1 text-left text-xs ${b.accepted ? "border-border bg-muted" : "border-dashed border-border"}`}>
                    <span className="block font-mono text-muted-foreground">
                      {b.start}–{b.end} {b.accepted ? "✓" : "○"}
                    </span>
                    <span className="block truncate font-medium">{b.title}</span>
                    {b.projectName ? <span className="block truncate text-muted-foreground">{b.projectName}</span> : null}
                  </button>
                </li>
              ))}
            </ul>
          </section>
        ))}
      </div>
      {plan.length > 0 ? (
        <section>
          <h3 className="label-mono mb-1">Plan de estudio</h3>
          <ul className="flex flex-col gap-1.5">
            {plan.map((p) => (
              <li key={p.projectId} className="flex items-center justify-between gap-3 rounded-card border border-border bg-surface p-2.5 text-sm">
                <div className="min-w-0">
                  <p className="truncate font-semibold">{p.projectName}</p>
                  <p className="text-xs text-muted-foreground">
                    {p.blocks} {p.blocks === 1 ? "bloque" : "bloques"} · {Math.round((p.minutes / 60) * 10) / 10} h
                  </p>
                </div>
                {p.nextDue ? (
                  <Badge variant={toneForDays(p.nextDue.days)} className="shrink-0">
                    {p.nextDue.title}: {daysLabel(p.nextDue.days)}
                  </Badge>
                ) : null}
              </li>
            ))}
          </ul>
        </section>
      ) : null}
      {!hasAny ? <EmptyBlock title="Semana libre" body="Pídele al asistente un plan de estudio: sus bloques aparecen aquí, junto a lo que vence." /> : null}
    </div>
  );
}

// ── Matriz de obligaciones ───────────────────────────────────────────────────

const CELL: Record<CellState, string> = {
  overdue: "border-danger/50 bg-danger-soft text-danger",
  pending: "border-border bg-muted text-foreground",
  done: "border-ok/50 bg-ok-soft text-ok",
};
const CELL_WORD: Record<CellState, string> = { overdue: "vencida", pending: "pendiente", done: "cumplida" };

export function MatrixModule() {
  const { items, projects: all, profile, today } = useOrbit();
  const projects = useMemo(() => maskNames(all, profile?.vocabulary.project ?? ""), [all, profile]);
  const { openItem } = useBoard();
  const word = profile?.vocabulary.project ?? "cliente";
  const itemWord = profile?.vocabulary.item ?? "obligación";
  const [from, setFrom] = useState(() => today.slice(0, 7));
  const matrix = useMemo(() => buildMatrix(items, projects, today, from, 6), [items, projects, today, from]);
  return (
    <div className="flex flex-col gap-3">
      <div className="flex items-center justify-between gap-2">
        <p className="text-xs text-muted-foreground">
          {capitalize(pluralize(word))} y {pluralize(itemWord)} por mes. Se llena a mano o con el asistente.
        </p>
        <div className="flex gap-1">
          <Button variant="outline" size="icon" aria-label="Meses anteriores" onClick={() => setFrom((m) => shiftMonth(m, -1))}>
            <ChevronLeft />
          </Button>
          <Button variant="outline" size="icon" aria-label="Meses siguientes" onClick={() => setFrom((m) => shiftMonth(m, 1))}>
            <ChevronRight />
          </Button>
        </div>
      </div>
      {matrix.rows.length === 0 ? (
        <EmptyBlock title={`Sin ${pluralize(itemWord)} en estos meses`} body={`Agrega una ${itemWord} con su fecha, o pídele al asistente: «el IVA de un ${word} vence el 15 de enero». Orbit no trae fechas de ninguna tabla.`} />
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full min-w-[420px] border-separate border-spacing-1 text-xs">
            <thead>
              <tr>
                <th scope="col" className="label-mono text-left">
                  {capitalize(word)}
                </th>
                {matrix.months.map((m) => (
                  <th key={m} scope="col" className="label-mono text-center">
                    {monthLabel(m)}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {matrix.rows.map((row) => (
                <tr key={row.projectId}>
                  <th scope="row" className="max-w-[140px] truncate pr-2 text-left text-[13px] font-semibold">
                    {row.projectName}
                  </th>
                  {row.cells.map((c) => (
                    <td key={c.month} className="p-0">
                      {c.items.length === 0 ? (
                        <span className="block h-8 rounded-field border border-dashed border-border" aria-label="sin obligaciones" />
                      ) : (
                        <button
                          type="button"
                          onClick={() => openItem(c.items[0] ?? null)}
                          title={c.items.map((i) => `${i.title} (${i.due_date})`).join("\n")}
                          aria-label={`${row.projectName}, ${monthLabel(c.month)}: ${c.items.length} ${c.items.length === 1 ? itemWord : pluralize(itemWord)}, ${CELL_WORD[c.state]}`}
                          className={`h-8 w-full cursor-pointer rounded-field border text-center font-medium ${CELL[c.state]}`}
                        >
                          {c.items.length} · {CELL_WORD[c.state]}
                        </button>
                      )}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}

// ── Calculadora de oficio ────────────────────────────────────────────────────

const FORMULAS = (tradeFormulas as FormulaFile).formulas;

/** The most useful formula first for each profile; everything else stays one click away. */
const DEFAULT_FORMULA: Record<string, string> = { "profile:doctor": "weight-dose" };

export function TradeCalcModule() {
  const { profile } = useOrbit();
  const [formulaId, setFormulaId] = useState(() => DEFAULT_FORMULA[profile?.id ?? ""] ?? FORMULAS[0]?.id ?? "");
  const formula: Formula | undefined = FORMULAS.find((f) => f.id === formulaId);
  const [values, setValues] = useState<Record<string, string>>({});
  const [outcome, setOutcome] = useState<FormulaOutcome | null>(null);
  if (!formula) return <EmptyBlock title="Sin fórmulas" body="No hay fórmulas disponibles." />;

  const submit = (e: FormEvent) => {
    e.preventDefault();
    const numbers: Record<string, number | undefined> = {};
    for (const input of formula.inputs) {
      const raw = (values[`${formula.id}.${input.id}`] ?? (input.options ? String(input.options[0]?.value) : "")).trim().replace(",", ".");
      numbers[input.id] = raw === "" ? undefined : Number(raw);
    }
    setOutcome(runFormula(formula, numbers));
  };

  return (
    <div className="flex flex-col gap-3">
      <label className="flex flex-col gap-1 text-xs">
        <span className="label-mono">Fórmula</span>
        <Select
          value={formula.id}
          onChange={(e) => {
            setFormulaId(e.target.value);
            setOutcome(null);
          }}
        >
          {FORMULAS.map((f) => (
            <option key={f.id} value={f.id}>
              {f.title}
            </option>
          ))}
        </Select>
      </label>
      <form onSubmit={submit} className="grid grid-cols-1 gap-2 sm:grid-cols-2" noValidate>
        {formula.inputs.map((input) => {
          const key = `${formula.id}.${input.id}`;
          return (
            <label key={key} className="flex min-w-0 flex-col gap-1 text-xs">
              <span className="label-mono">
                {input.label}
                {input.unit ? ` (${input.unit})` : ""}
              </span>
              {input.options ? (
                <Select value={values[key] ?? String(input.options[0]?.value)} onChange={(e) => setValues((v) => ({ ...v, [key]: e.target.value }))}>
                  {input.options.map((o) => (
                    <option key={o.value} value={String(o.value)}>
                      {o.label}
                    </option>
                  ))}
                </Select>
              ) : (
                <Input inputMode="decimal" value={values[key] ?? ""} onChange={(e) => setValues((v) => ({ ...v, [key]: e.target.value }))} />
              )}
            </label>
          );
        })}
        <div className="sm:col-span-2">
          <Button variant="accent" type="submit" size="sm">
            Calcular
          </Button>
        </div>
      </form>
      {outcome && !outcome.ok ? (
        <ul role="alert" className="list-disc pl-5 text-sm text-danger">
          {outcome.errors.map((m) => (
            <li key={m}>{m}</li>
          ))}
        </ul>
      ) : null}
      {outcome?.ok ? (
        <section aria-live="polite" className="flex flex-col gap-2 rounded-card border border-border bg-surface p-3">
          <p className="text-sm text-muted-foreground">{outcome.result.label}</p>
          <p className="text-2xl font-semibold tracking-tight">{outcome.result.text}</p>
          {outcome.warnings.map((w) => (
            <p key={w} role="status" className="rounded-field bg-warn-soft px-2 py-1 text-xs text-warn">
              {w}
            </p>
          ))}
          <ol className="flex flex-col gap-1 font-mono text-xs text-muted-foreground">
            {outcome.steps.map((s) => (
              <li key={s.id}>
                <span className="text-foreground">{s.label}:</span> {s.trace}
                {s.unit ? ` ${s.unit}` : ""}
              </li>
            ))}
          </ol>
        </section>
      ) : null}
      {(formula.constants ?? []).map((c) => (
        <p key={c.id} className="text-xs text-muted-foreground">
          {c.label}: {c.value} {c.unit}. {c.note}
        </p>
      ))}
      <div className="flex flex-col gap-1 text-xs text-muted-foreground">
        <p>
          <span className="font-medium text-foreground">Fuente:</span> {formula.source}
        </p>
        <p>
          <span className="font-medium text-foreground">Estado:</span> {formula.validation}
        </p>
        {formula.disclaimer ? <p>{formula.disclaimer}</p> : null}
      </div>
    </div>
  );
}
