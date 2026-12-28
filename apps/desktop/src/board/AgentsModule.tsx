import { useCallback, useEffect, useMemo, useState, type FormEvent } from "react";
import type { Item, Project, Question, Run } from "@orbit/shared";
import { Badge, Button, Input, Select, Sheet, SheetContent, SheetHeader, SheetTitle, useToast } from "@orbit/ui";
import { Activity, Bot, ListTodo, MessageSquare } from "lucide-react";
import { createClient } from "../api/client.ts";
import { resolveApiConfig } from "../api/config.ts";
import { useOrbit } from "../data/OrbitProvider.tsx";
import { ErrorBlock, LoadingBlock } from "../components/States.tsx";
import { activityTasks, agentScopes, filterAgentActivity, kanbanTasks, questionsByAgent, runsByAgent } from "../lib/agents.ts";
import { clockOf, dayOf } from "../lib/dates.ts";
import { t, tDynamic } from "../i18n.ts";
import { AgentChainView } from "../views/AgentChainView.tsx";
import { usesDevelopmentAgents } from "../views/agent-chain.ts";
import { useBoard } from "./BoardContext.tsx";

const POLL_MS = 10_000;

interface Data {
  items: Item[];
  projects: Project[];
  runs: Run[];
  questions: Question[];
}

type Phase = { kind: "loading" } | { kind: "error"; offline: boolean } | { kind: "ready"; data: Data };

const RUN_TONE = { done: "ok", failed: "danger", cancelled: "neutral", running: "accent", queued: "neutral", waiting_approval: "warn", waiting_answer: "warn" } as const;

function QuestionCard({ question, onAnswered, focus }: { question: Question; onAnswered: (q: Question) => void; focus?: boolean }) {
  const toast = useToast();
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const pending = question.state === "pending";

  async function send(answer: string) {
    if (!answer.trim()) return;
    setBusy(true);
    try {
      const updated = await createClient(await resolveApiConfig()).answerQuestion(question.id, answer.trim());
      onAnswered(updated);
      toast(t("agents.answered"));
    } catch {
      toast(t("toast.failed"), "error");
    } finally {
      setBusy(false);
    }
  }

  const submit = (e: FormEvent) => {
    e.preventDefault();
    void send(text);
  };

  return (
    <li className={focus ? "rounded-control border border-foreground/40 bg-surface-2 px-3 py-2" : "rounded-control border border-border bg-surface-2 px-3 py-2"} data-question-state={question.state} data-question-id={question.id}>
      <div className="flex items-start justify-between gap-2">
        <p className="text-[13px] font-medium leading-snug">{question.text}</p>
        <Badge variant={pending ? "warn" : question.state === "answered" ? "ok" : "neutral"}>{tDynamic("question.state", question.state)}</Badge>
      </div>
      <p className="mt-0.5 text-xs text-muted-foreground">
        {dayOf(question.asked_at)} {clockOf(question.asked_at)}
      </p>
      {pending ? (
        <div className="mt-2 flex flex-wrap items-center gap-2">
          {question.options.length > 0 ? (
            <div className="flex flex-wrap gap-1.5">
              {question.options.map((o) => (
                <Button key={o} size="sm" variant="outline" disabled={busy} onClick={() => void send(o)}>
                  {o}
                </Button>
              ))}
            </div>
          ) : null}
          <form onSubmit={submit} className="flex min-w-[min(100%,18rem)] flex-1 gap-1.5">
            <Input value={text} onChange={(e) => setText(e.target.value)} placeholder={t("agents.answerPlaceholder")} aria-label={t("agents.answerPlaceholder")} className="h-8" />
            <Button variant="accent" type="submit" size="sm" disabled={busy || !text.trim()}>
              {t("agents.answer")}
            </Button>
          </form>
        </div>
      ) : null}
    </li>
  );
}

/** Adapter for any previously saved boards containing an Agents module. */
export function AgentsModule({ questionId, active = true }: { questionId?: string; active?: boolean } = {}) {
  const { selectedId, openItem } = useBoard();
  const { profile } = useOrbit();
  if (!profile) return null;
  if (!usesDevelopmentAgents(profile.kind)) return <AgentChainView profile={profile} />;
  return <AgentsView questionId={questionId} selectedId={selectedId} openItem={openItem} active={active} />;
}

