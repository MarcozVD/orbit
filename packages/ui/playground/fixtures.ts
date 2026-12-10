// EJEMPLO: datos ficticios solo para el playground (H3). Nada de esto viene de un backend ni de casos reales.
import type { ProfileInfo, TodayData } from "../src/types";

export const exampleProfile: ProfileInfo = {
  id: "lawyer",
  name: "Laura Restrepo (ejemplo)",
  trade: "Abogada litigante",
  vocabulary: { matters: "Procesos", clients: "Poderdantes", events: "Audiencias" },
};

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
      calculation: {
        norm: "Código General del Proceso, art. 318: el recurso de reposición se interpone dentro de los tres (3) días siguientes a la notificación del auto.",
        startRule: "Auto notificado por estado el lunes 7 de diciembre; el término corre desde el día hábil siguiente.",
        startDate: "2026-12-07",
        countedDays: ["2026-12-09", "2026-12-10", "2026-12-11"],
        excludedDays: [{ date: "2026-12-08", reason: "Festivo: Inmaculada Concepción. No se cuenta como día hábil." }],
        resultDate: "2026-12-11",
      },
    },
    {
      id: "d2",
      title: "Subsanar demanda",
      matterName: "López vs. Rivas",
      dueDate: "2026-12-10",
      dueLabel: "Vence hoy",
      urgency: "today",
      norm: "CGP art. 90 · 5 días hábiles",
      calculation: {
        norm: "Código General del Proceso, art. 90: la demanda se subsana dentro de los cinco (5) días siguientes a la notificación del auto que la inadmite.",
        startRule: "Auto de inadmisión notificado por estado el miércoles 2 de diciembre; el término corre desde el día hábil siguiente.",
        startDate: "2026-12-02",
        countedDays: ["2026-12-03", "2026-12-04", "2026-12-07", "2026-12-09", "2026-12-10"],
        excludedDays: [
          { date: "2026-12-05", reason: "Sábado: no es día hábil judicial." },
          { date: "2026-12-06", reason: "Domingo: no es día hábil judicial." },
          { date: "2026-12-08", reason: "Festivo: Inmaculada Concepción. No se cuenta como día hábil." },
        ],
        resultDate: "2026-12-10",
      },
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
