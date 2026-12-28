import type { Calculation } from "@orbit/shared";
import type { OrbitApiClient } from "../assistant/api.ts";
import type { OrbitData } from "../data/OrbitProvider.tsx";

type Actions = Pick<OrbitData, "createItem" | "reload"> & Pick<OrbitApiClient, "calculateItemDeadline">;

export async function saveDeadline(actions: Actions, calc: Calculation, title: string, spaceId: string, existingId?: string) {
  const id = existingId ?? (await actions.createItem({
    kind: "deadline",
    title: title.trim(),
    space_id: spaceId,
    due_date: calc.result.due_date,
    status: "todo",
    priority: "medium",
    source: "manual",
    description: null,
    project_id: null,
    assignee: null,
    starts_at: null,
    ends_at: null,
    calculation_id: null,
    estimated_minutes: null,
    tags: [],
    depends_on: [],
    recurrence: null,
  })).id;

  // Once the item exists, retries must only attach the calculation.
  try {
    await actions.calculateItemDeadline(id, calc.request);
    return { id, linked: true };
  } catch {
    return { id, linked: false };
  } finally {
    await actions.reload();
  }
}
