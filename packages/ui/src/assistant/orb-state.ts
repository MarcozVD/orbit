import type { ChatVoice } from "./animated-ai-chat";

export type OrbitOrbState = "breathing" | "working" | "weaving" | "listening" | "searching";

/**
 * Which Thinking Orb animation the assistant shows (T27): listening while the microphone records,
 * searching while the audio is transcribed, weaving while a tool is acting on Orbit's data,
 * working while it thinks, breathing when idle.
 */
export function orbStateFor(input: { thinking: boolean; steps?: { status: "running" | "ok" | "error" }[]; voice?: Pick<ChatVoice, "state"> }): OrbitOrbState {
  if (input.voice?.state === "recording") return "listening";
  if (input.voice?.state === "transcribing") return "searching";
  if (input.thinking) return (input.steps ?? []).some((s) => s.status === "running") ? "weaving" : "working";
  return "breathing";
}
