/** Per-profile persistence of workflows in localStorage (T24). Values are re-validated on read. */

import { workflowSchema, type Workflow } from "./model.ts";

export interface WorkflowStore {
  list(): Workflow[];
  find(id: string): Workflow | undefined;
  /** Inserts or replaces by id. */
  save(workflow: Workflow): void;
  remove(id: string): void;
  /** Counts one execution; returns the updated workflow (or undefined if it disappeared). */
  incrementRuns(id: string): Workflow | undefined;
}

export function workflowsKey(profileId: string): string {
  return `orbit.workflows.${profileId}`;
}

export function createWorkflowStore(storage: Storage, profileId: string): WorkflowStore {
  const key = workflowsKey(profileId);

  const read = (): Workflow[] => {
    try {
      const raw = storage.getItem(key);
      if (!raw) return [];
      const parsed: unknown = JSON.parse(raw);
      if (!Array.isArray(parsed)) return [];
      return parsed.flatMap((entry) => {
        const result = workflowSchema.safeParse(entry);
        return result.success ? [result.data] : [];
      });
    } catch {
      return [];
    }
  };

  const write = (workflows: Workflow[]) => {
    try {
      storage.setItem(key, JSON.stringify(workflows));
      if (typeof window !== "undefined") window.dispatchEvent(new Event("orbit:workflows"));
    } catch {
      // Quota or private mode: the in-memory list still works for this session.
    }
  };

  return {
    list: read,
    find: (id) => read().find((workflow) => workflow.id === id),
    save(workflow) {
      const workflows = read();
      const index = workflows.findIndex((entry) => entry.id === workflow.id);
      if (index >= 0) workflows[index] = workflow;
      else workflows.push(workflow);
      write(workflows);
    },
    remove(id) {
      write(read().filter((workflow) => workflow.id !== id));
    },
    incrementRuns(id) {
      const workflows = read();
      const index = workflows.findIndex((workflow) => workflow.id === id);
      if (index < 0) return undefined;
      workflows[index] = { ...workflows[index], runs: workflows[index].runs + 1 };
      write(workflows);
      return workflows[index];
    },
  };
}
