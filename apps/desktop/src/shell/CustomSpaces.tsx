/**
 * Espacios personalizados (T50 Q27). The person names a space and picks how it looks (Tablero or
 * Lista). Today Orbit can only keep it as a local draft (T49 `custom-space-drafts`): the core has no
 * contract yet to create a space, so it cannot hold items.
 * HUECO: the drafts show in the menu labelled "Borrador" and explain why; once the integrator adds
 * the space-creation contract, a draft becomes a real space with its id and items.
 */
import { useState } from "react";
import { Columns3, List, Plus, Sparkles } from "lucide-react";
import { Button, Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, Input, Label, SidebarMenuButton, SidebarMenuItem, cn, useToast } from "@orbit/ui";
import { listCustomSpaceDrafts, saveCustomSpaceDraft, type CustomSpaceDraft, type CustomSpaceView } from "../lib/custom-space-drafts.ts";

const KINDS: { id: CustomSpaceView; label: string; body: string; icon: typeof Columns3 }[] = [
  { id: "kanban", label: "Tablero", body: "Columnas por estado: pendiente, en curso, hecho.", icon: Columns3 },
  { id: "list", label: "Lista", body: "Una fila por cosa, ordenada por fecha.", icon: List },
];

/** A tiny picture of each kind, so the choice is visual. */
function Preview({ kind }: { kind: CustomSpaceView }) {
  if (kind === "kanban") {
    return (
      <span className="grid h-14 w-full grid-cols-3 gap-1" aria-hidden>
        {[3, 2, 1].map((n, i) => (
          <span key={i} className="flex flex-col gap-1 rounded-[4px] bg-muted p-1">
            {Array.from({ length: n }, (_, j) => <span key={j} className="h-2 rounded-[2px] bg-surface relief" />)}
          </span>
        ))}
      </span>
    );
  }
  return (
    <span className="flex h-14 w-full flex-col gap-1 rounded-[4px] bg-muted p-1" aria-hidden>
      {[0, 1, 2, 3].map((i) => <span key={i} className="h-2 rounded-[2px] bg-surface relief" />)}
    </span>
  );
}

function read(profileId: string): CustomSpaceDraft[] {
  try {
    return listCustomSpaceDrafts(window.localStorage, profileId);
  } catch {
    return [];
  }
}

export function CustomSpaces({ profileId }: { profileId: string }) {
  const toast = useToast();
  const [drafts, setDrafts] = useState(() => read(profileId));
  const [creating, setCreating] = useState(false);
  const [open, setOpen] = useState<CustomSpaceDraft | null>(null);
  const [name, setName] = useState("");
  const [kind, setKind] = useState<CustomSpaceView>("kanban");
  const [shownFor, setShownFor] = useState(profileId);
  if (shownFor !== profileId) {
    setShownFor(profileId);
    setDrafts(read(profileId));
  }

  const save = () => {
    try {
      saveCustomSpaceDraft(window.localStorage, profileId, { id: crypto.randomUUID(), name, view: kind });
      setDrafts(read(profileId));
      setCreating(false);
      setName("");
      toast("Espacio guardado como borrador");
    } catch (error) {
      toast(error instanceof Error ? error.message : "No se pudo guardar el espacio", "error");
    }
  };

  return (
    <>
      {drafts.map((d) => (
        <SidebarMenuItem key={d.id}>
          <SidebarMenuButton tooltip={`${d.name} · borrador`} onClick={() => setOpen(d)}>
            <span className="size-2 shrink-0 rounded-[2px] border border-dashed border-muted-foreground" aria-hidden />
            <span className="min-w-0 flex-1 truncate text-muted-foreground">{d.name}</span>
            <span className="rounded-field border border-dashed border-border px-1 text-[10px] text-muted-foreground">Borrador</span>
          </SidebarMenuButton>
        </SidebarMenuItem>
      ))}
      <SidebarMenuItem>
        <SidebarMenuButton tooltip="Nuevo espacio" onClick={() => setCreating(true)} className="text-muted-foreground" data-testid="new-space">
          <Plus />
          <span>Nuevo espacio</span>
        </SidebarMenuButton>
      </SidebarMenuItem>

      <Dialog open={creating} onOpenChange={setCreating}>
        <DialogContent className="gap-4 p-5 sm:max-w-[520px]">
          <DialogHeader>
            <DialogTitle>Nuevo espacio</DialogTitle>
            <DialogDescription>Ponle nombre y elige cómo quieres verlo.</DialogDescription>
          </DialogHeader>
          <form
            className="flex flex-col gap-4"
            onSubmit={(e) => {
              e.preventDefault();
              save();
            }}
          >
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="space-name">Nombre</Label>
              <Input id="space-name" value={name} onChange={(e) => setName(e.target.value)} placeholder="Por ejemplo: Clientes nuevos" maxLength={80} />
            </div>
            <div role="radiogroup" aria-label="Tipo de espacio" className="grid grid-cols-2 gap-3">
              {KINDS.map((k) => (
                <button
                  key={k.id}
                  type="button"
                  role="radio"
                  aria-checked={kind === k.id}
                  onClick={() => setKind(k.id)}
                  className={cn(
                    "flex cursor-pointer flex-col gap-2 rounded-card border p-3 text-left transition-colors",
                    kind === k.id ? "border-foreground/40 bg-surface-2 relief" : "border-border hover:bg-muted",
                  )}
                >
                  <Preview kind={k.id} />
                  <span className="flex items-center gap-1.5 text-[13px] font-medium">
                    <k.icon className="size-4" /> {k.label}
                  </span>
                  <span className="text-xs text-muted-foreground">{k.body}</span>
                </button>
              ))}
            </div>
            <p className="rounded-control border border-dashed border-border px-3 py-2 text-xs text-muted-foreground">
              Por ahora el espacio queda como <strong className="font-medium text-foreground">borrador</strong> en este equipo: todavía no guarda tareas. Más tipos (Tabla, Calendario, Cronograma) llegan después.
            </p>
            <div className="flex justify-end gap-2">
              <Button type="button" variant="ghost" onClick={() => setCreating(false)}>Cancelar</Button>
              <Button type="submit" disabled={!name.trim()}>Crear borrador</Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>

      <Dialog open={open !== null} onOpenChange={(o) => !o && setOpen(null)}>
        <DialogContent className="gap-3 p-5 sm:max-w-[440px]">
          <DialogHeader>
            <DialogTitle>{open?.name}</DialogTitle>
            <DialogDescription>Borrador · {open?.view === "kanban" ? "Tablero" : "Lista"}</DialogDescription>
          </DialogHeader>
          {open ? <Preview kind={open.view} /> : null}
          <p className="text-[13px] text-muted-foreground">
            Este espacio todavía es un borrador: Orbit aún no puede crear espacios nuevos en tu base de datos, así que no guarda tareas. Cuando esa función llegue, se convertirá en un espacio normal con el nombre y la vista que elegiste.
          </p>
          <p className="flex items-center gap-1.5 text-xs text-muted-foreground">
            <Sparkles className="size-3.5" /> Mientras tanto, usa los espacios de tu oficio o pídeselo al asistente.
          </p>
        </DialogContent>
      </Dialog>
    </>
  );
}
