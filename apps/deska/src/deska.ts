import { createActions, type PanelStorage } from "./actions.ts";
import type { DeadlineResult } from "@orbit/shared";
import type { DeadlineInput } from "./deadline.ts";

interface DeskaEvents {
  "agent.action": { callId: string; action: string; input: unknown };
  storage: { key: string };
  visibility: { visible: boolean };
  theme: { mode: "dark" | "light" };
}

export interface DeskaSdk {
  storage: PanelStorage;
  agent: { respond(callId: string, result: object): Promise<boolean> };
  on<K extends keyof DeskaEvents>(event: K, handler: (payload: DeskaEvents[K]) => void): () => void;
  ready(): Promise<{ place: string; theme: DeskaEvents["theme"] }>;
}

export function connectPanel(
  deska: DeskaSdk,
  compute: (input: DeadlineInput) => DeadlineResult,
  changed: () => void,
  now?: () => Date,
) {
  const actions = createActions(compute, deska.storage, now);
  deska.on("agent.action", ({ callId, action, input }) => {
    void Promise.resolve().then(() => ready).then(async () => {
      const result = await actions.run(action, input);
      await deska.agent.respond(callId, result);
      if (action === "add_item" && result.ok) changed();
    }).catch(() => console.warn("Deska could not accept the panel response"));
  });
  deska.on("storage", ({ key }) => {
    if (key.startsWith("today:")) changed();
  });
  deska.on("visibility", ({ visible }) => {
    if (visible) changed();
  });
  const ready = deska.ready();
  return { actions, ready };
}
