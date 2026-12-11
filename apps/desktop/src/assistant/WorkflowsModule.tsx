/**
 * Flujos module (T24): the workflows the person wrote or taught, with run / edit / delete.
 *
 * It is exported with the same shape as the other board modules (no required props) so T23 can
 * drop it in as a box. Execution reuses the assistant's own tool registry and validates every
 * argument there; this component only collects the variables and shows the result.
 */

import { useMemo, useState } from "react";
import { Button, Input, useToast } from "@orbit/ui";
import { resolveApiConfig } from "../api/config.ts";
import { useOrbit } from "../data/OrbitProvider.tsx";
import { t } from "../i18n.ts";
import { OrbitApiClient } from "./api.ts";
import { ASSISTANT_TOOLS } from "./tools.ts";
import { executeWorkflow } from "./workflows/execute.ts";
import { parseDraft, savedSteps, toWorkflow, variablesIn, type Workflow } from "./workflows/model.ts";
import { createWorkflowStore, type WorkflowStore } from "./workflows/store.ts";

type Phase = { kind: "idle" } | { kind: "busy" } | { kind: "error"; message: string };

/** One workflow card with its variables, run button and inline editor. */
function WorkflowCard({ workflow, store, onChanged }: { workflow: Workflow; store: WorkflowStore; onChanged: () => void }) {
  const toast = useToast();
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(() =>
    JSON.stringify({ name: workflow.name, trigger: workflow.trigger, steps: workflow.steps }, null, 2),
  );
  const [values, setValues] = useState<Record<string, string>>({});
  const [phase, setPhase] = useState<Phase>({ kind: "idle" });

  const variables = variablesIn(workflow.steps);

  async function execute() {
    setPhase({ kind: "busy" });
    try {
      const config = await resolveApiConfig();
      const api = new OrbitApiClient({ baseUrl: config.baseUrl, token: config.token });
      const result = await executeWorkflow(
        workflow,
        values,
        { api, artifacts: {}, now: () => new Date(), confirmed: true },
        ASSISTANT_TOOLS,
      );
      if (result.ok) store.incrementRuns(workflow.id);
      setPhase(result.ok ? { kind: "idle" } : { kind: "error", message: result.error ?? t("workflows.failed") });
      toast(result.ok ? t("workflows.ok") : t("workflows.failed"), result.ok ? undefined : "error");
      window.dispatchEvent(new Event("orbit:refresh"));
      onChanged();
    } catch (error) {
      const message = error instanceof Error ? error.message : t("workflows.failed");
      setPhase({ kind: "error", message });
      toast(message, "error");
    }
  }

  function save() {
    try {
      const parsed: unknown = JSON.parse(draft);
      const edited = toWorkflow(parseDraft(parsed, ASSISTANT_TOOLS), workflow.createdFrom, workflow.id);
      store.save({ ...edited, runs: workflow.runs });
      setEditing(false);
      toast(t("workflows.updated"));
      onChanged();
    } catch (error) {
      const message = error instanceof Error ? error.message : "";
      toast(`${t("workflows.invalid")} ${message}`.trim(), "error");
    }
  }

  function remove() {
    if (!window.confirm(`${t("workflows.delete")} «${workflow.name}»?`)) return;
    store.remove(workflow.id);
    toast(t("workflows.deleted"));
    onChanged();
  }

  return (
    <li className="rounded-card border border-border bg-surface p-3" data-workflow-id={workflow.id}>
      <div className="flex items-start justify-between gap-2">
        <div>
          <p className="text-[13px] font-medium leading-snug">{workflow.name}</p>
          <p className="mt-0.5 text-xs text-muted-foreground">
            {workflow.createdFrom === "aprendido" ? t("workflows.origin.aprendido") : t("workflows.origin.escrito")} ·{" "}
            {workflow.steps.length} {t("workflows.stepsWord")} · {workflow.runs} {t("workflows.runs")} ·{" "}
            {savedSteps(workflow)} {t("workflows.saved")}
          </p>
        </div>
        <div className="flex gap-1">
          <Button size="sm" variant="outline" onClick={() => void execute()} disabled={phase.kind === "busy"}>
            {t("workflows.run")}
          </Button>
          <Button size="sm" variant="ghost" onClick={() => setEditing((value) => !value)}>
            {t("workflows.edit")}
          </Button>
          <Button size="sm" variant="ghost" onClick={remove}>
            {t("workflows.delete")}
          </Button>
        </div>
      </div>
      <p className="mt-1 text-xs text-muted-foreground">{workflow.trigger}</p>

      {!editing && variables.length > 0 ? (
        <div className="mt-2 grid gap-1.5">
          <p className="label-mono">{t("workflows.variables")}</p>
          {variables.map((name) => (
            <Input
              key={name}
              value={values[name] ?? ""}
              placeholder={`{{${name}}}`}
              aria-label={name}
              onChange={(event) => setValues((previous) => ({ ...previous, [name]: event.target.value }))}
            />
          ))}
        </div>
      ) : null}

      {phase.kind === "error" ? <p className="mt-2 text-xs text-danger">{phase.message}</p> : null}

      {editing ? (
        <div className="mt-2 flex flex-col gap-2">
          <textarea
            className="min-h-40 w-full rounded-control border border-border bg-background p-2 font-mono text-xs"
            value={draft}
            aria-label={t("workflows.steps")}
            onChange={(event) => setDraft(event.target.value)}
          />
          <div className="flex gap-1.5">
            <Button size="sm" onClick={save}>
              {t("workflows.save")}
            </Button>
            <Button size="sm" variant="ghost" onClick={() => setEditing(false)}>
              {t("workflows.cancel")}
            </Button>
          </div>
        </div>
      ) : null}
    </li>
  );
}

/** Registered by T23 inside the board; same shape as the other modules (no required props). */
export function WorkflowsModule() {
  const { profile } = useOrbit();
  const profileId = profile?.id ?? "default";
  const [version, setVersion] = useState(0);
  const store = useMemo(() => createWorkflowStore(localStorage, profileId), [profileId]);
  const workflows = useMemo(() => {
    void version;
    return store.list();
  }, [store, version]);

  return (
    <div className="flex flex-col gap-3">
      <header className="flex items-center justify-between">
        <h2 className="label-mono">{t("workflows.title")}</h2>
        <span className="text-xs text-muted-foreground">
          {workflows.length} {workflows.length === 1 ? t("workflows.one") : t("workflows.many")}
        </span>
      </header>
      {workflows.length === 0 ? (
        <p className="text-sm text-muted-foreground">{t("workflows.empty")}</p>
      ) : (
        <ul className="flex flex-col gap-2">
          {workflows.map((workflow) => (
            <WorkflowCard
              key={workflow.id}
              workflow={workflow}
              store={store}
              onChanged={() => setVersion((value) => value + 1)}
            />
          ))}
        </ul>
      )}
    </div>
  );
}