type Scope = "feed" | "project" | "agent";
type Panel = "tasks" | "questions" | "runs";
const PANELS = ["tasks", "questions", "runs"] as const;
const METRICS = {
  tasks: { label: "agents.openTasks", icon: ListTodo },
  questions: { label: "agents.pendingQuestions", icon: MessageSquare },
  runs: { label: "agents.reportingAgents", icon: Activity },
} as const;
const SCOPES = ["feed", "project", "agent"] as const;
const EMPTY: Data = { items: [], projects: [], runs: [], questions: [] };
/** Each column shows this many tasks until "Ver todas" (T42 Q12): columns stay level and nothing runs off. */
const COLUMN_LIMIT = 5;

export function AgentsView({
  questionId, selectedId, openItem, page = false, active = true,
}: {
  questionId?: string;
  selectedId?: string | null;
  openItem: (item: Item) => void;
  page?: boolean;
  active?: boolean;
}) {
  const [phase, setPhase] = useState<Phase>({ kind: "loading" });
  const [scope, setScope] = useState<Scope>("feed");
  const [panel, setPanel] = useState<Panel>(questionId ? "questions" : "tasks");
  const [project, setProject] = useState("");
  const [agent, setAgent] = useState("");
  const [history, setHistory] = useState(false);
  const [expanded, setExpanded] = useState<Set<string>>(() => new Set());
  const toggleColumn = (id: string) =>
    setExpanded((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });

  const load = useCallback(async (silent: boolean, signal: AbortSignal) => {
    // Reopening must keep the question cards and their local drafts mounted.
    if (!silent) setPhase(previous => previous.kind === "ready" ? previous : { kind: "loading" });
    try {
      const api = createClient(await resolveApiConfig());
      if (signal.aborted) return;
      const [items, projects, runs, questions] = await Promise.all([api.listItems(), api.listProjects(), api.listRuns(), api.listQuestions()]);
      if (!signal.aborted) setPhase({ kind: "ready", data: { items: activityTasks(items, runs), projects, runs, questions } });
    } catch (e) {
      const offline = e instanceof Error && "status" in e && (e as { status: number }).status === 0;
      if (!silent && !signal.aborted) setPhase(previous => previous.kind === "ready" ? previous : { kind: "error", offline });
    }
  }, []);

  useEffect(() => {
    if (!active) return;
    const controller = new AbortController();
    const refresh = () => void load(true, controller.signal);
    void load(false, controller.signal);
    const timer = window.setInterval(refresh, POLL_MS);
    window.addEventListener("orbit:refresh", refresh);
    return () => {
      controller.abort();
      window.clearInterval(timer);
      window.removeEventListener("orbit:refresh", refresh);
    };
  }, [active, load]);

  useEffect(() => {
    if (questionId) {
      setScope("feed");
      setPanel("questions");
    }
  }, [questionId]);

  const data = phase.kind === "ready" ? phase.data : EMPTY;
  const options = useMemo(() => agentScopes(data, data.projects), [data]);
  const currentProject = options.projects.some((option) => option.id === project) ? project : options.projects[0]?.id;
  const currentAgent = options.agents.some((option) => option.id === agent) ? agent : options.agents[0]?.id;
  const activity = useMemo(() => filterAgentActivity(data, scope, scope === "project" ? currentProject : currentAgent), [data, scope, currentProject, currentAgent]);
  const kanban = useMemo(() => kanbanTasks(activity.items), [activity.items]);
  const questions = useMemo(() => questionsByAgent(activity.questions), [activity.questions]);
  const agents = useMemo(() => runsByAgent(activity.runs), [activity.runs]);
  const counts = {
    tasks: kanban.columns[0].count + kanban.columns[1].count,
    questions: activity.questions.filter((question) => question.state === "pending").length,
    runs: agents.length,
  };

  useEffect(() => {
    if (!questionId || panel !== "questions" || scope !== "feed") return;
    const target = [...document.querySelectorAll<HTMLElement>("[data-question-id]")].find(
      (element) => element.dataset.questionId === questionId,
    );
    target?.scrollIntoView({ block: "nearest" });
  }, [questionId, panel, scope, data.questions.length]);

  const replace = (q: Question) =>
    setPhase((p) => (p.kind === "ready" ? { kind: "ready", data: { ...p.data, questions: p.data.questions.map((x) => (x.id === q.id ? q : x)) } } : p));

  const taskList = (tasks: Item[]) => (
    <ul className="space-y-2">
      {tasks.map((task) => (
        <li key={task.id}>
          <button type="button" data-item-id={task.id} onClick={() => { setHistory(false); openItem(task); }} className={`w-full cursor-pointer rounded-control border bg-surface-2 px-3 py-2.5 text-left transition-colors hover:bg-muted ${selectedId === task.id ? "border-foreground/40" : "border-border"}`}>
            <span className="line-clamp-2 break-words text-[13px] font-medium leading-snug">{task.title}</span>
            <span className="mt-1 block text-xs text-muted-foreground">
              {task.assignee?.name ?? t("agents.unassigned")}
              {task.status === "blocked" || task.status === "cancelled" ? ` · ${tDynamic("status", task.status)}` : ""}
            </span>
          </button>
        </li>
      ))}
    </ul>
  );

  const filters = (
    <div className="flex flex-wrap items-center gap-2">
        <div className="flex gap-1 rounded-card border border-border bg-surface-2 p-1 relief-inset" role="group" aria-label={t("agents.scope")}>
          {SCOPES.map((key) => (
            <Button key={key} size="sm" variant={scope === key ? "outline" : "ghost"} aria-pressed={scope === key} onClick={() => setScope(key)}>
              {t(`agents.scope.${key}`)}
            </Button>
          ))}
        </div>
        {scope !== "feed" && (
          <Select
            className="w-auto max-w-full"
            aria-label={t(`agents.scope.${scope}`)}
            value={(scope === "project" ? currentProject : currentAgent) ?? ""}
            onChange={(e) => (scope === "project" ? setProject : setAgent)(e.target.value)}
          >
            {(scope === "project" ? options.projects : options.agents).map(({ id, name }) => <option key={id} value={id}>{name}</option>)}
          </Select>
        )}
    </div>
  );

  return (
    <div className={page ? "orbit-scroll flex h-full min-h-0 flex-col gap-4 px-6 py-5" : "flex flex-col gap-4"}>
      {page && (
        <header className="flex shrink-0 flex-wrap items-center justify-between gap-3" data-reveal>
          <p className="flex items-center gap-2 text-[13px] text-muted-foreground"><Bot className="size-4" aria-hidden="true" />{t("agents.subtitle")}</p>
          {filters}
        </header>
      )}
      {!page && filters}
      {page ? (
        <div className="grid shrink-0 grid-cols-3 gap-3" role="group" aria-label={t("section.agents")} data-reveal>
          {PANELS.map((key) => {
            const { icon: Icon, label } = METRICS[key];
            return (
              <button key={key} type="button" aria-label={t(`agents.${key}`)} aria-pressed={panel === key} onClick={() => setPanel(key)}
                className={`flex min-w-0 cursor-pointer items-center justify-between gap-2 rounded-card border px-4 py-3 text-left transition-[background-color,box-shadow] focus-visible:outline-2 focus-visible:outline-ring ${panel === key ? "border-foreground/25 bg-surface-2 relief-pressed" : "border-border bg-surface-2 relief hover:bg-muted"}`}>
                <span>
                  <span className="block text-[13px] text-muted-foreground">{t(label)}</span>
                  <span className="mt-1 block text-2xl font-semibold leading-none tabular-nums">{phase.kind === "ready" ? counts[key] : "—"}</span>
                </span>
                <span className="hidden size-9 shrink-0 items-center justify-center rounded-control border border-border bg-surface text-muted-foreground sm:flex" aria-hidden="true">
                  <Icon className="size-4" strokeWidth={1.5} />
                </span>
              </button>
            );
          })}
        </div>
      ) : <div className="flex shrink-0 gap-1 border-b border-border" role="group" aria-label={t("section.agents")}>
        {PANELS.map((key) => (
          <button key={key} type="button" aria-pressed={panel === key} onClick={() => setPanel(key)} className={`cursor-pointer border-b-2 px-3 py-2 text-sm font-medium ${key === panel ? "border-foreground text-foreground" : "border-transparent text-muted-foreground hover:text-foreground"}`}>
            {t(`agents.${key}`)}
            {key === "questions" && activity.questions.some((q) => q.state === "pending") && <span className="ml-2 text-xs">{activity.questions.filter((q) => q.state === "pending").length}</span>}
          </button>
        ))}
      </div>}

      {phase.kind === "loading" && <LoadingBlock />}
      {phase.kind === "error" && <ErrorBlock offline={phase.offline} onRetry={() => void load(false, new AbortController().signal)} />}

      {phase.kind === "ready" && panel === "tasks" && (
        <section className={page ? "grid shrink-0 auto-cols-[minmax(240px,1fr)] grid-flow-col items-stretch gap-3 overflow-x-auto" : "grid gap-3"} aria-label={t("agents.tasks")}>
          {kanban.columns.map(({ id, tasks, count }) => {
            const open = expanded.has(id);
            const shown = open ? tasks : tasks.slice(0, COLUMN_LIMIT);
            const more = tasks.length - shown.length;
            return (
              <div key={id} className="panel flex min-h-0 flex-col" data-reveal>
                <h2 className="flex shrink-0 items-center gap-2 border-b border-border px-3 py-2.5 text-[13px] font-medium">
                  <span className={`size-1.5 rounded-full ${id === "doing" ? "bg-warn" : id === "done" ? "bg-ok" : "bg-muted-foreground"}`} aria-hidden="true" />
                  {t(`agents.column.${id}`)}
                  <span className="ml-auto text-xs font-normal tabular-nums text-muted-foreground">{count}</span>
                </h2>
                <div className={`flex-1 p-2 ${open ? "orbit-scroll max-h-[60vh]" : ""}`}>
                  {tasks.length ? taskList(shown) : <p className="px-1 py-2 text-xs text-muted-foreground">{t("agents.tasks.none")}</p>}
                </div>
                {(more > 0 || open || (id === "done" && kanban.history.length > 0)) && (
                  <div className="flex shrink-0 items-center gap-1 border-t border-border p-1.5">
                    {more > 0 || open ? (
                      <Button size="sm" variant="ghost" className="text-[13px]" aria-expanded={open} onClick={() => toggleColumn(id)}>
                        {open ? t("agents.showLess") : `${t("agents.showAll")} (${tasks.length})`}
                      </Button>
                    ) : null}
                    {id === "done" && kanban.history.length > 0 && (
                      <Button size="sm" variant="ghost" className="ml-auto text-[13px] text-muted-foreground" onClick={() => setHistory(true)}>{t("agents.history")} ({kanban.history.length})</Button>
                    )}
                  </div>
                )}
              </div>
            );
          })}
        </section>
      )}

      {phase.kind === "ready" && panel === "questions" && (
        <section aria-label={t("agents.questions")}>
          {questions.length === 0 && <p className="panel p-4 text-[13px] text-muted-foreground">{t("agents.questions.none")}</p>}
          <div className="grid items-start gap-3 [grid-template-columns:repeat(auto-fill,minmax(340px,1fr))]">
          {questions.map(({ id, name, entries }) => (
            <div key={id} className="panel p-3" data-reveal>
              <h2 className="mb-2 flex items-center justify-between text-[13px] font-medium">{name}<span className="text-xs font-normal tabular-nums text-muted-foreground">{entries.length}</span></h2>
              <ul className="space-y-2">
                {entries.map((q) => <QuestionCard key={q.id} question={q} onAnswered={replace} focus={q.id === questionId} />)}
              </ul>
            </div>
          ))}
          </div>
        </section>
      )}

      {phase.kind === "ready" && panel === "runs" && (
        <section aria-label={t("agents.runs")}>
          {agents.length === 0 && <p className="panel p-4 text-[13px] text-muted-foreground">{t("agents.runs.none")}</p>}
          <div className="grid items-start gap-3 [grid-template-columns:repeat(auto-fill,minmax(340px,1fr))]">
          {agents.map((a) => (
            <div key={a.agentId} className="panel p-3" data-reveal>
              <h2 className="mb-2 text-[13px] font-medium">{a.agentName}</h2>
              <ol className="space-y-2 border-l border-border pl-3">
                {a.runs.map((r) => (
                  <li key={r.id} className="rounded-control border border-border bg-surface-2 p-2.5 text-[13px]">
                    <div className="flex flex-wrap items-center gap-2">
                      <Badge variant={RUN_TONE[r.status]}>{tDynamic("run.status", r.status)}</Badge>
                      <span className="text-xs text-muted-foreground">{dayOf(r.started_at)} {clockOf(r.started_at)}</span>
                      <span className="ml-auto text-xs tabular-nums">{Math.round(r.progress)}%</span>
                    </div>
                    {r.logs.length > 0 && <p className="mt-1 break-words text-xs text-muted-foreground">{r.logs.at(-1)}</p>}
                  </li>
                ))}
              </ol>
            </div>
          ))}
          </div>
        </section>
      )}
      <Sheet open={history} onOpenChange={setHistory}>
        <SheetContent className="w-[min(480px,100vw)] sm:max-w-none">
<SheetHeader>
<SheetTitle>{t("agents.history")}</SheetTitle>
</SheetHeader>
<div className="min-h-0 flex-1 overflow-y-auto px-4 pb-4">{taskList(kanban.history)}</div></SheetContent>
      </Sheet>
    </div>
  );
}
