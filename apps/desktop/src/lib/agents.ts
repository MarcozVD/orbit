import type { Item, ItemStatus, Question, Run } from "@orbit/shared";

/** Project the file bridge creates for the agent team (`crates/store/src/bridge.rs`). */
export const TEAM_PROJECT_ID = "project:orbit-team";

/** Order of the status groups in the Agents module. */
export const STATUS_ORDER: ItemStatus[] = ["in_progress", "blocked", "todo", "backlog", "done", "cancelled"];

export interface TaskGroup {
  status: ItemStatus;
  tasks: Item[];
}

/** Tasks of the team grouped by status (in `STATUS_ORDER`), empty groups left out, each sorted by title. */
export function groupTasks(items: Item[]): TaskGroup[] {
  return STATUS_ORDER.map((status) => ({
    status,
    tasks: items.filter((i) => i.status === status).sort((a, b) => a.title.localeCompare(b.title, "es", { numeric: true })),
  })).filter((g) => g.tasks.length > 0);
}

export interface AgentRuns {
  agentId: string;
  agentName: string;
  /** Newest first. */
  runs: Run[];
}

/** Recent runs per agent, newest first, `limit` runs each; agents with the newest activity first. */
export function runsByAgent(runs: Run[], limit = 4): AgentRuns[] {
  const byAgent = new Map<string, AgentRuns>();
  for (const run of [...runs].sort((a, b) => b.started_at.localeCompare(a.started_at))) {
    const entry = byAgent.get(run.agent_id) ?? { agentId: run.agent_id, agentName: run.agent_name, runs: [] };
    if (entry.runs.length < limit) entry.runs.push(run);
    byAgent.set(run.agent_id, entry);
  }
  return [...byAgent.values()].sort((a, b) => (b.runs[0]?.started_at ?? "").localeCompare(a.runs[0]?.started_at ?? ""));
}

/** Pending questions first (oldest first, they wait longest), then the answered ones, newest first. */
export function sortQuestions(questions: Question[]): Question[] {
  const pending = questions.filter((q) => q.state === "pending").sort((a, b) => a.asked_at.localeCompare(b.asked_at));
  const rest = questions.filter((q) => q.state !== "pending").sort((a, b) => b.asked_at.localeCompare(a.asked_at));
  return [...pending, ...rest];
}
