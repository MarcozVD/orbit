import { useEffect, useMemo, useRef, useState } from "react";
import { Button, Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, Input, Textarea, useToast } from "@orbit/ui";
import { gsap } from "gsap";
import { ArrowRight, Check, Circle, Play, Plus, Sparkles, Workflow as WorkflowIcon, X } from "lucide-react";
import { resolveApiConfig } from "../api/config.ts";
import { useAssistant } from "../components/AssistantHost.tsx";
import { useOrbit } from "../data/OrbitProvider.tsx";
import { t } from "../i18n.ts";
import { OrbitApiClient } from "./api.ts";
import { stepName, WorkflowEditor } from "./WorkflowEditor.tsx";
import { ASSISTANT_TOOLS } from "./tools.ts";
import { WORKFLOW_EXAMPLES } from "./workflows/examples.ts";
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
  running: { icon: Play, style: "border-foreground bg-brand-soft text-foreground" },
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
  const toast = useToast();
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
    <li className="panel min-w-0 p-4" data-workflow-id={workflow.id} data-reveal>
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <h3 className="break-words text-[14px] font-medium">{workflow.name}</h3>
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
      {workflow.trigger !== workflow.name && <p className="mt-2 text-[13px] text-muted-foreground">«{workflow.trigger}»</p>}
      <div className="mt-4 rounded-control border border-border bg-surface-2 p-3 relief-inset"><WorkflowGraph workflow={workflow} phase={phase} /></div>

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
            <Button
              variant="destructive"
              onClick={() => {
                // T49: the store says whether it could delete; close on success, say so otherwise.
                if (store.remove(workflow.id)) {
                  setConfirmRemove(false);
                  toast(t("toast.deleted"));
                } else toast(t("toast.failed"), "error");
              }}
            >
              {t("workflows.delete")}
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </li>
  );
}

type Editor = { workflow?: Workflow; draft?: WorkflowDraft };

/**
 * How a flow starts (T42 Q9): describe it and the assistant drafts it, or open one of three real
 * examples already filled in. Both end in the same visual editor, where the person confirms.
 */
