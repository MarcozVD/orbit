import { useEffect, useRef } from "react";
import { createClient } from "../api/client.ts";
import { insideTauri, resolveApiConfig } from "../api/config.ts";
import type { OrbitEvent } from "../api/types.ts";
import { WATCHED_EVENTS } from "./mapping.ts";

const POLL_MS = 3000;

/**
 * Live events of the bus (§2). Inside Tauri they arrive as app events (the shell re-emits every
 * bus event as `orbit:event`; dotted names are not valid Tauri event names); in the browser a WebSocket cannot send the `X-Orbit-Token` header,
 * so it polls `GET /api/events?since=` and drops what it already saw.
 */
export function useOrbitEvents(onEvent: (event: OrbitEvent) => void) {
  const handler = useRef(onEvent);
  handler.current = onEvent;

  useEffect(() => {
    let stopped = false;
    const seen = new Set<string>();
    const deliver = (event: OrbitEvent) => {
      if (stopped || seen.has(event.id)) return;
      seen.add(event.id);
      handler.current(event);
    };
    const cleanups: Array<() => void> = [];

    if (insideTauri()) {
      void import("@tauri-apps/api/event").then(async ({ listen }) => {
        const off = await listen<OrbitEvent>("orbit:event", (e) => {
          if ((WATCHED_EVENTS as readonly string[]).includes(e.payload.name)) deliver(e.payload);
        });
        if (stopped) off();
        else cleanups.push(off);
      });
    } else {
      let since = new Date().toISOString();
      const timer = window.setInterval(async () => {
        try {
          const api = createClient(await resolveApiConfig());
          const events = await api.listEvents(since);
          for (const e of events) {
            if (e.at > since) since = e.at;
            deliver(e);
          }
        } catch {
          // Offline: the main views already say so; the next tick tries again.
        }
      }, POLL_MS);
      cleanups.push(() => window.clearInterval(timer));
    }

    return () => {
      stopped = true;
      cleanups.forEach((fn) => fn());
    };
  }, []);
}
