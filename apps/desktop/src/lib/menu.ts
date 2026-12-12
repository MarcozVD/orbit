/**
 * The views each profile shows in the sidebar (T45, inside T42). Pure: the caller passes the store.
 *
 * HUECO: the default menu of each trade should come from the profile package (`profiles.json`, T44);
 * until the core declares it, the defaults live here, keyed by `ProfileKind`. The person's own changes
 * (added / removed / reordered views) are a UI preference kept per profile in local storage.
 */

import type { KeyValueStore } from "../board/sections.ts";

export type MenuView = "home" | "today" | "inbox" | "calendar" | "workflows" | "agents";

/** Every view that can go in the menu, in catalogue order. `home` is always there. */
export const MENU_CATALOG: readonly MenuView[] = ["home", "today", "inbox", "calendar", "workflows", "agents"];

const ALL: MenuView[] = [...MENU_CATALOG];
const PLAIN: MenuView[] = ["home", "today", "inbox", "calendar"];

/** Default menu per kind of profile. A person's saved menu still takes precedence. */
export const DEFAULT_MENU: Record<string, MenuView[]> = {
  lawyer: ALL,
  student: ALL,
  developer: ["home", "today", "agents", "workflows", "inbox", "calendar"],
  accountant: [...PLAIN, "workflows", "agents"],
  personal: PLAIN,
  custom: PLAIN,
};

const key = (profileId: string) => `orbit.menu.${profileId}`;

const isView = (v: unknown): v is MenuView => typeof v === "string" && (MENU_CATALOG as readonly string[]).includes(v);

/** The menu of a profile: the saved one if valid, else the default of its kind. `home` always first. */
export function loadMenu(store: KeyValueStore, profileId: string, kind: string): MenuView[] {
  let views: MenuView[] = profileId === "profile:doctor" ? [...PLAIN, "agents"] : DEFAULT_MENU[kind] ?? PLAIN;
  const raw = store.getItem(key(profileId));
  if (raw) {
    try {
      const parsed: unknown = JSON.parse(raw);
      if (Array.isArray(parsed)) views = parsed.filter(isView);
    } catch {
      // A broken value falls back to the default.
    }
  }
  const unique = [...new Set(views)].filter((v) => v !== "home");
  return ["home", ...unique];
}

export function saveMenu(store: KeyValueStore, profileId: string, views: MenuView[]): void {
  store.setItem(key(profileId), JSON.stringify(views.filter(isView)));
}

export function addView(views: MenuView[], view: MenuView): MenuView[] {
  return views.includes(view) ? views : [...views, view];
}

export function removeView(views: MenuView[], view: MenuView): MenuView[] {
  return view === "home" ? views : views.filter((v) => v !== view);
}

/** Moves a view one place up (-1) or down (+1); `home` stays first. */
export function moveView(views: MenuView[], view: MenuView, delta: -1 | 1): MenuView[] {
  const i = views.indexOf(view);
  const j = i + delta;
  if (i <= 0 || j <= 0 || j >= views.length) return views;
  const next = [...views];
  [next[i], next[j]] = [next[j] as MenuView, next[i] as MenuView];
  return next;
}
