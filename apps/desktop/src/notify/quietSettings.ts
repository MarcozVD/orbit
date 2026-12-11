/**
 * The quiet-hours setting as one small observable store (T31).
 *
 * The core owns the value; this module keeps the last read copy so the notification bridge and
 * the settings screen share it without passing props through the whole app. A cold start uses
 * the documented default until the API answers.
 */

import { useSyncExternalStore } from "react";
import type { QuietHours } from "@orbit/shared";
import { createClient, type OrbitClient } from "../api/client.ts";
import { resolveApiConfig } from "../api/config.ts";
import { DEFAULT_QUIET_HOURS } from "./quiet.ts";

let current: QuietHours = DEFAULT_QUIET_HOURS;
let client: OrbitClient | null = null;
const listeners = new Set<() => void>();

function emit() {
  for (const listener of listeners) listener();
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

/** The latest known window, for code outside React (the toast path). */
export function currentQuietHours(): QuietHours {
  return current;
}

/** React binding: re-renders when the window changes here or through a save. */
export function useQuietHours(): QuietHours {
  return useSyncExternalStore(subscribe, currentQuietHours, currentQuietHours);
}

async function getClient(): Promise<OrbitClient> {
  if (!client) client = createClient(await resolveApiConfig());
  return client;
}

/** Reads the core once; a failed read keeps the default and the screen can still save. */
export async function loadQuietHours(): Promise<QuietHours> {
  try {
    current = await (await getClient()).quietHours();
    emit();
  } catch {
    // Offline or early boot: the default matches the core's own default.
  }
  return current;
}

/** Persists the window in the core and publishes the stored value. */
export async function saveQuietHours(next: QuietHours): Promise<QuietHours> {
  const saved = await (await getClient()).saveQuietHours(next);
  current = saved;
  emit();
  return saved;
}
