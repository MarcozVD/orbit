import { useEffect, useMemo, useState } from "react";
import type { Item } from "@orbit/shared";
import { Badge, Button } from "@orbit/ui";
import { Plus } from "lucide-react";
import { EmptyBlock, ViewHeader } from "../components/States.tsx";
import { SpaceChips } from "../components/SpaceChips.tsx";
import { useBoard } from "../board/BoardContext.tsx";
import { useOrbit } from "../data/OrbitProvider.tsx";
import { dueLabel } from "../lib/dates.ts";
import { t, tDynamic } from "../i18n.ts";

interface Props {
  projectId: string | null;
  onClearProject: () => void;
  onOpenItem: (item: Item | null, defaults?: { spaceId?: string | null; projectId?: string | null }) => void;
}

export function ListView({ projectId, onClearProject, onOpenItem }: Props) {
  const { spaces, items, projects, today } = useOrbit();
  const { selectedId } = useBoard();
  const [spaceId, setSpaceId] = useState<string | null>(null);
  const project = projects.find((p) => p.id === projectId) ?? null;
  useEffect(() => {
    if (project) setSpaceId(project.space_id);
  }, [project]);

  const rows = useMemo(
    () =>
      items
        .filter((i) => (spaceId ? i.space_id === spaceId : true) && (projectId ? i.project_id === projectId : true))
        .sort((a, b) => (a.due_date ?? "9999").localeCompare(b.due_date ?? "9999") || a.title.localeCompare(b.title)),
    [items, spaceId, projectId],
  );
  const projectName = new Map(projects.map((p) => [p.id, p.name]));

  return (
    <div>
      <ViewHeader
        title={project ? project.name : t("list.title")}
        actions={
          <Button variant="accent" size="sm" icon={<Plus />} onClick={() => onOpenItem(null, { spaceId: spaceId ?? project?.space_id, projectId })}>
            {t("action.create")}
          </Button>
        }
      />
      {project ? (
        <button type="button" onClick={onClearProject} className="mb-4 cursor-pointer text-sm text-accent underline">
          {t("list.filter.all")}
        </button>
      ) : null}
      <SpaceChips spaces={spaces} value={spaceId} onChange={setSpaceId} allLabel={t("list.filter.all")} />
      {rows.length === 0 ? (
        <EmptyBlock title={t("state.empty.items.title")} body={t("state.empty.items.body")} />
      ) : (
        <div className="overflow-x-auto rounded-card bg-surface">
          <table className="w-full min-w-[640px] text-left text-sm">
            <thead>
              <tr className="label-mono border-b border-border">
                <th className="px-3 py-1.5 font-normal">{t("list.col.title")}</th>
                <th className="px-3 py-1.5 font-normal">{t("list.col.status")}</th>
                <th className="px-3 py-1.5 font-normal">{t("list.col.due")}</th>
                <th className="px-3 py-1.5 font-normal">{t("list.col.priority")}</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((i) => (
                <tr key={i.id} className={`cursor-pointer border-b border-border last:border-0 hover:bg-muted/60 ${selectedId === i.id ? "bg-accent-soft" : ""}`} onClick={() => onOpenItem(i)}>
                  <td className="px-3 py-1.5">
                    <button
                      type="button"
                      className="cursor-pointer text-left font-medium"
                      onClick={(e) => {
                        e.stopPropagation();
                        onOpenItem(i);
                      }}
                    >
                      {i.title}
                    </button>
                    {i.project_id ? <div className="text-xs text-muted-foreground">{projectName.get(i.project_id)}</div> : null}
                  </td>
                  <td className="px-3 py-1.5">
                    <Badge tone={i.status === "done" ? "ok" : "neutral"}>{tDynamic("status", i.status)}</Badge>
                  </td>
                  <td className="px-3 py-1.5 font-mono text-[13px]">{i.due_date ? `${i.due_date} · ${dueLabel(i.due_date, today)}` : i.starts_at ? i.starts_at.slice(0, 16).replace("T", " ") : "—"}</td>
                  <td className="px-3 py-1.5">{tDynamic("priority", i.priority)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
