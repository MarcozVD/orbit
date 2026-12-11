import { useEffect, useRef, useState } from "react";
import { AppShell, SidebarNav, ToastProvider, useToast, type NavGroupData, type NavItemData } from "@orbit/ui";
import { Bot, Hash, Inbox, LayoutDashboard, Moon, PanelLeftClose, PanelLeftOpen, Plus, RotateCcw, Sun, Sunrise } from "lucide-react";
import { insideTauri } from "./api/config.ts";
import { AssistantHost } from "./components/AssistantHost.tsx";
import { Onboarding } from "./components/Onboarding.tsx";
import { Board, type BoardHandle } from "./board/Board.tsx";
import { CATALOG, MODULE_TITLES } from "./board/layouts.ts";
import { LoadingBlock, gate } from "./components/States.tsx";
import { TitleBar } from "./components/TitleBar.tsx";
import { OrbitProvider, useOrbit } from "./data/OrbitProvider.tsx";
import { t } from "./i18n.ts";
import { NoticeHost, useNoticePosition } from "./notify/notify.tsx";

const DARK_KEY = "orbit.dark";

function Workspace({ dark, onToggleDark }: { dark: boolean; onToggleDark: () => void }) {
  const { phase, offline, profile, profiles, spaces, items, reload, selectProfile } = useOrbit();
  const [collapsed, setCollapsed] = useState(false);
  const inbox = items.filter((i) => i.status === "backlog" && i.kind !== "time_block").length;
  const groups: NavGroupData[] = [
    { items: [{ id: "today", title: t("nav.today"), icon: Sunrise }, { id: "inbox", title: t("nav.inbox"), icon: Inbox, badge: inbox || undefined }] },
    { heading: t("nav.boards"), items: [{ id: "board", title: `${t("nav.board")} · ${profile?.name ?? ""}`, icon: LayoutDashboard }] },
    { heading: t("nav.agents"), items: [{ id: "agents", title: t("nav.agents.entry"), icon: Bot }] },
  ];
  const bottomItems: NavItemData[] = [
    { id: "add", title: t("nav.addModule"), icon: Plus, children: CATALOG.map((key) => ({ id: `add:${key}`, title: MODULE_TITLES[key], icon: Hash })) },
    { id: "reset", title: t("nav.reset"), icon: RotateCcw },
    { id: "theme", title: dark ? t("nav.light") : t("nav.dark"), icon: dark ? Sun : Moon },
  ];
  const navigate = (key: string) => {
    if (key === "today") board.current?.focusModule("plan");
    else if (key === "inbox") board.current?.focusModule("inbox");
    else if (key === "agents") board.current?.focusModule("agents");
    else if (key === "reset") board.current?.reset();
    else if (key === "theme") onToggleDark();
    else if (key.startsWith("add:")) board.current?.addModule(key.slice(4) as (typeof CATALOG)[number]);
  };
  const toast = useToast();
  const position = useNoticePosition();
  const board = useRef<BoardHandle | null>(null);
  // `choosing`: the onboarding is open on purpose (re-choosing a trade); `fresh`: the board was just chosen, so it builds in view.
  const [choosing, setChoosing] = useState(false);
  const [fresh, setFresh] = useState(false);
  const choose = (id: string) =>
    selectProfile(id).then(
      () => {
        setChoosing(false);
        setFresh(true);
        toast(t("toast.profile"));
      },
      () => toast(t("toast.failed"), "error"),
    );

  // After a profile switch the spaces arrive a moment later; the board must not be built from the old ones.
  const spacesMatch = profile !== null && spaces.length > 0 && spaces.every((s) => s.profile_id === profile.id);
  const blocked = gate(phase, offline, () => void reload()) ?? (profile && !spacesMatch ? <LoadingBlock /> : null);

  if (!blocked && (choosing || (phase === "ready" && !profile))) {
    return (
      <div className="flex h-full flex-col bg-background">
        <TitleBar />
        <Onboarding profiles={profiles} onChoose={(id) => void choose(id)} />
      </div>
    );
  }

  return (
    <>
      <AppShell
        titleBar={<TitleBar />}
        sidebar={
          <div className={`h-full shrink-0 overflow-hidden transition-[width] duration-300 ease-in-out motion-reduce:transition-none ${collapsed ? "w-0" : "w-[260px]"}`} inert={collapsed}>
            <SidebarNav
              groups={groups}
              bottomItems={bottomItems}
              activeId="board"
              onSelect={navigate}
              workspace={{
                name: profile?.name ?? "Orbit",
                subtitle: t("nav.activeProfile"),
                options: profiles.map((p) => ({ id: p.id, name: p.name, disabled: !p.available, hint: p.available ? undefined : t("nav.soon") })),
                onSelect: (id) => void choose(id),
                footer: { label: t("profile.choose"), onClick: () => setChoosing(true) },
              }}
            />
          </div>
        }
      >
        <div className="flex h-full flex-col">
          <div className="flex h-9 shrink-0 items-center gap-2 border-b border-border px-3 text-[13px] text-muted-foreground" aria-label={t("nav.path")}>
            <button type="button" onClick={() => setCollapsed((v) => !v)} aria-label={collapsed ? t("nav.expand") : t("nav.collapse")} className="flex size-7 cursor-pointer items-center justify-center rounded-control hover:bg-muted hover:text-foreground">
              {collapsed ? <PanelLeftOpen className="size-4" /> : <PanelLeftClose className="size-4" />}
            </button>
            {profile?.name ?? "Orbit"} <span className="px-1.5">/</span> <span className="text-foreground">{t("nav.board")}</span>
          </div>
          <div className="min-h-0 flex-1">
            {blocked ? <div className="h-full overflow-auto p-4">{blocked}</div> : profile ? <Board key={profile.id} handleRef={board} animateBuild={fresh} /> : null}
          </div>
        </div>
      </AppShell>
      <AssistantHost dark={dark} />
      <NoticeHost dark={dark} position={position} titleBar={insideTauri()} />
    </>
  );
}

export default function App() {
  const [dark, setDark] = useState(() => window.localStorage.getItem(DARK_KEY) === "1");
  useEffect(() => {
    document.documentElement.classList.toggle("dark", dark);
    window.localStorage.setItem(DARK_KEY, dark ? "1" : "0");
  }, [dark]);
  return (
    <ToastProvider>
      <OrbitProvider>
        <Workspace dark={dark} onToggleDark={() => setDark((v) => !v)} />
      </OrbitProvider>
    </ToastProvider>
  );
}
