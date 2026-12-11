import { useState, type FormEvent } from "react";
import type { Item } from "@orbit/shared";
import { Badge, Button, Dialog, DialogContent, DialogHeader, DialogTitle, GetStartedButton, Input, Select, useToast } from "@orbit/ui";
import { EmptyBlock, ViewHeader } from "../components/States.tsx";
import { useOrbit } from "../data/OrbitProvider.tsx";
import { pluralize, capitalize } from "../lib/vocabulary.ts";
import { dueLabel } from "../lib/dates.ts";
import { t, tDynamic } from "../i18n.ts";

export function ProjectsView({ onOpenProject }: { onOpenProject: (projectId: string) => void; onOpenItem?: (i: Item | null) => void }) {
  const { projects, spaces, profile, today, createProject } = useOrbit();
  const toast = useToast();
  const word = profile?.vocabulary.project ?? "proyecto";
  const [open, setOpen] = useState(false);
  const [name, setName] = useState("");
  const [spaceId, setSpaceId] = useState("");
  const [problem, setProblem] = useState<string | null>(null);

  async function submit(e: FormEvent) {
    e.preventDefault();
    if (!name.trim()) {
      setProblem(t("item.titleRequired"));
      return;
    }
    try {
      await createProject({ name: name.trim(), space_id: spaceId || spaces[0]?.id || "" });
      toast(t("toast.created"));
      setOpen(false);
      setName("");
      setProblem(null);
    } catch {
      toast(t("toast.failed"), "error");
    }
  }

  return (
    <div>
      <ViewHeader
        title={`${t("projects.progressOf")} ${pluralize(word)}`}
        actions={
          <GetStartedButton variant="accent" size="sm" onClick={() => setOpen(true)}>
            {t("projects.new")}
          </GetStartedButton>
        }
      />
      {projects.length === 0 ? (
        <EmptyBlock title={t("state.empty.items.title")} body={t("state.empty.items.body")} />
      ) : (
        <ul className="grid grid-cols-1 gap-4 lg:grid-cols-2 2xl:grid-cols-3">
          {projects.map((p) => (
            <li key={p.id}>
              <button type="button" onClick={() => onOpenProject(p.id)} className="w-full cursor-pointer rounded-card bg-surface p-5 text-left transition-colors hover:bg-muted/60" aria-label={`${p.name}. ${t("projects.open")}`}>
                <div className="flex items-start justify-between gap-3">
                  <h2 className="min-w-0 truncate text-[15px] font-semibold">{p.name}</h2>
                  <Badge variant={p.status === "active" ? "accent" : "neutral"}>{tDynamic("projects.status", p.status)}</Badge>
                </div>
                {p.description ? <p className="mt-1 line-clamp-2 text-sm text-muted-foreground">{p.description}</p> : null}
                <div className="mt-4">
                  <div className="mb-1 flex justify-between text-xs text-muted-foreground">
                    <span>{t("projects.progress")}</span>
                    <span className="font-mono">{Math.round(p.progress)}%</span>
                  </div>
                  <div className="h-2 overflow-hidden rounded-control bg-muted" role="progressbar" aria-valuenow={Math.round(p.progress)} aria-valuemin={0} aria-valuemax={100}>
                    <div className="h-full rounded-control bg-brand" style={{ width: `${Math.min(100, Math.max(0, p.progress))}%` }} />
                  </div>
                </div>
                <p className="mt-3 font-mono text-xs text-muted-foreground">
                  {p.next_due_date ? `${t("projects.next")}: ${p.next_due_date} · ${dueLabel(p.next_due_date, today)}` : t("projects.none")}
                </p>
              </button>
            </li>
          ))}
        </ul>
      )}

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent>
<DialogHeader>
<DialogTitle>{`${t("projects.new")} ${word}`}</DialogTitle>
</DialogHeader>
          <form onSubmit={submit} className="flex flex-col gap-4" noValidate>
            <label className="flex flex-col gap-1.5 text-sm">
              <span className="label-mono">{t("projects.name")}</span>
              <Input value={name} onChange={(e) => setName(e.target.value)} autoFocus aria-invalid={problem ? true : undefined} />
            </label>
            {problem ? <p role="alert" className="-mt-2 text-sm text-danger">{problem}</p> : null}
            <label className="flex flex-col gap-1.5 text-sm">
              <span className="label-mono">{t("item.space")}</span>
              <Select value={spaceId || spaces[0]?.id || ""} onChange={(e) => setSpaceId(e.target.value)}>
                {spaces.map((s) => (
                  <option key={s.id} value={s.id}>
                    {capitalize(s.name)}
                  </option>
                ))}
              </Select>
            </label>
            <div className="flex justify-end gap-2">
              <Button type="button" variant="ghost" onClick={() => setOpen(false)}>
                {t("action.cancel")}
              </Button>
              <Button variant="accent" type="submit">{t("action.save")}</Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
