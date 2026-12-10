import type { Actor, Item, Project } from "@orbit/shared";

/** Fields the server fills in itself on create (`CONTRATOS.md` §3: `CreateItem`). */
type ServerFilled = "id" | "created_by" | "updated_by" | "created_at" | "updated_at";

/** `POST /api/items` body: an `Item` without `id`, `created_*` and `updated_*`. */
export type CreateItem = Omit<Item, ServerFilled>;

/** `PATCH /api/items/:id` body: every field optional. */
export type UpdateItem = Partial<CreateItem>;

/**
 * `POST /api/projects` body.
 * HUECO: `CONTRATOS.md` §3 names `CreateProject` without listing its fields; we send the
 * minimum (name, description, space, status) and let the server default the rest.
 */
export type CreateProject = Pick<Project, "name" | "space_id"> & Partial<Pick<Project, "description" | "status">>;

export interface ApiConfig {
  baseUrl: string;
  token: string;
}

/**
 * An event of the bus (`CONTRATOS.md` §1 "Event"). HUECO: the generated types do not include
 * `Event` yet, so the shape is written here from the contract until `gen-types` exports it.
 */
export interface OrbitEvent {
  id: string;
  name: string;
  actor: Actor;
  payload: Record<string, unknown>;
  at: string;
}
