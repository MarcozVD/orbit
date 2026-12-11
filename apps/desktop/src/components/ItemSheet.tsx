import { useEffect, useMemo, useState, type FormEvent, type ReactNode } from "react";
import type { Calculation, Item, ItemKind, ItemPriority, ItemStatus } from "@orbit/shared";
import { Button, DeadlineExplanation, Input, Select, Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle, Textarea, useToast } from "@orbit/ui";
import { Calculator, Trash2 } from "lucide-react";
import { ApiError } from "../api/client.ts";
import { nudgeManual } from "../shell/nudge.ts";
import type { CreateItem } from "../api/types.ts";
import { useOrbit } from "../data/OrbitProvider.tsx";
import { t, tDynamic } from "../i18n.ts";

const KINDS: ItemKind[] = ["task", "event", "deadline", "note", "milestone", "reminder", "time_block"];
const STATUSES: ItemStatus[] = ["backlog", "todo", "in_progress", "blocked", "done", "cancelled"];
const PRIORITIES: ItemPriority[] = ["low", "medium", "high", "urgent"];
const TIMED: ItemKind[] = ["event", "time_block"];

function Field({ label, children }: { label: string; children: ReactNode }) {
  return (
    <label className="flex flex-col gap-1.5 text-sm">
      <span className="label-mono">{label}</span>
      {children}
    </label>
  );
}

/** `2026-12-10T09:00:00-05:00` → `2026-12-10T09:00` for `<input type="datetime-local">`. */
const toLocalInput = (v: string | null) => (v ? v.slice(0, 16) : "");

/** `<input type="datetime-local">` value → RFC 3339 with the machine's current offset. */
function fromLocalInput(v: string): string | null {
  if (!v) return null;
  const d = new Date(v);
  if (Number.isNaN(d.getTime())) return null;
  const off = -d.getTimezoneOffset();
  const sign = off >= 0 ? "+" : "-";
  const hh = String(Math.floor(Math.abs(off) / 60)).padStart(2, "0");
  const mm = String(Math.abs(off) % 60).padStart(2, "0");
  return `${v}:00${sign}${hh}:${mm}`;
}

export interface ItemFormProps {
  /** `null` creates a new item. */
  item: Item | null;
  /** Defaults for a new item. */
  defaults?: { spaceId?: string | null; projectId?: string | null };
  /** Called after a successful save, or on cancel. */
  onDone: () => void;
  /**
   * Inline forms (the Detail block of a view) must not grab the focus: focusing the title scrolled
   * the page down to the form and the person lost the place they were reading (T50 Q26).
   */
  inline?: boolean;
}

/** The API's own words when it gave a reason; the generic line otherwise. */
const failure = (error: unknown) => (error instanceof ApiError && error.status > 0 && error.message ? error.message : t("toast.failed"));

