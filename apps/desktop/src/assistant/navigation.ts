/**
 * Where the assistant sends the app while it works (T34).
 *
 * A tool cannot touch React, so it publishes a target here; the workspace listens and switches
 * the view, then highlights the item the assistant created. The last target stays for late
 * subscribers (for example, a view that mounts after the switch).
 */

export interface AssistantNavigation {
  /** `home`, `calendar`, `inbox`, `agents`, `settings`, `space:<id>` or `project:<id>`. */
  section: string;
  /** Optional item to highlight once the view has painted it. */
  itemId?: string;
  nonce: number;
}

let pending: AssistantNavigation | null = null;
const listeners = new Set<(target: AssistantNavigation) => void>();
let nonce = 0;

export function requestNavigation(section: string, itemId?: string): AssistantNavigation {
  nonce += 1;
  pending = { section, ...(itemId ? { itemId } : {}), nonce };
  for (const listener of listeners) listener(pending);
  return pending;
}

export function lastNavigation(): AssistantNavigation | null {
  return pending;
}

export function subscribeNavigation(listener: (target: AssistantNavigation) => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}
