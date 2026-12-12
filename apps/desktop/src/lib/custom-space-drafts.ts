export type CustomSpaceView = "kanban" | "list";

/** Local layout draft. Its id is independent of a Space id in the task database. */
export interface CustomSpaceDraft {
  id: string;
  name: string;
  view: CustomSpaceView;
}

const KEY = "orbit.desktop.custom-space-drafts.v1";
type DraftStorage = Pick<Storage, "getItem" | "setItem">;

function key(profileId: string) {
  if (!profileId.trim()) throw new Error("Selecciona un perfil para el espacio.");
  return `${KEY}.${encodeURIComponent(profileId)}`;
}

function parseDraft(value: unknown): CustomSpaceDraft | null {
  if (typeof value !== "object" || value === null) return null;
  const draft = value as Record<string, unknown>;
  const name = typeof draft.name === "string" ? draft.name.trim() : "";
  if (!name || name.length > 80 || [...name].some((character) => character.charCodeAt(0) < 32 || character.charCodeAt(0) === 127)) {
    return null;
  }
  if (typeof draft.id !== "string" || !draft.id.trim() || draft.id.length > 80) return null;
  if (draft.view !== "kanban" && draft.view !== "list") return null;
  return { id: draft.id, name, view: draft.view };
}

function readDrafts(storage: DraftStorage, profileKey: string): CustomSpaceDraft[] {
  const saved: unknown = JSON.parse(storage.getItem(profileKey) ?? "[]");
  if (!Array.isArray(saved)) throw new Error("Formato de espacios inválido.");
  return saved.map(parseDraft).filter((draft): draft is CustomSpaceDraft => draft !== null);
}

export function listCustomSpaceDrafts(storage: DraftStorage, profileId: string): CustomSpaceDraft[] {
  const profileKey = key(profileId);
  try {
    return readDrafts(storage, profileKey);
  } catch {
    throw new Error("No se pudieron leer los borradores de espacios.");
  }
}

export function saveCustomSpaceDraft(
  storage: DraftStorage,
  profileId: string,
  draft: CustomSpaceDraft,
): CustomSpaceDraft {
  const validated = parseDraft(draft);
  if (!validated) throw new Error("Escribe un nombre válido y escoge Tablero o Lista.");
  const profileKey = key(profileId);
  try {
    const drafts = readDrafts(storage, profileKey);
    const index = drafts.findIndex((entry) => entry.id === draft.id);
    if (index === -1) drafts.push(validated);
    else drafts[index] = validated;
    storage.setItem(profileKey, JSON.stringify(drafts));
  } catch {
    throw new Error("No se pudo guardar el borrador de espacio en este equipo.");
  }
  return validated;
}