function CreateFlow({ onExample, compact }: { onExample: (draft: WorkflowDraft) => void; compact: boolean }) {
  const assistant = useAssistant();
  const [text, setText] = useState("");
  const blocked = !assistant.onSubmit || Boolean(assistant.unavailable) || assistant.thinking;
  const ask = () => {
    const clean = text.trim();
    if (!clean || !assistant.onSubmit) return;
    assistant.onSubmit(`Crea un flujo: ${clean}`);
    setText("");
  };
  return (
    <section className={`grid items-start gap-3 ${compact ? "" : "lg:grid-cols-[minmax(0,1fr)_minmax(0,1.2fr)]"}`} aria-label={t("workflows.create")} data-reveal>
      <form
        className="panel flex flex-col p-4"
        onSubmit={(e) => {
          e.preventDefault();
          ask();
        }}
      >
        <h2 className="flex items-center gap-2 text-[14px] font-medium"><Sparkles className="size-4 text-muted-foreground" />{t("workflows.describe")}</h2>
        <p className="mt-1 text-xs text-muted-foreground">{t("workflows.describeHelp")}</p>
        <Textarea value={text} onChange={(e) => setText(e.target.value)} rows={3} className="mt-3 resize-none text-[13px]" placeholder={t("workflows.describePlaceholder")} aria-label={t("workflows.describe")} />
        <div className="mt-3 flex items-center justify-between gap-2">
          <span className="text-xs text-muted-foreground">{assistant.unavailable ?? t("workflows.describeConfirm")}</span>
          <Button type="submit" size="sm" disabled={blocked || text.trim().length === 0}>
            <Sparkles /> {t("workflows.describeSend")}
          </Button>
        </div>
      </form>
      <div className="panel p-4">
        <h2 className="text-[14px] font-medium">{t("workflows.examples")}</h2>
        <p className="mt-1 text-xs text-muted-foreground">{t("workflows.examplesHelp")}</p>
        <ul className="mt-3 flex flex-col gap-2">
          {WORKFLOW_EXAMPLES.map((example) => (
            <li key={example.id}>
              <button type="button" onClick={() => onExample(example.draft)} className="group flex w-full cursor-pointer items-center gap-3 rounded-control border border-border bg-surface-2 px-3 py-2.5 text-left relief transition-colors hover:bg-muted" data-example={example.id}>
                <span className="min-w-0 flex-1">
                  <span className="block text-[13px] font-medium">{example.draft.name}</span>
                  <span className="mt-0.5 block text-xs text-muted-foreground">{example.summary}</span>
                  <span className="mt-2 flex flex-wrap items-center gap-1 text-[11px] text-muted-foreground">
                    {example.draft.steps.map((step, i) => (
                      <span key={i} className="flex items-center gap-1">
                        {i > 0 ? <ArrowRight className="size-3" aria-hidden /> : null}
                        <span className="rounded-field border border-border bg-surface px-1.5 py-0.5">{stepName(step.tool)}</span>
                      </span>
                    ))}
                  </span>
                </span>
                <ArrowRight className="size-4 shrink-0 text-muted-foreground transition-transform group-hover:translate-x-0.5" />
              </button>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}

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
    const current = editor?.workflow;
    const workflow = toWorkflow(draft, current?.createdFrom ?? "escrito", current?.id);
    store.save({ ...workflow, runs: current ? store.find(current.id)?.runs ?? current.runs : 0 });
    setEditor(null);
  }

  return (
    <div className={page ? "orbit-scroll flex h-full min-h-0 flex-col gap-4 px-6 py-5" : "flex flex-col gap-3"}>
      <header className="flex shrink-0 flex-wrap items-center justify-between gap-2" data-reveal>
        {page ? (
          <p className="flex items-center gap-2 text-[13px] text-muted-foreground"><WorkflowIcon className="size-4" aria-hidden="true" />{t("workflows.subtitle")}</p>
        ) : <h2 className="text-sm font-semibold">{t("workflows.title")}</h2>}
        <Button size="sm" variant="outline" onClick={() => setEditor({})}><Plus />{t("workflows.new")}</Button>
      </header>
      <CreateFlow compact={!page} onExample={(draft) => setEditor({ draft })} />
      {workflows.length > 0 ? (
        <>
          <h2 className="mt-2 flex items-center gap-2 text-[14px] font-medium">{t("workflows.saved.title")}<span className="text-xs font-normal tabular-nums text-muted-foreground">{workflows.length}</span></h2>
          <ul className={page ? "grid auto-rows-max gap-3 [grid-template-columns:repeat(auto-fill,minmax(420px,1fr))]" : "space-y-3"}>
            {workflows.map((workflow) => <WorkflowCard key={`${workflow.id}:${JSON.stringify(workflow.steps)}`} workflow={workflow} store={store} onEdit={(selected) => setEditor({ workflow: selected })} />)}
          </ul>
        </>
      ) : null}
      {/* T50: the editor opens in the middle, over a blurred background, not from a side. */}
      <Dialog open={editor !== null} onOpenChange={(open) => { if (!open) setEditor(null); }}>
        {editor && (
          <DialogContent className="flex max-h-[min(760px,calc(100vh-4rem))] flex-col gap-3 p-5 sm:max-w-[640px]" data-testid="workflow-editor-dialog">
            <DialogHeader>
              <DialogTitle>{t(editor.workflow ? "workflows.edit" : "workflows.new")}</DialogTitle>
              <DialogDescription>{t("workflows.editorHelp")}</DialogDescription>
            </DialogHeader>
            <div className="orbit-scroll -mx-1 min-h-0 flex-1 px-1">
              <WorkflowEditor initial={editor.workflow ?? editor.draft} onSave={save} onCancel={() => setEditor(null)} />
            </div>
          </DialogContent>
        )}
      </Dialog>
    </div>
  );
}