/** The item's form: used inline by the Detail module and inside the "new item" dialog. */
export function ItemForm({ item, defaults, onDone, inline = false }: ItemFormProps) {
  const { spaces, projects, profile, createItem, updateItem, deleteItem, loadCalculation } = useOrbit();
  const [confirmDelete, setConfirmDelete] = useState(false);
  const toast = useToast();
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [kind, setKind] = useState<ItemKind>("task");
  const [status, setStatus] = useState<ItemStatus>("todo");
  const [priority, setPriority] = useState<ItemPriority>("medium");
  const [spaceId, setSpaceId] = useState("");
  const [projectId, setProjectId] = useState("");
  const [due, setDue] = useState("");
  const [starts, setStarts] = useState("");
  const [ends, setEnds] = useState("");
  const [problem, setProblem] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [calc, setCalc] = useState<{ state: "idle" | "loading" | "error" | "none" } | { state: "ready"; value: Calculation }>({ state: "idle" });

  // Reset the form when another item is shown or the server changed this one.
  useEffect(() => {
    setTitle(item?.title ?? "");
    setDescription(item?.description ?? "");
    setKind(item?.kind ?? "task");
    setStatus(item?.status ?? "todo");
    setPriority(item?.priority ?? "medium");
    setSpaceId(item?.space_id ?? defaults?.spaceId ?? spaces[0]?.id ?? "");
    setProjectId(item?.project_id ?? defaults?.projectId ?? "");
    setDue(item?.due_date ?? "");
    setStarts(toLocalInput(item?.starts_at ?? null));
    setEnds(toLocalInput(item?.ends_at ?? null));
    setProblem(null);
    setCalc({ state: "idle" });
  }, [item, defaults, spaces]);

  const spaceProjects = useMemo(() => projects.filter((p) => p.space_id === spaceId), [projects, spaceId]);
  const vocab = profile?.vocabulary;

  async function showCalc() {
    if (!item) return;
    setCalc({ state: "loading" });
    try {
      const value = await loadCalculation(item.id);
      setCalc(value ? { state: "ready", value } : { state: "none" });
    } catch {
      setCalc({ state: "error" });
    }
  }

  async function submit(e: FormEvent) {
    e.preventDefault();
    if (!title.trim()) {
      setProblem(t("item.titleRequired"));
      return;
    }
    setBusy(true);
    try {
      const fields = {
        title: title.trim(),
        description: description.trim() || null,
        kind,
        status,
        priority,
        space_id: spaceId,
        project_id: projectId || null,
        due_date: due || null,
        starts_at: TIMED.includes(kind) ? fromLocalInput(starts) : null,
        ends_at: TIMED.includes(kind) ? fromLocalInput(ends) : null,
      };
      if (item) {
        await updateItem(item.id, fields);
        toast(t("toast.saved"));
        nudgeManual("edit");
      } else {
        const input: CreateItem = {
          ...fields,
          assignee: null,
          calculation_id: null,
          estimated_minutes: null,
          tags: [],
          depends_on: [],
          recurrence: null,
          source: "manual",
        };
        await createItem(input);
        toast(t("toast.created"));
        nudgeManual("create");
      }
      onDone();
    } catch (error) {
      toast(failure(error), "error");
    } finally {
      setBusy(false);
    }
  }

  async function remove() {
    if (!item) return;
    setBusy(true);
    try {
      await deleteItem(item.id);
      toast(t("toast.deleted"));
      onDone();
    } catch (error) {
      toast(failure(error), "error");
      setConfirmDelete(false);
    } finally {
      setBusy(false);
    }
  }

  return (
        <form onSubmit={submit} className="flex flex-col gap-4" noValidate>
          <Field label={t("item.title")}>
            <Input value={title} onChange={(e) => setTitle(e.target.value)} aria-invalid={problem ? true : undefined} autoFocus={!inline} />
          </Field>
          {problem ? (
            <p role="alert" className="-mt-2 text-sm text-danger">
              {problem}
            </p>
          ) : null}
          <div className="grid grid-cols-2 gap-3 @2xl:grid-cols-3 @5xl:grid-cols-6">
            <Field label={t("item.kind")}>
              <Select value={kind} onChange={(e) => setKind(e.target.value as ItemKind)}>
                {KINDS.map((k) => (
                  <option key={k} value={k}>
                    {tDynamic("kind", k)}
                  </option>
                ))}
              </Select>
            </Field>
            <Field label={t("item.status")}>
              <Select value={status} onChange={(e) => setStatus(e.target.value as ItemStatus)}>
                {STATUSES.map((s) => (
                  <option key={s} value={s}>
                    {tDynamic("status", s)}
                  </option>
                ))}
              </Select>
            </Field>
            <Field label={t("item.space")}>
              <Select
                value={spaceId}
                onChange={(e) => {
                  setSpaceId(e.target.value);
                  setProjectId("");
                }}
              >
                {spaces.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name}
                  </option>
                ))}
              </Select>
            </Field>
            <Field label={vocab ? vocab.project.charAt(0).toUpperCase() + vocab.project.slice(1) : t("item.project")}>
              <Select value={projectId} onChange={(e) => setProjectId(e.target.value)}>
                <option value="">{t("item.none")}</option>
                {spaceProjects.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name}
                  </option>
                ))}
              </Select>
            </Field>
            <Field label={t("item.priority")}>
              <Select value={priority} onChange={(e) => setPriority(e.target.value as ItemPriority)}>
                {PRIORITIES.map((p) => (
                  <option key={p} value={p}>
                    {tDynamic("priority", p)}
                  </option>
                ))}
              </Select>
            </Field>
            <Field label={t("item.due")}>
              <Input type="date" value={due} onChange={(e) => setDue(e.target.value)} />
            </Field>
          </div>
          {TIMED.includes(kind) ? (
            <div className="grid grid-cols-2 gap-3">
              <Field label={t("item.starts")}>
                <Input type="datetime-local" value={starts} onChange={(e) => setStarts(e.target.value)} />
              </Field>
              <Field label={t("item.ends")}>
                <Input type="datetime-local" value={ends} onChange={(e) => setEnds(e.target.value)} />
              </Field>
            </div>
          ) : null}
          <Field label={t("item.description")}>
            <Textarea value={description} onChange={(e) => setDescription(e.target.value)} />
          </Field>

          {item?.due_date ? (
            <div className="rounded-card bg-surface-2 p-3">
              <Button type="button" variant="soft" size="sm" onClick={showCalc} disabled={calc.state === "loading"}>
                <Calculator /> {t("action.calc")}
              </Button>
              {calc.state === "loading" ? <p className="mt-3 animate-pulse text-sm text-muted-foreground">{t("state.loading")}</p> : null}
              {calc.state === "none" ? <p className="mt-3 text-sm text-muted-foreground">{t("item.calc.none")}</p> : null}
              {calc.state === "error" ? (
                <p role="alert" className="mt-3 text-sm text-danger">
                  {t("toast.failed")}
                </p>
              ) : null}
              {calc.state === "ready" ? (
                <div className="mt-4">
                  <DeadlineExplanation calc={calc.value} />
                </div>
              ) : null}
            </div>
          ) : null}

          <div className="flex flex-wrap items-center justify-end gap-2 pt-1">
            {item ? (
              confirmDelete ? (
                <span className="mr-auto flex items-center gap-2 text-xs text-muted-foreground" role="group" aria-label={t("item.deleteConfirm")}>
                  {t("item.deleteConfirm")}
                  <Button type="button" variant="destructive" size="sm" onClick={() => void remove()} disabled={busy} data-testid="item-delete-confirm">
                    {t("action.delete")}
                  </Button>
                  <Button type="button" variant="ghost" size="sm" onClick={() => setConfirmDelete(false)}>
                    {t("action.cancel")}
                  </Button>
                </span>
              ) : (
                <Button type="button" variant="ghost" className="mr-auto text-muted-foreground hover:text-danger" onClick={() => setConfirmDelete(true)} data-testid="item-delete">
                  <Trash2 /> {t("action.delete")}
                </Button>
              )
            ) : null}
            <Button type="button" variant="ghost" onClick={onDone}>
              {t("action.cancel")}
            </Button>
            <Button variant="accent" type="submit" disabled={busy}>
              {t("action.save")}
            </Button>
          </div>
        </form>
  );
}

export interface ItemSheetProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  item: Item | null;
  defaults?: { spaceId?: string | null; projectId?: string | null };
}

/** Side sheet to create an item (editing happens in the Detail module). */
export function ItemSheet({ open, onOpenChange, item, defaults }: ItemSheetProps) {
  const { profile } = useOrbit();
  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent className="w-[min(480px,100vw)] sm:max-w-none">
<SheetHeader>
<SheetTitle>{item ? t("item.edit") : t("item.new")}</SheetTitle>
<SheetDescription>{profile?.vocabulary.item}</SheetDescription>
</SheetHeader>
<div className="min-h-0 flex-1 overflow-y-auto px-4 pb-4">
        {open ? <ItemForm item={item} defaults={defaults} onDone={() => onOpenChange(false)} /> : null}
      </div></SheetContent>
    </Sheet>
  );
}
