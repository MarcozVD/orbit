import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import type { Calculation, Item, ItemStatus, Profile, Project, Space } from "@orbit/shared";
import { createClient, ApiError, type OrbitClient } from "../api/client.ts";
import { resolveApiConfig } from "../api/config.ts";
import type { CreateItem, CreateProject, UpdateItem } from "../api/types.ts";
import { isoDay } from "../lib/dates.ts";
import { reuseUnchanged } from "../lib/records.ts";

type Phase = "loading" | "ready" | "error";

export interface OrbitData {
  phase: Phase;
  /** `true` when the server could not be reached (as opposed to answering with an error). */
  offline: boolean;
  profiles: Profile[];
  profile: Profile | null;
  spaces: Space[];
  items: Item[];
  projects: Project[];
  today: string;
  reload: () => Promise<void>;
  createItem: (input: CreateItem) => Promise<Item>;
  updateItem: (id: string, patch: UpdateItem) => Promise<Item>;
  deleteItem: (id: string) => Promise<void>;
  moveItem: (id: string, status: ItemStatus) => Promise<void>;
  createProject: (input: CreateProject) => Promise<Project>;
  selectProfile: (id: string) => Promise<void>;
  loadCalculation: (itemId: string) => Promise<Calculation | null>;
}

const Ctx = createContext<OrbitData | null>(null);

export function useOrbit(): OrbitData {
  const value = useContext(Ctx);
  if (!value) throw new Error("useOrbit must be used inside <OrbitProvider>");
  return value;
}

const PROFILE_KEY = "orbit.profile";
const REFRESH_MS = 15_000;

export function OrbitProvider({ children }: { children: ReactNode }) {
  const [phase, setPhase] = useState<Phase>("loading");
  const [offline, setOffline] = useState(false);
  const [profiles, setProfiles] = useState<Profile[]>([]);
  const [profileId, setProfileId] = useState<string | null>(() => window.localStorage.getItem(PROFILE_KEY));
  const [spaces, setSpaces] = useState<Space[]>([]);
  const [items, setItems] = useState<Item[]>([]);
  const [projects, setProjects] = useState<Project[]>([]);
  const [today, setToday] = useState(() => isoDay(new Date()));
  const clientRef = useRef<OrbitClient | null>(null);
  const loaded = useRef(false);
  const revision = useRef(0);

  const getClient = useCallback(async (): Promise<OrbitClient> => {
    if (!clientRef.current) clientRef.current = createClient(await resolveApiConfig());
    return clientRef.current;
  }, []);

  const fetchAll = useCallback(
    async (wanted: string | null) => {
      const api = await getClient();
      const all = await api.listProfiles();
      // No stored choice means the person has not picked a trade yet: the app shows the onboarding.
      const chosen = all.find((p) => p.id === wanted && p.available) ?? null;
      let sp = chosen ? await api.listSpaces(chosen.id) : [];
      // A fresh database has the profiles but none of their spaces until a profile is applied.
      if (chosen && sp.length === 0) sp = (await api.applyProfile(chosen.id)).spaces;
      const spaceIds = new Set(sp.map((s) => s.id));
      const [its, prs] = await Promise.all([api.listItems(), api.listProjects()]);
      return {
        all,
        chosen,
        spaces: sp,
        items: its.filter((i) => spaceIds.has(i.space_id)),
        projects: prs.filter((p) => spaceIds.has(p.space_id)),
      };
    },
    [getClient],
  );

  const reload = useCallback(async () => {
    const requestRevision = ++revision.current;
    const silent = loaded.current;
    if (!silent) setPhase("loading");
    try {
      const data = await fetchAll(profileId);
      if (revision.current !== requestRevision) return;
      setProfiles((previous) => reuseUnchanged(previous, data.all));
      setSpaces((previous) => reuseUnchanged(previous, data.spaces));
      setItems((previous) => reuseUnchanged(previous, data.items));
      setProjects((previous) => reuseUnchanged(previous, data.projects));
      if (data.chosen && data.chosen.id !== profileId) setProfileId(data.chosen.id);
      setToday(isoDay(new Date()));
      setOffline(false);
      setPhase("ready");
      loaded.current = true;
    } catch (e) {
      if (revision.current !== requestRevision) return;
      setOffline(e instanceof ApiError && e.status === 0);
      // A failed background refresh keeps what is on screen; only the first load shows the error.
      if (!silent) setPhase("error");
    }
  }, [fetchAll, profileId]);

  useEffect(() => {
    void reload();
    const timer = window.setInterval(() => void reload(), REFRESH_MS);
    const onFocus = () => void reload();
    const onRefresh = () => void reload();
    window.addEventListener("focus", onFocus);
    // Notices responded from the answer card ask for an immediate refresh (T22).
    window.addEventListener("orbit:refresh", onRefresh);
    return () => {
      window.clearInterval(timer);
      window.removeEventListener("focus", onFocus);
      window.removeEventListener("orbit:refresh", onRefresh);
    };
  }, [reload]);

  const createItem = useCallback(
    async (input: CreateItem) => {
      const item = await (await getClient()).createItem(input);
      revision.current += 1;
      setItems((prev) => prev.some((existing) => existing.id === item.id) ? prev : [...prev, item]);
      return item;
    },
    [getClient],
  );

  const updateItem = useCallback(
    async (id: string, patch: UpdateItem) => {
      const item = await (await getClient()).updateItem(id, patch);
      revision.current += 1;
      setItems((prev) => prev.map((i) => (i.id === id ? item : i)));
      return item;
    },
    [getClient],
  );

  const moveItem = useCallback(
    async (id: string, status: ItemStatus) => {
      const item = await (await getClient()).moveItem(id, status);
      revision.current += 1;
      setItems((prev) => prev.map((i) => (i.id === id ? item : i)));
    },
    [getClient],
  );

  const deleteItem = useCallback(async (id: string) => {
    await (await getClient()).deleteItem(id);
    revision.current += 1;
    setItems((previous) => previous.filter((item) => item.id !== id));
  }, [getClient]);

  const createProject = useCallback(
    async (input: CreateProject) => {
      const project = await (await getClient()).createProject(input);
      revision.current += 1;
      setProjects((prev) => prev.some((existing) => existing.id === project.id) ? prev : [...prev, project]);
      return project;
    },
    [getClient],
  );

  const selectProfile = useCallback(
    async (id: string) => {
      await (await getClient()).applyProfile(id);
      window.localStorage.setItem(PROFILE_KEY, id);
      revision.current += 1;
      loaded.current = true; // keep the current screen while the new profile loads
      setProfileId(id);
    },
    [getClient],
  );

  const loadCalculation = useCallback(
    async (itemId: string) => (await (await getClient()).getItem(itemId)).calculation,
    [getClient],
  );

  const profile = useMemo(() => profiles.find((p) => p.id === profileId) ?? null, [profiles, profileId]);

  const value = useMemo<OrbitData>(
    () => ({
      phase, offline, profiles, profile, spaces, items, projects, today,
      reload, createItem, updateItem, deleteItem, moveItem, createProject, selectProfile, loadCalculation,
    }),
    [phase, offline, profiles, profile, spaces, items, projects, today, reload, createItem, updateItem, deleteItem, moveItem, createProject, selectProfile, loadCalculation],
  );

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}
