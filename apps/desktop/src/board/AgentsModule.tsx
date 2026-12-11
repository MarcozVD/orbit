import { useCallback, useEffect, useMemo, useState, type FormEvent } from "react";
import type { Item, Question, Run } from "@orbit/shared";
import { Badge, Button, Input, useToast } from "@orbit/ui";
import { createClient } from "../api/client.ts";
import { resolveApiConfig } from "../api/config.ts";
import { EmptyBlock, ErrorBlock, LoadingBlock } from "../components/States.tsx";
import { TEAM_PROJECT_ID, groupTasks, runsByAgent, sortQuestions } from "../lib/agents.ts";
import { clockOf, dayOf } from "../lib/dates.ts";
import { t, tDynamic } from "../i18n.ts";
import { useBoard } from "./BoardContext.tsx";

const POLL_MS = 10_000;

interface Data {
  items: Item[];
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
    <li className={focus ? "rounded-card border border-accent bg-surface p-3 ring-1 ring-accent" : "rounded-card border border-border bg-surface p-3"} data-question-state={question.state} data-question-id={question.id}>
      <div className="flex items-start justify-between gap-2">
        <p className="text-[13px] font-medium leading-snug">{question.text}</p>
        <Badge tone={pending ? "warn" : question.state === "answered" ? "ok" : "neutral"}>{tDynamic("question.state", question.state)}</Badge>
      </div>
      <p className="mt-0.5 text-xs text-muted-foreground">
        {question.from.name} · {dayOf(question.asked_at)} {clockOf(question.asked_at)}
      </p>
      {pending ? (
        <div className="mt-2 flex flex-col gap-2">
          {question.options.length > 0 ? (
            <div className="flex flex-wrap gap-1.5">
              {question.options.map((o) => (
                <Button key={o} size="sm" variant="outline" disabled={busy} onClick={() => void send(o)}>
                  {o}
                </Button>
              ))}
            </div>
          ) : null}
          <form onSubmit={submit} className="flex gap-1.5">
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

/** Agents module: the team's tasks by state and agent, recent runs per agent, and their questions. */
export function AgentsModule({ questionId }: { questionId?: string } = {}) {
  const { selectedId, openItem } = useBoard();
  const [phase, setPhase] = useState<Phase>({ kind: "loading" });

  const load = useCallback(async (silent: boolean) => {
    if (!silent) setPhase({ kind: "loading" });
    try {
      const api = createClient(await resolveApiConfig());
      const [items, runs, questions] = await Promise.all([api.listItems({ project_id: TEAM_PROJECT_ID }), api.listRuns({ project_id: TEAM_PROJECT_ID }), api.listQuestions()]);
      setPhase({ kind: "ready", data: { items, runs, questions } });
    } catch (e) {
      const offline = e instanceof Error && "status" in e && (e as { status: number }).status === 0;
      if (!silent) setPhase({ kind: "error", offline });
    }
  }, []);

  useEffect(() => {
    void load(false);
    const timer = window.setInterval(() => void load(true), POLL_MS);
    return () => window.clearInterval(timer);
  }, [load]);

  const data = phase.kind === "ready" ? phase.data : null;
  const groups = useMemo(() => groupTasks(data?.items ?? []), [data]);
  const agents = useMemo(() => runsByAgent(data?.runs ?? []), [data]);
  const questions = useMemo(() => sortQuestions(data?.questions ?? []), [data]);

  // Opened from a desktop notification: bring the question into view once it is on screen.
  useEffect(() => {
    if (!questionId) return;
    const target = [...document.querySelectorAll<HTMLElement>("[data-question-id]")].find(
      (element) => element.dataset.questionId === questionId,
    );
    target?.scrollIntoView({ block: "center", behavior: "smooth" });
  }, [questionId, phase]);

  if (phase.kind === "loading") return <LoadingBlock />;
  if (phase.kind === "error") return <ErrorBlock offline={phase.offline} onRetry={() => void load(false)} />;
  if (!data || (data.items.length === 0 && data.runs.length === 0 && data.questions.length === 0)) {
    return <EmptyBlock title={t("agents.empty.title")} body={t("agents.empty.body")} />;
  }

  const replace = (q: Question) =>
    setPhase((p) => (p.kind === "ready" ? { kind: "ready", data: { ...p.data, questions: p.data.questions.map((x) => (x.id === q.id ? q : x)) } } : p));

  return (
    <div className="flex flex-col gap-5">
      {questions.length > 0 ? (
        <section aria-label={t("agents.questions")}>
          <h2 className="label-mono mb-2">{t("agents.questions")}</h2>
          <ul className="flex flex-col gap-2">
            {questions.map((q) => (
              <QuestionCard key={q.id} question={q} onAnswered={replace} focus={q.id === questionId} />
            ))}
          </ul>
        </section>
      ) : null}

      <section aria-label={t("agents.tasks")}>
        <h2 className="label-mono mb-2">{t("agents.tasks")}</h2>
        {groups.length === 0 ? (
          <p className="text-sm text-muted-foreground">{t("agents.tasks.none")}</p>
        ) : (
          <div className="flex flex-col gap-3">
            {groups.map((g) => (
              <div key={g.status}>
                <h3 className="mb-1 flex items-center gap-2 text-xs font-medium text-muted-foreground">
                  {tDynamic("status", g.status)} <span className="font-mono">{g.tasks.length}</span>
                </h3>
                <ul className="flex flex-col gap-1">
                  {g.tasks.map((task) => (
                    <li key={task.id}>
                      <button
                        type="button"
                        onClick={() => openItem(task)}
                        className={`flex w-full cursor-pointer items-center justify-between gap-2 rounded-control border px-2 py-1.5 text-left text-[13px] hover:bg-muted ${selectedId === task.id ? "border-accent" : "border-border"}`}
                      >
                        <span className="min-w-0 truncate">{task.title}</span>
                        <span className="shrink-0 text-xs text-muted-foreground">{task.assignee?.name ?? t("agents.unassigned")}</span>
                      </button>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        )}
      </section>

      <section aria-label={t("agents.runs")}>
        <h2 className="label-mono mb-2">{t("agents.runs")}</h2>
        {agents.length === 0 ? (
          <p className="text-sm text-muted-foreground">{t("agents.runs.none")}</p>
        ) : (
          <div className="flex flex-col gap-3">
            {agents.map((a) => (
              <div key={a.agentId}>
                <h3 className="mb-1 text-[13px] font-medium">{a.agentName}</h3>
                <ol className="flex flex-col gap-1 border-l border-border pl-3">
                  {a.runs.map((r) => (
                    <li key={r.id} className="text-[13px]">
                      <div className="flex items-center gap-2">
                        <Badge tone={RUN_TONE[r.status]}>{tDynamic("run.status", r.status)}</Badge>
                        <span className="font-mono text-xs text-muted-foreground">
                          {dayOf(r.started_at)} {clockOf(r.started_at)}
                        </span>
                        <span className="ml-auto font-mono text-xs">{Math.round(r.progress)}%</span>
                      </div>
                      {r.logs.length > 0 ? <p className="mt-0.5 truncate text-xs text-muted-foreground">{r.logs[r.logs.length - 1]}</p> : null}
                    </li>
                  ))}
                </ol>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}

