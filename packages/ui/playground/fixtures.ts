// EJEMPLO: datos ficticios solo para el playground (H3). Nada de esto viene de un backend ni de casos reales.
import type { Calculation } from "@orbit/shared";
import type { TodayData } from "../src/types";

export const exampleProfile = { id: "profile:lawyer", name: "Abogado (ejemplo)", available: true };
export const exampleProfiles = [
  exampleProfile,
  { id: "profile:student", name: "Estudiante (ejemplo)", available: true },
  { id: "profile:accountant", name: "Contador", available: false },
];

function calc(id: string, start: string, due: string, counted: string[], excluded: Calculation["result"]["excluded_days"], norm: string, text: string): Calculation {
  return {
    id: `calc:${id}`,
    item_id: id,
    computed_at: "2026-12-10T08:00:00-05:00",
    request: { start_date: start, amount: counted.length, unit: "business_days", calendar: "co-judicial", rule_id: null },
    result: {
      due_date: due,
      rule: { id: `ejemplo.${id}`, name: "Término de ejemplo", norm },
      counted_days: counted,
      excluded_days: excluded,
      explanation_es: text,
    },
  };
}

export const exampleToday: TodayData = {
  greetingName: "Laura",
  dateLabel: "jueves 10 de diciembre · datos de ejemplo",
  summary: "2 vencimientos esta semana · 1 audiencia hoy",
  plan: [
    {
      id: "b1",
      start: "09:00",
      end: "11:00",
      title: "Preparar recurso de reposición",
      context: "Proceso Pérez vs. Gómez — vence viernes",
      status: "suggested",
    },
    {
      id: "b2",
      start: "11:30",
      end: "12:30",
      title: "Redactar memorial de subsanación",
      context: "Proceso López vs. Rivas — vence hoy",
      status: "suggested",
    },
    {
      id: "b3",
      start: "16:30",
      end: "17:30",
      title: "Revisar expediente de la audiencia de mañana",
      context: "Proceso Martínez vs. Andina S.A.S.",
      status: "suggested",
    },
  ],
  deadlines: [
    {
      id: "d1",
      title: "Recurso de reposición",
      matterName: "Pérez vs. Gómez",
      dueDate: "2026-12-11",
      dueLabel: "Vence mañana",
      urgency: "soon",
      norm: "CGP art. 318 · 3 días hábiles",
      isNew: true,
      calculation: calc("x20261207", "2026-12-07", "2026-12-11", ["2026-12-09", "2026-12-10", "2026-12-11"], [{ date: "2026-12-08", reason: "holiday", label: "Inmaculada Concepción" }], "ejemplo", "Auto notificado por estado el lunes 7 de diciembre; el término corre desde el día hábil siguiente."),
    },
    {
      id: "d2",
      title: "Subsanar demanda",
      matterName: "López vs. Rivas",
      dueDate: "2026-12-10",
      dueLabel: "Vence hoy",
      urgency: "today",
      norm: "CGP art. 90 · 5 días hábiles",
      calculation: calc("x20261202", "2026-12-02", "2026-12-10", ["2026-12-03", "2026-12-04", "2026-12-07", "2026-12-09", "2026-12-10"], [           { date: "2026-12-05", reason: "weekend", label: "no es día hábil judicial" },           { date: "2026-12-06", reason: "weekend", label: "no es día hábil judicial" },           { date: "2026-12-08", reason: "holiday", label: "Inmaculada Concepción" },         ], "ejemplo", "Auto de inadmisión notificado por estado el miércoles 2 de diciembre; el término corre desde el día hábil siguiente."),
    },
  ],
  agenda: [
    {
      id: "e1",
      start: "15:00",
      end: "16:00",
      title: "Audiencia inicial — Martínez vs. Andina S.A.S.",
      place: "Juzgado 12 Civil del Circuito (ejemplo)",
      kind: "hearing",
    },
    { id: "e2", start: "13:00", end: "13:30", title: "Llamada con poderdante", place: "Teléfono", kind: "meeting" },
  ],
};
