import { useState, type FormEvent } from "react";
import { Button, Dialog, DialogContent, DialogHeader, DialogTitle, Input, useToast } from "@orbit/ui";
import { useOrbit } from "../data/OrbitProvider.tsx";
import { t } from "../i18n.ts";

/** Creates a project (a proceso, a materia…) inside a space; the sidebar lists it right away. */
export function NewProjectDialog({ spaceId, onClose, onCreated }: { spaceId: string | null; onClose: () => void; onCreated: (projectId: string) => void }) {
  const { profile, createProject } = useOrbit();
  const toast = useToast();
  const [name, setName] = useState("");
  const [problem, setProblem] = useState(false);

  async function submit(e: FormEvent) {
    e.preventDefault();
    if (!name.trim() || !spaceId) {
      setProblem(true);
      return;
    }
    try {
      const project = await createProject({ name: name.trim(), space_id: spaceId });
      toast(t("toast.created"));
      setName("");
      setProblem(false);
      onCreated(project.id);
    } catch {
      toast(t("toast.failed"), "error");
    }
  }

  return (
    <Dialog open={spaceId !== null} onOpenChange={(o) => !o && onClose()}>
      <DialogContent>
<DialogHeader>
<DialogTitle>{`${t("projects.new")} ${profile?.vocabulary.project ?? ""}`.trim()}</DialogTitle>
</DialogHeader>
        <form onSubmit={submit} className="flex flex-col gap-4" noValidate>
          <label className="flex flex-col gap-1.5 text-sm">
            <span className="label-mono">{t("projects.name")}</span>
            <Input value={name} onChange={(e) => setName(e.target.value)} autoFocus aria-invalid={problem || undefined} />
          </label>
          {problem ? (
            <p role="alert" className="-mt-2 text-sm text-danger">
              {t("item.titleRequired")}
            </p>
          ) : null}
          <div className="flex justify-end gap-2">
            <Button type="button" variant="ghost" onClick={onClose}>
              {t("action.cancel")}
            </Button>
            <Button type="submit" variant="accent">
              {t("action.save")}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
