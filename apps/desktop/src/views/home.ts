/**
 * The greeting of Inicio (T34): real context from the store, in plain Spanish.
 *
 * Pure and deterministic so the copy is tested without React: "ayer se trabajó en X; vence Y
 * mañana; ¿seguimos?" plus 2–3 suggested actions the person can send with one click.
 */

import type { Item, Project, Space } from "@orbit/shared";

export interface HomeBrief {
  greeting: string;
  context: string;
  suggestions: Array<{ label: string; prompt: string }>;
  stats: { dueSoon: number; active: number; today: number };
  upcoming: Item[];
}

export interface HomeInput {
  name?: string | null;
  /** How the person asked Orbit to address them (T60); falls back to the first name. */
  callMe?: string | null;
  now: Date;
  items: Item[];
  projects: Project[];
  spaces: Space[];
  vocabulary?: { item?: string };
}

const dayKey = (date: Date) =>
  `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
const addDays = (date: Date, days: number) => {
  const next = new Date(date);
  next.setDate(next.getDate() + days);
  return next;
};

/** Items that still matter: not done and not cancelled. */
const open = (item: Item) => item.status !== "done" && item.status !== "cancelled";

function workedNames(items: Item[], projects: Project[], spaces: Space[], yesterday: Date): string[] {
  const key = dayKey(yesterday);
  const touched = items.filter((item) => dayKey(new Date(item.updated_at)) === key);
  const names = new Set<string>();
  for (const item of touched) {
    const project = projects.find((candidate) => candidate.id === item.project_id);
    const space = spaces.find((candidate) => candidate.id === item.space_id);
    if (project) names.add(project.name);
    else if (space) names.add(space.name);
    if (names.size === 2) break;
  }
  return [...names];
}

function joinNames(names: string[]): string {
  if (names.length <= 1) return names[0] ?? "";
  return `${names[0]} y ${names[1]}`;
}

export function buildHomeBrief(input: HomeInput): HomeBrief {
  const { now, items, projects, spaces } = input;
  const hour = now.getHours();
  const salutation = hour < 12 ? "Buenos días" : hour < 19 ? "Buenas tardes" : "Buenas noches";
  const firstName = input.callMe?.trim() || input.name?.trim().split(/\s+/)[0];
  const greeting = firstName ? `${salutation}, ${firstName}` : salutation;

  const today = dayKey(now);
  const tomorrow = dayKey(addDays(now, 1));
  const week = dayKey(addDays(now, 7));
  const yesterday = addDays(now, -1);
  const openItems = items.filter(open);
  const worked = workedNames(items, projects, spaces, yesterday);
  const dueTomorrow = openItems.find((item) => item.due_date === tomorrow);
  const overdue = openItems.filter((item) => item.due_date !== null && item.due_date < today);
  const dueSoon = openItems.filter(
    (item) => item.due_date !== null && item.due_date >= today && item.due_date <= week,
  ).length;
  const active = openItems.filter((item) => item.status === "in_progress").length;
  const todayCount = openItems.filter(
    (item) => item.due_date === today || (item.starts_at?.startsWith(today) ?? false),
  ).length;

  const context = [
    worked.length > 0
      ? `Ayer se trabajó en ${joinNames(worked)}.`
      : "Ayer no hubo cambios; buen momento para adelantar.",
    dueTomorrow ? `Mañana vence «${dueTomorrow.title}».` : "",
    overdue.length > 0
      ? // The trade's word has its own gender ("actuación", "paciente"): name the thing instead of agreeing with it.
        overdue.length === 1
        ? `Quedó vencido «${overdue[0].title}».`
        : `Hay ${overdue.length} cosas vencidas.`
      : "",
    "¿Seguimos?",
  ]
    .filter(Boolean)
    .join(" ");

  const suggestions: HomeBrief["suggestions"] = [];
  if (dueTomorrow) {
    suggestions.push({
      label: `Prepárame «${dueTomorrow.title}»`,
      prompt: `Prepárame «${dueTomorrow.title}» para mañana; si necesito un bloque, apártalo en el calendario.`,
    });
  }
  if (overdue.length > 0) {
    suggestions.push({
      label: "Ponme al día con lo vencido",
      prompt: "Revisa lo que está vencido y ayúdame a ponerlo al día.",
    });
  }
  suggestions.push({
    label: "Enséñame mi calendario",
    prompt: "Muéstrame mi calendario y qué tengo esta semana.",
  });
  if (suggestions.length < 2) {
    suggestions.push({
      label: "¿Qué me toca hoy?",
      prompt: "Dime qué me toca hoy y qué vence pronto.",
    });
  }

  const upcoming = [...openItems]
    .filter((item) => item.due_date !== null || item.starts_at !== null)
    .sort((left, right) => {
      const leftKey = left.due_date ?? left.starts_at ?? "";
      const rightKey = right.due_date ?? right.starts_at ?? "";
      return leftKey.localeCompare(rightKey);
    })
    .slice(0, 5);

  return {
    greeting,
    context,
    suggestions: suggestions.slice(0, 3),
    stats: { dueSoon, active, today: todayCount },
    upcoming,
  };
}
