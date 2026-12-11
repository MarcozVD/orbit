/**
 * "Enséñame X" resolved without the model (T41).
 *
 * Showing the calendar, the agents or the board is a read-only action: it must not wait on a
 * provider that is rate limited or disconnected. A small, deterministic rule recognises the
 * common phrasings the person uses and returns the same target the `navigate` tool would publish.
 * When the request is *only* navigation, the app resolves it and answers in words; when it also
 * asks for something else, the navigation happens at once and the model may explain the rest.
 */

export interface LocalNavigationContext {
  spaces?: Array<{ id: string; name: string }>;
  projects?: Array<{ id: string; name: string }>;
}

export interface LocalNavigation {
  /** `home`, `today`, `calendar`, `inbox`, `workflows`, `agents`, `settings`, `about`, `account`,
   *  `space:<id>` or `project:<id>`; the same targets the `navigate` tool uses. */
  section: string;
  itemId?: string;
  /** Short Spanish phrase for the answer, e.g. «Abrí tu calendario». */
  spoken: string;
  /** True when the whole request was the navigation (nothing left for the model to explain). */
  onlyNavigation: boolean;
}

/** Strips accents and case, so «calendário»/«CALENDARIO» match. */
function fold(value: string): string {
  return value
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "")
    .toLowerCase()
    .trim();
}

/** A request that starts by asking to see something. Other verbs ("crea", "calcula") never match. */
const SHOW_INTENT =
  /^(?:ens[eé]name|mu[eé]strame|muestra(?:me)?|abre(?:me)?|abrir|ll[eé]vame|lleva(?:me)? a|vamos a|ve a|ir a|quiero ver|d[eé]jame ver|ver)\b/;

interface Rule {
  section: string;
  spoken: string;
  test: RegExp;
}

/** Fixed sections, in the order they are tried. */
const RULES: Rule[] = [
  { section: "calendar", spoken: "Abrí tu calendario", test: /\b(calendario|agenda|semana|horario)\b/ },
  { section: "agents", spoken: "Abrí tus agentes", test: /\b(agentes|equipo de agentes)\b/ },
  { section: "inbox", spoken: "Abrí tu bandeja", test: /\b(bandeja|preguntas|avisos|notificaciones)\b/ },
  { section: "workflows", spoken: "Abrí tus flujos", test: /\b(flujos|automatizaciones)\b/ },
  { section: "today", spoken: "Abrí tu día", test: /\b(hoy|mi dia|que tengo)\b/ },
  { section: "home", spoken: "Volví al inicio", test: /\b(inicio)\b/ },
  { section: "settings", spoken: "Abrí la configuración", test: /\b(configuracion|ajustes)\b/ },
  { section: "account", spoken: "Abrí tu cuenta", test: /\b(cuenta|suscripcion|facturacion|mi plan)\b/ },
  { section: "about", spoken: "Abrí la información de Orbit", test: /\b(acerca de|que es orbit|quien eres)\b/ },
];

/** Words that mean "the board where my projects live" (they live inside a space). */
const BOARD_WORDS = /\b(proyectos|procesos|materias|tablero|espacios|mi trabajo)\b/;

/** Generic nouns that never distinguish one project from another. */
const GENERIC_WORDS = new Set(["proceso", "proyecto", "materia", "caso", "cliente", "demo"]);

/** Finds the name (or its most significant word) inside the folded prompt. */
function nameMatch(foldedPrompt: string, name: string): string | null {
  const full = fold(name);
  if (full.length >= 3 && foldedPrompt.includes(full)) return full;
  for (const word of full.split(/\s+/)) {
    if (word.length >= 4 && !GENERIC_WORDS.has(word) && foldedPrompt.includes(word)) return word;
  }
  return null;
}

/** Everything after the navigational phrase; used to tell "only navigation" from a mixed request. */
function leftover(folded: string, matched: string): string {
  return folded
    .replace(SHOW_INTENT, " ")
    .replace(matched, " ")
    .replace(/\b(?:mi|mis|el|la|los|las|un|una|de|del|al|a|que|y|con|en)\b/g, " ")
    .replace(/\b(?:proceso|proyecto|materia|caso|demo)\b/g, " ")
    .replace(/[^\p{L}\p{N}\s]/gu, " ")
    .replace(/\s+/g, " ")
    .trim();
}

/**
 * Resolves a "show me X" request to its target, or `null` when it is not clearly navigation.
 * Pure: the caller publishes the navigation and decides whether to call the model.
 */
export function resolveLocalNavigation(
  prompt: string,
  context: LocalNavigationContext = {},
): LocalNavigation | null {
  const folded = fold(prompt);
  if (!SHOW_INTENT.test(folded)) return null;

  const spaces = context.spaces ?? [];
  const projects = context.projects ?? [];

  // A named project or space opens exactly that one, which is what the person asked for.
  for (const project of projects) {
    const matched = nameMatch(folded, project.name);
    if (matched) {
      return {
        section: `project:${project.id}`,
        spoken: `Abrí «${project.name}»`,
        onlyNavigation: leftover(folded, matched).length === 0,
      };
    }
  }
  for (const space of spaces) {
    const matched = nameMatch(folded, space.name);
    if (matched) {
      return {
        section: `space:${space.id}`,
        spoken: `Abrí «${space.name}»`,
        onlyNavigation: leftover(folded, matched).length === 0,
      };
    }
  }

  for (const rule of RULES) {
    const match = rule.test.exec(folded);
    if (match) {
      return {
        section: rule.section,
        spoken: rule.spoken,
        onlyNavigation: leftover(folded, match[0]).length === 0,
      };
    }
  }

  if (BOARD_WORDS.test(folded)) {
    const first = [...spaces].sort((left, right) => left.name.localeCompare(right.name))[0];
    if (!first) return null;
    const match = BOARD_WORDS.exec(folded)?.[0] ?? "";
    return {
      section: `space:${first.id}`,
      spoken: `Abrí «${first.name}»`,
      onlyNavigation: leftover(folded, match).length === 0,
    };
  }

  return null;
}
