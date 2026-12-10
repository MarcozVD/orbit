import type { Item, Project } from "@orbit/shared";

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
