/**
 * Notices that wait for an answer inside the app (T22): Sí / No / Otra hora.
 *
 * The store is module-level so the event bridge can add a notice and the answer card (mounted
 * once at the root) can render it without threading props through the board.
 */

import { useSyncExternalStore } from "react";

export interface PendingNotice {
  /** Notice id from `notice.sent`. */
  id: string;
  /** `proposed_block.id` the contract needs for `SÍ`/`NO`. */
  blockId: string;
  /** The message the person already saw. */
  message: string;
}

let items: PendingNotice[] = [];
const listeners = new Set<() => void>();

function emit() {
  listeners.forEach((listener) => listener());
}

export function addPendingNotice(notice: PendingNotice): void {
  if (items.some((item) => item.id === notice.id)) return;
  items = [...items, notice];
  emit();
}

export function removePendingNotice(id: string): void {
  const next = items.filter((item) => item.id !== id);
  if (next.length === items.length) return;
  items = next;
  emit();
}

export function pendingNotices(): PendingNotice[] {
  return items;
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  return () => void listeners.delete(listener);
}

export function usePendingNotices(): PendingNotice[] {
  return useSyncExternalStore(subscribe, pendingNotices, pendingNotices);
}

/** Drop cards from the previous profile when the workspace switches. */
export function resetPendingNotices(): void {
  items = [];
  emit();
}

/** A workflow the assistant proposed: the card is the only door to execution (T24b). */
export interface WorkflowOffer {
  id: string;
  name: string;
  steps: string[];
  variables: string[];
  values: Record<string, string>;
  onExecute: (values: Record<string, string>) => Promise<void>;
}

let offers: WorkflowOffer[] = [];
const offerListeners = new Set<() => void>();

function emitOffers() {
  offerListeners.forEach((listener) => listener());
}

export function addWorkflowOffer(offer: WorkflowOffer): void {
  offers = [offer];
  emitOffers();
}

export function removeWorkflowOffer(id: string): void {
  const next = offers.filter((offer) => offer.id !== id);
  if (next.length === offers.length) return;
  offers = next;
  emitOffers();
}

export function workflowOffers(): WorkflowOffer[] {
  return offers;
}

function subscribeOffers(listener: () => void): () => void {
  offerListeners.add(listener);
  return () => void offerListeners.delete(listener);
}

export function useWorkflowOffers(): WorkflowOffer[] {
  return useSyncExternalStore(subscribeOffers, workflowOffers, workflowOffers);
}

export function resetWorkflowOffers(): void {
  offers = [];
  emitOffers();
}
