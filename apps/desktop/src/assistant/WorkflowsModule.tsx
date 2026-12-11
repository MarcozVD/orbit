import { useEffect, useMemo, useRef, useState } from "react";
import { Button, Dialog, DialogContent, DialogHeader, DialogTitle, Input, Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@orbit/ui";
import { gsap } from "gsap";
import { Check, Circle, Play, Plus, Sparkles, Workflow as WorkflowIcon, X } from "lucide-react";
import { resolveApiConfig } from "../api/config.ts";
import { ChatModule } from "../components/AssistantHost.tsx";
import { useOrbit } from "../data/OrbitProvider.tsx";
import { t } from "../i18n.ts";
import { OrbitApiClient } from "./api.ts";
import { stepName, WorkflowEditor } from "./WorkflowEditor.tsx";
import { ASSISTANT_TOOLS } from "./tools.ts";
import { executeWorkflow } from "./workflows/execute.ts";
import { savedSteps, toWorkflow, variablesIn, type Workflow, type WorkflowDraft } from "./workflows/model.ts";
import { createWorkflowStore, workflowsKey, type WorkflowStore } from "./workflows/store.ts";

type Phase =
  | { kind: "idle" }
  | { kind: "busy"; step: number }
  | { kind: "done" }
  | { kind: "error"; step: number; message: string };

const NODES = {
  ready: { icon: Circle, style: "border-border bg-surface text-muted-foreground" },
  running: { icon: Play, style: "border-brand bg-brand-soft text-brand" },
  done: { icon: Check, style: "border-ok bg-surface text-ok" },
  failed: { icon: X, style: "border-danger bg-surface text-danger" },
};

function WorkflowGraph({ workflow, phase }: { workflow: Workflow; phase: Phase }) {
  const activeNode = useRef<HTMLSpanElement>(null);
  const activeStep = phase.kind === "busy" ? phase.step : -1;

  useEffect(() => {
    const node = activeNode.current;
    if (!node) return;
    const motion = gsap.matchMedia();
    motion.add("(prefers-reduced-motion: no-preference)", () => {
      gsap.to(node, { scale: 1.12, duration: 0.18, ease: "sine.inOut", repeat: 1, yoyo: true });
    });
    return () => { motion.revert(); };
  }, [activeStep]);

  return (
    <ol className="flex overflow-x-auto pb-2" aria-label={t("workflows.steps")}>
      {workflow.steps.map((step, index) => {
        const state = phase.kind === "done" || (("step" in phase) && index < phase.step)
          ? "done"
          : phase.kind === "busy" && index === phase.step
            ? "running"
            : phase.kind === "error" && index === phase.step ? "failed" : "ready";
        const { icon: Icon, style } = NODES[state];
        const detail = typeof step.args.title === "string" ? step.args.title : null;
        return (
          <li key={index} data-step-state={state} aria-current={state === "running" ? "step" : undefined} className="relative flex min-w-28 flex-1 basis-28 flex-col items-center px-2 text-center">
            {index > 0 && <span className="absolute right-1/2 top-4 h-px w-full bg-muted-foreground/40" aria-hidden="true" />}
            <span ref={state === "running" ? activeNode : undefined} className={`relative z-10 flex size-8 items-center justify-center rounded-full border ${style}`} aria-hidden="true">
              <Icon className="size-3.5" />
            </span>
            <span className="mt-2 text-xs font-medium">{stepName(step.tool)}</span>
            {detail && <span className="mt-0.5 max-w-48 break-words text-xs text-muted-foreground">{detail}</span>}
            <span className="text-[11px] text-muted-foreground">{t(`workflows.step.${state}`)}</span>
          </li>
        );
      })}
    </ol>
  );
}

function WorkflowCard({ workflow, store, onEdit }: { workflow: Workflow; store: WorkflowStore; onEdit: (workflow: Workflow) => void }) {
  const [values, setValues] = useState<Record<string, string>>({});
  const [phase, setPhase] = useState<Phase>({ kind: "idle" });
  const [confirmRemove, setConfirmRemove] = useState(false);
  const variables = variablesIn(workflow.steps);
  const busy = phase.kind === "busy";
  const savings = savedSteps(workflow);

  async function execute() {
    setPhase({ kind: "busy", step: -1 });
    try {
      const config = await resolveApiConfig();
      const api = new OrbitApiClient({ baseUrl: config.baseUrl, token: config.token });
      const result = await executeWorkflow(
        workflow,
        values,
        { api, artifacts: {}, now: () => new Date(), confirmed: true },
        ASSISTANT_TOOLS,
        (step) => setPhase({ kind: "busy", step }),
      );
      if (result.ok) store.incrementRuns(workflow.id);
      const failed = result.steps.findIndex((step) => step.status === "error");
      setPhase(result.ok ? { kind: "done" } : { kind: "error", step: failed >= 0 ? failed : result.steps.length, message: result.error ?? t("workflows.failed") });
      window.dispatchEvent(new Event("orbit:refresh"));
    } catch (error) {
      setPhase({ kind: "error", step: 0, message: error instanceof Error ? error.message : t("workflows.failed") });
    }
  }

  return (
    <li className="min-w-0 rounded-card border border-border bg-surface p-4" data-workflow-id={workflow.id}>
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <h3 className="break-words text-base font-semibold">{workflow.name}</h3>
          <p className="mt-0.5 text-xs text-muted-foreground">
            {t(`workflows.origin.${workflow.createdFrom}`)} · {workflow.runs} {t(workflow.runs === 1 ? "workflows.runOnce" : "workflows.runs")} · {savings} {t(savings === 1 ? "workflows.savedOnce" : "workflows.saved")}
          </p>
        </div>
        <div className="flex gap-1">
          <Button size="sm" variant="ghost" onClick={() => onEdit(workflow)} disabled={busy}>{t("workflows.edit")}</Button>
          <Button size="sm" variant="ghost" onClick={() => setConfirmRemove(true)} disabled={busy}>{t("workflows.delete")}</Button>
          <Button size="sm" variant="outline" onClick={() => void execute()} disabled={busy}>
            <Play />{t("workflows.run")}
          </Button>
        </div>
      </div>
      {workflow.trigger !== workflow.name && <p className="mt-2 text-sm text-muted-foreground">«{workflow.trigger}»</p>}
      <div className="mt-4 rounded-control bg-surface-2 p-3"><WorkflowGraph workflow={workflow} phase={phase} /></div>

      {variables.length > 0 && (
        <fieldset className="mt-3 grid gap-2 sm:grid-cols-2">
          <legend className="mb-1 text-xs font-medium text-muted-foreground">{t("workflows.variables")}</legend>
          {variables.map((name) => (
            <Input key={name} value={values[name] ?? ""} placeholder={name} aria-label={name} disabled={busy}
              onChange={(event) => setValues((previous) => ({ ...previous, [name]: event.target.value }))} />
          ))}
        </fieldset>
      )}
      <div aria-live="polite">
        {phase.kind === "busy" && <p className="mt-2 text-xs text-muted-foreground">{t("workflows.step.running")}</p>}
        {phase.kind === "done" && <p className="mt-2 text-xs text-ok">{t("workflows.ok")}</p>}
        {phase.kind === "error" && <p className="mt-2 break-words text-xs text-danger">{phase.message}</p>}
      </div>
      <Dialog open={confirmRemove} onOpenChange={setConfirmRemove}>
        <DialogContent>
<DialogHeader>
<DialogTitle>{`${t("workflows.delete")} «${workflow.name}»`}</DialogTitle>
</DialogHeader>
          <div className="flex justify-end gap-2">
            <Button variant="ghost" onClick={() => setConfirmRemove(false)}>{t("workflows.cancel")}</Button>
            <Button variant="outline" onClick={() => store.remove(workflow.id)}>{t("workflows.delete")}</Button>
          </div>
        </DialogContent>
      </Dialog>
    </li>
  );
}

type Editor = { kind: "manual"; workflow?: Workflow } | { kind: "assistant" };

/** Shared by Flujos and any boards with the saved workflows module. */
export function WorkflowsModule({ page = false }: { page?: boolean } = {}) {
  const { profile } = useOrbit();
  const profileId = profile?.id ?? "default";
  const store = useMemo(() => createWorkflowStore(localStorage, profileId), [profileId]);
  const [version, setVersion] = useState(0);
  const workflows = useMemo(() => {
    void version;
    return store.list();
  }, [store, version]);
  const [editor, setEditor] = useState<Editor | null>(null);

  useEffect(() => {
    const refresh = () => setVersion((value) => value + 1);
    const onStorage = (event: StorageEvent) => { if (!event.key || event.key === workflowsKey(profileId)) refresh(); };
    window.addEventListener("orbit:workflows", refresh);
    window.addEventListener("storage", onStorage);
    return () => {
      window.removeEventListener("orbit:workflows", refresh);
      window.removeEventListener("storage", onStorage);
    };
  }, [store, profileId]);

  function save(draft: WorkflowDraft) {
    const current = editor?.kind === "manual" ? editor.workflow : undefined;
    const workflow = toWorkflow(draft, current?.createdFrom ?? "escrito", current?.id);
    store.save({ ...workflow, runs: current ? store.find(current.id)?.runs ?? current.runs : 0 });
    setEditor(null);
  }

  const manual = editor?.kind === "manual" ? editor : null;

  return (
    <div className={page ? "flex h-full min-h-0 flex-col gap-4 p-4 md:px-6 md:py-5" : "flex flex-col gap-3"}>
      <header className="flex shrink-0 flex-wrap items-center justify-between gap-2">
        {page ? (
          <div>
            <p className="flex items-center gap-1.5 text-xs text-muted-foreground"><WorkflowIcon className="size-3.5" aria-hidden="true" />Orbit</p>
            <h1 className="mt-1 text-2xl font-semibold tracking-tight">{t("workflows.title")}</h1>
          </div>
        ) : <h2 className="text-sm font-semibold">{t("workflows.title")}</h2>}
        <div className="flex flex-wrap gap-2">
          <Button size="sm" variant="outline" onClick={() => setEditor({ kind: "assistant" })}><Sparkles />{t("workflows.assistant")}</Button>
          <Button size="sm" onClick={() => setEditor({ kind: "manual" })}><Plus />{t("workflows.new")}</Button>
        </div>
      </header>
      {workflows.length === 0 ? (
        <p className="rounded-card border border-border bg-surface p-4 text-sm text-muted-foreground">{t("workflows.empty")}</p>
      ) : (
        <ul className={page ? "grid min-h-0 auto-rows-max gap-3 overflow-y-auto" : "space-y-3"}>
          {workflows.map((workflow) => <WorkflowCard key={`${workflow.id}:${JSON.stringify(workflow.steps)}`} workflow={workflow} store={store} onEdit={(selected) => setEditor({ kind: "manual", workflow: selected })} />)}
        </ul>
      )}
      <Sheet open={editor !== null} onOpenChange={(open) => { if (!open) setEditor(null); }}>
        {editor && (
          <SheetContent className="w-[min(480px,100vw)] sm:max-w-none">
<SheetHeader>
<SheetTitle>{manual ? t(manual.workflow ? "workflows.edit" : "workflows.new") : t("workflows.assistant")}</SheetTitle>
<SheetDescription>{!manual ? t("workflows.assistantHelp") : null}</SheetDescription>
</SheetHeader>
<div className="min-h-0 flex-1 overflow-y-auto px-4 pb-4">
            {manual ? <WorkflowEditor initial={manual.workflow} onSave={save} onCancel={() => setEditor(null)} /> : <ChatModule />}
          </div></SheetContent>
        )}
      </Sheet>
    </div>
  );
}
