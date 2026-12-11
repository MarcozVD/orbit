import { Check, LayoutDashboard, Moon, Plus, RotateCcw, Sun } from "lucide-react";
import { Avatar } from "../components/avatar";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel, DropdownMenuTrigger } from "../components/dropdown-menu";
import { Tooltip } from "../components/tooltip";
import { cn } from "../lib/utils";

export interface SidebarProfile {
  id: string;
  name: string;
  available: boolean;
}

export interface CatalogEntry {
  key: string;
  label: string;
}

export interface RailProps {
  /** Modules the person can add to the board ("+ módulo"). */
  catalog: CatalogEntry[];
  onAddModule: (key: string) => void;
  onResetBoard: () => void;
  profile: SidebarProfile;
  profiles: SidebarProfile[];
  onSelectProfile: (id: string) => void;
  /** Opens the onboarding again to pick another trade. */
  onChooseTrade?: () => void;
  chooseTradeLabel?: string;
  dark: boolean;
  onToggleDark: () => void;
}

const BTN =
  "flex size-8 cursor-pointer items-center justify-center rounded-control text-muted-foreground hover:bg-muted hover:text-foreground data-[state=open]:bg-muted";

/** Thin icon rail (D34): the saved board, "+ módulo", and at the bottom theme and profile. No sections. */
export function Rail(p: RailProps) {
  return (
    <aside className="flex w-12 shrink-0 flex-col items-center gap-1 border-r border-border bg-surface py-2" aria-label="Orbit">
      <div className="mb-2 flex size-8 items-center justify-center rounded-full bg-accent text-accent-foreground" aria-hidden>
        <span className="size-3 rounded-full border-2 border-current" />
      </div>

      <Tooltip label={`Tablero: ${p.profile.name}`}>
        <button type="button" aria-label={`Tablero de ${p.profile.name}`} aria-current="page" className={cn(BTN, "bg-accent-soft text-accent hover:text-accent")}>
          <LayoutDashboard className="size-[18px]" />
        </button>
      </Tooltip>

      <DropdownMenu>
        <Tooltip label="Agregar módulo">
          <DropdownMenuTrigger asChild>
            <button type="button" aria-label="Agregar módulo" className={BTN}>
              <Plus className="size-[18px]" />
            </button>
          </DropdownMenuTrigger>
        </Tooltip>
        <DropdownMenuContent side="right" align="start">
          <DropdownMenuLabel>AGREGAR MÓDULO</DropdownMenuLabel>
          {p.catalog.map((c) => (
            <DropdownMenuItem key={c.key} onSelect={() => p.onAddModule(c.key)}>
              {c.label}
            </DropdownMenuItem>
          ))}
        </DropdownMenuContent>
      </DropdownMenu>

      <Tooltip label="Restablecer tablero">
        <button type="button" aria-label="Restablecer tablero" className={BTN} onClick={p.onResetBoard}>
          <RotateCcw className="size-4" />
        </button>
      </Tooltip>

      <div className="mt-auto flex flex-col items-center gap-1">
        <Tooltip label={p.dark ? "Modo claro" : "Modo oscuro"}>
          <button type="button" aria-label={p.dark ? "Modo claro" : "Modo oscuro"} className={BTN} onClick={p.onToggleDark}>
            {p.dark ? <Sun className="size-[18px]" /> : <Moon className="size-[18px]" />}
          </button>
        </Tooltip>
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <button type="button" aria-label={`Perfil activo: ${p.profile.name}. Cambiar perfil`} className="mt-1 cursor-pointer rounded-full">
              <Avatar name={p.profile.name} />
            </button>
          </DropdownMenuTrigger>
          <DropdownMenuContent side="right" align="end">
            <DropdownMenuLabel>CAMBIAR PERFIL</DropdownMenuLabel>
            {p.profiles.map((pr) => (
              <DropdownMenuItem key={pr.id} disabled={!pr.available} onSelect={() => p.onSelectProfile(pr.id)} className={cn(!pr.available && "opacity-60")}>
                <span className="flex-1">{pr.name}</span>
                {!pr.available && <span className="text-xs text-muted-foreground">Próximamente</span>}
                {pr.id === p.profile.id && <Check />}
              </DropdownMenuItem>
            ))}
            {p.onChooseTrade ? <DropdownMenuItem onSelect={p.onChooseTrade}>{p.chooseTradeLabel ?? "Elegir oficio de nuevo…"}</DropdownMenuItem> : null}
          </DropdownMenuContent>
        </DropdownMenu>
      </div>
    </aside>
  );
}
