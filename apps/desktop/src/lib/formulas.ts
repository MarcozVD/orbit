/**
 * The trade calculator (T26, D52): formulas are data (`data/trade-formulas.json`), each step an
 * arithmetic expression. There is no `eval`: a small parser accepts numbers, names, `+ - * / ^`,
 * parentheses and `sqrt`, and the result keeps the trace (the expression with the values put in).
 */

export interface FormulaInput {
  id: string;
  label: string;
  unit: string;
  min?: number;
  options?: { label: string; value: number }[];
}

export interface FormulaStep {
  id: string;
  label: string;
  expr: string;
  unit: string;
  decimals: number;
}

export interface Formula {
  id: string;
  title: string;
  trades: string[];
  inputs: FormulaInput[];
  constants?: { id: string; label: string; value: number; unit: string; note?: string }[];
  checks?: { expr: string; op: ">" | ">="; value: number; message: string }[];
  steps: FormulaStep[];
  result: string;
  warnings: { step: string; above: number; message: string }[];
  disclaimer?: string;
  source: string;
  validation: string;
}

export interface FormulaFile {
  version: number;
  note: string;
  formulas: Formula[];
}

type Token = { kind: "num"; value: number } | { kind: "name"; value: string } | { kind: "op"; value: string };

function tokenize(expr: string): Token[] {
  const tokens: Token[] = [];
  const re = /\s*(?:(\d+(?:\.\d+)?)|([a-z_][a-z0-9_]*)|([-+*/^()]))/giy;
  let at = 0;
  while (at < expr.length) {
    re.lastIndex = at;
    const m = re.exec(expr);
    if (!m) {
      if (expr.slice(at).trim() === "") break;
      throw new Error(`Carácter no permitido en la fórmula: «${expr.slice(at).trim()[0]}»`);
    }
    at = re.lastIndex;
    if (m[1] !== undefined) tokens.push({ kind: "num", value: Number(m[1]) });
    else if (m[2] !== undefined) tokens.push({ kind: "name", value: m[2].toLowerCase() });
    else tokens.push({ kind: "op", value: m[3] as string });
  }
  return tokens;
}

/** Evaluates `expr` with `env`. Grammar: sum → product → power → unary → atom; `sqrt(x)` is the only function. */
export function evaluate(expr: string, env: Record<string, number>): number {
  const tokens = tokenize(expr);
  let pos = 0;
  const peek = () => tokens[pos];
  const isOp = (v: string) => {
    const t = peek();
    return t?.kind === "op" && t.value === v;
  };

  function atom(): number {
    const t = tokens[pos++];
    if (!t) throw new Error("La fórmula termina antes de tiempo");
    if (t.kind === "num") return t.value;
    if (t.kind === "name") {
      if (t.value === "sqrt") {
        if (!isOp("(")) throw new Error("sqrt necesita paréntesis");
        pos++;
        const v = sum();
        if (!isOp(")")) throw new Error("Falta cerrar un paréntesis");
        pos++;
        if (v < 0) throw new Error("Raíz de un número negativo");
        return Math.sqrt(v);
      }
      const value = env[t.value];
      if (value === undefined || !Number.isFinite(value)) throw new Error(`Falta el valor de «${t.value}»`);
      return value;
    }
    if (t.value === "(") {
      const v = sum();
      if (!isOp(")")) throw new Error("Falta cerrar un paréntesis");
      pos++;
      return v;
    }
    throw new Error(`Símbolo inesperado: «${t.value}»`);
  }
  function unary(): number {
    if (isOp("-")) {
      pos++;
      return -unary();
    }
    if (isOp("+")) {
      pos++;
      return unary();
    }
    return atom();
  }
  function power(): number {
    const base = unary();
    if (isOp("^")) {
      pos++;
      return base ** power();
    }
    return base;
  }
  function product(): number {
    let v = power();
    while (isOp("*") || isOp("/")) {
      const op = (tokens[pos++] as { value: string }).value;
      const r = power();
      if (op === "/" && r === 0) throw new Error("División entre cero");
      v = op === "*" ? v * r : v / r;
    }
    return v;
  }
  function sum(): number {
    let v = product();
    while (isOp("+") || isOp("-")) {
      const op = (tokens[pos++] as { value: string }).value;
      const r = product();
      v = op === "+" ? v + r : v - r;
    }
    return v;
  }

  const value = sum();
  if (pos < tokens.length) throw new Error("Sobra algo al final de la fórmula");
  return value;
}

const fmt = (n: number, decimals = 3) => new Intl.NumberFormat("es-CO", { maximumFractionDigits: decimals }).format(n);
export { fmt as formatNumber };

/** `expr` with every name replaced by its value, to show "how it was computed". */
export function substitute(expr: string, env: Record<string, number>): string {
  return expr.replace(/[a-z_][a-z0-9_]*/gi, (name) => {
    const v = env[name.toLowerCase()];
    return name.toLowerCase() === "sqrt" || v === undefined ? name : v < 0 ? `(${fmt(v)})` : fmt(v);
  });
}

export interface StepResult {
  id: string;
  label: string;
  expr: string;
  trace: string;
  value: number;
  unit: string;
  text: string;
}

export type FormulaOutcome =
  | { ok: true; steps: StepResult[]; result: StepResult; warnings: string[] }
  | { ok: false; errors: string[] };

/** Runs a formula with the person's inputs (numbers by input id). */
export function runFormula(formula: Formula, inputs: Record<string, number | undefined>): FormulaOutcome {
  const env: Record<string, number> = {};
  const errors: string[] = [];
  for (const c of formula.constants ?? []) env[c.id] = c.value;
  for (const input of formula.inputs) {
    const v = inputs[input.id];
    if (v === undefined || !Number.isFinite(v)) {
      errors.push(`Falta «${input.label}».`);
      continue;
    }
    if (input.min !== undefined && v < input.min) errors.push(`«${input.label}» debe ser ${input.min > 0 && input.min < 1 ? "mayor que 0" : `al menos ${input.min}`}.`);
    env[input.id] = v;
  }
  if (errors.length > 0) return { ok: false, errors };

  for (const check of formula.checks ?? []) {
    const v = evaluate(check.expr, env);
    if (!(check.op === ">" ? v > check.value : v >= check.value)) errors.push(check.message);
  }
  if (errors.length > 0) return { ok: false, errors };

  const steps: StepResult[] = [];
  try {
    for (const step of formula.steps) {
      const value = evaluate(step.expr, env);
      env[step.id] = value;
      steps.push({ id: step.id, label: step.label, expr: step.expr, trace: `${substitute(step.expr, env)} = ${fmt(value, step.decimals)}`, value, unit: step.unit, text: `${fmt(value, step.decimals)}${step.unit ? ` ${step.unit}` : ""}` });
    }
  } catch (e) {
    return { ok: false, errors: [e instanceof Error ? e.message : "No se pudo calcular."] };
  }
  const result = steps.find((s) => s.id === formula.result);
  if (!result) return { ok: false, errors: ["La fórmula no define su resultado."] };
  const warnings = formula.warnings.filter((w) => (steps.find((s) => s.id === w.step)?.value ?? 0) > w.above).map((w) => w.message);
  return { ok: true, steps, result, warnings };
}
