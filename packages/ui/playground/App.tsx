import { useEffect, useState } from "react";
import { AppShell, Sidebar, TodayScreen, type PlanBlock, type ScreenState } from "../src";
import { exampleProfile, exampleProfiles, exampleToday } from "./fixtures";

const states: { key: ScreenState; label: string }[] = [
  { key: "ready", label: "Normal" },
  { key: "loading", label: "Cargando" },
  { key: "empty", label: "Vacío" },
  { key: "error", label: "Error" },
];

function readInitial() {
  const q = new URLSearchParams(window.location.search);
  return {
    dark: q.get("theme") === "dark",
    state: (q.get("state") as ScreenState | null) ?? "ready",
    collapsed: q.get("collapsed") === "1",
  };
}

export function App() {
  const init = readInitial();
  const [dark, setDark] = useState(init.dark);
  const [collapsed, setCollapsed] = useState(init.collapsed);
  const [state, setState] = useState<ScreenState>(init.state);
  const [active, setActive] = useState("today");
  const [plan, setPlan] = useState<PlanBlock[]>(exampleToday.plan);

  useEffect(() => {
    document.documentElement.classList.toggle("dark", dark);
  }, [dark]);

  return (
    <AppShell
      sidebar={
        <Sidebar
          profile={exampleProfile}
          profiles={exampleProfiles}
          onSelectProfile={() => undefined}
          workspaces={[
            { key: "space:procesos", label: "Procesos" },
            { key: "space:clientes", label: "Poderdantes" },
            { key: "space:audiencias", label: "Audiencias" },
          ]}
          views={[
            { key: "kanban", label: "Kanban" },
            { key: "list", label: "Lista" },
            { key: "calendar", label: "Calendario" },
            { key: "projects", label: "Proyectos" },
          ]}
          inboxCount={3}
          active={active}
          onNavigate={setActive}
          collapsed={collapsed}
          onToggleCollapsed={() => setCollapsed((v) => !v)}
          dark={dark}
          onToggleDark={() => setDark((v) => !v)}
          notifications={2}
        />
      }
      topBar={
        <div className="flex items-center gap-2 px-2 text-xs text-muted-foreground" data-playground-bar>
          <span className="label-mono">Playground · datos de ejemplo · estado:</span>
          {states.map((s) => (
            <button
              key={s.key}
              type="button"
              onClick={() => setState(s.key)}
              className={`cursor-pointer rounded-full px-2.5 py-1 ${state === s.key ? "bg-accent text-accent-foreground" : "bg-surface hover:bg-muted"}`}
            >
              {s.label}
            </button>
          ))}
        </div>
      }
    >
      <div className="flex min-h-full flex-col">
        <TodayScreen
          state={state}
          data={{ ...exampleToday, plan }}
          dark={dark}
          onRetry={() => setState("ready")}
          onPlanChange={setPlan}
        />
      </div>
    </AppShell>
  );
}
