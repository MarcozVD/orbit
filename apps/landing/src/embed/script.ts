/**
 * The spoken exchange the embedded assistant plays, as a pure function of time so it can be tested
 * and paused. Same states and status lines as the app's talk mode (AssistantPanel → TalkStage).
 * HUECO: scripted on purpose; the landing has no backend and no model. The deadline it proposes is
 * the engine's own fixture (rules/tests/cgp-business-days.json), not computed in the browser.
 */

export type DemoOrb = "breathing" | "listening" | "connecting" | "searching" | "solving" | "composing";

export interface DemoFrame {
  orb: DemoOrb;
  status: string;
  recording: boolean;
  /** Words of the live transcript shown while the person speaks. */
  partial: string;
  /** The person's turn, once sent. */
  said: string | null;
  /** Tool steps the assistant shows while it works. */
  steps: string[];
  /** Part of the answer already spoken. */
  reply: string;
  proposal: boolean;
  done: boolean;
}

export const SAID = "Me notificaron por estado un auto en el proceso López. ¿Hasta cuándo tengo para la reposición?";
export const REPLY =
  "Lo encontré: López vs. Rivas. La reposición vence el jueves 10 de diciembre. No conté el sábado, el domingo ni el festivo del 8. ¿La agrego con un bloque para prepararla?";
export const STEPS = ["Buscando el proceso o proyecto", "Calculando el término (CGP, art. 318)"];

/** Milestones in milliseconds. */
export const T = {
  listen: 1100,
  sent: 5200,
  search: 5900,
  solve: 7300,
  speak: 8700,
  proposal: 12900,
  end: 21000,
} as const;

const words = (text: string, share: number) => {
  const all = text.split(" ");
  return all.slice(0, Math.max(0, Math.min(all.length, Math.round(all.length * share)))).join(" ");
};
const clamp01 = (n: number) => Math.max(0, Math.min(1, n));

export function frameAt(ms: number): DemoFrame {
  const base: DemoFrame = { orb: "breathing", status: "Toca el orbe y habla", recording: false, partial: "", said: null, steps: [], reply: "", proposal: false, done: false };
  if (ms < T.listen) return base;
  if (ms < T.sent) {
    return { ...base, orb: "listening", recording: true, status: "Te escucho · toca el orbe cuando termines", partial: words(SAID, clamp01((ms - T.listen) / (T.sent - T.listen - 400))) };
  }
  const said = SAID;
  if (ms < T.search) return { ...base, orb: "connecting", status: "Transcribiendo…", said };
  if (ms < T.solve) return { ...base, orb: "searching", status: "Trabajando…", said, steps: STEPS.slice(0, 1) };
  if (ms < T.speak) return { ...base, orb: "solving", status: "Trabajando…", said, steps: STEPS };
  const reply = words(REPLY, clamp01((ms - T.speak) / (T.proposal - T.speak - 300)));
  if (ms < T.proposal) return { ...base, orb: "composing", status: "Respondiendo en voz alta · toca el orbe para callar", said, steps: STEPS, reply };
  return { ...base, orb: "breathing", status: "Espera tu sí para guardar nada", said, steps: STEPS, reply: REPLY, proposal: true, done: ms >= T.end };
}
