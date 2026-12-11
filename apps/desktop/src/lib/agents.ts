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


interface Activity {
  items: Item[];
  runs: Run[];
  questions: Question[];
}

interface ScopeOption {
  id: string;
  name: string;
}

export function agentScopes(data: Activity, projects: ScopeOption[]) {
  const labels = new Map(projects.map(({ id, name }) => [id, name]));
  const projectIds = new Set([...data.items, ...data.runs, ...data.questions].flatMap((entry) => entry.project_id ? [entry.project_id] : []));
  const agents = new Map<string, string>();
  for (const item of data.items) {
    if (item.assignee?.kind === "agent" || item.assignee?.kind === "orchestrator") agents.set(item.assignee.id, item.assignee.name);
  }
  for (const run of data.runs) agents.set(run.agent_id, run.agent_name);
  for (const question of data.questions) agents.set(question.from.id, question.from.name);
  const sorted = (options: ScopeOption[]) => options.sort((a, b) => a.name.localeCompare(b.name, "es"));
  return {
    projects: sorted([...projectIds].map((id) => ({ id, name: labels.get(id) ?? (id === TEAM_PROJECT_ID ? "Equipo Orbit" : id) }))),
    agents: sorted([...agents].map(([id, name]) => ({ id, name }))),
  };
}

export function filterAgentActivity(data: Activity, scope: "feed" | "project" | "agent", id?: string): Activity {
  if (scope === "project") {
    return {
      items: data.items.filter((item) => item.project_id === id),
      runs: data.runs.filter((run) => run.project_id === id),
      questions: data.questions.filter((question) => question.project_id === id),
    };
  }
  if (scope === "agent") {
    const runs = data.runs.filter((run) => run.agent_id === id);
    const linked = new Set(runs.map((run) => run.item_id));
    return {
      items: data.items.filter((item) => item.assignee?.id === id || linked.has(item.id)),
      runs,
      questions: data.questions.filter((question) => question.from.id === id),
    };
  }
  return data;
}

export function kanbanTasks(items: Item[]) {
  const groups = new Map(groupTasks(items.filter((item) => item.kind === "task")).map((group) => [group.status, group.tasks]));
  const todo = [...(groups.get("todo") ?? []), ...(groups.get("backlog") ?? [])];
  const doing = [...(groups.get("in_progress") ?? []), ...(groups.get("blocked") ?? [])];
  const newestFirst = (a: Item, b: Item) => Date.parse(b.updated_at) - Date.parse(a.updated_at);
  const finished = [...(groups.get("done") ?? [])].sort(newestFirst);
  const history = [...finished.slice(5), ...(groups.get("cancelled") ?? [])].sort(newestFirst);
  return {
    columns: [
      { id: "todo" as const, tasks: todo, count: todo.length },
      { id: "doing" as const, tasks: doing, count: doing.length },
      { id: "done" as const, tasks: finished.slice(0, 5), count: finished.length },
    ],
    history,
  };
}

export function questionsByAgent(questions: Question[]) {
  const groups = new Map<string, ScopeOption & { entries: Question[] }>();
  for (const question of sortQuestions(questions)) {
    const { id, name } = question.from;
    const group = groups.get(id) ?? { id, name, entries: [] };
    group.entries.push(question);
    groups.set(id, group);
  }
  return [...groups.values()];
}

/** The feed includes bridge tasks and tasks involving an agent through ownership or a run. */
export function activityTasks(items: Item[], runs: Run[]): Item[] {
  const linked = new Set(runs.map((run) => run.item_id));
  return items.filter((item) => item.kind === "task" && (
    item.source === "agent" || item.source === "bridge" ||
    item.assignee?.kind === "agent" || item.assignee?.kind === "orchestrator" ||
    linked.has(item.id)
  ));
}
