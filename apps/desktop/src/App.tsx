import { useEffect, useRef, useState } from "react";
import { AppShell, AssistantBar, Sidebar, ToastProvider, useToast, type SidebarSection } from "@orbit/ui";
import { insideTauri } from "./api/config.ts";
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
  const sections: SidebarSection[] = [
    { entries: [{ key: "today", label: t("nav.today"), icon: "today" }, { key: "inbox", label: t("nav.inbox"), icon: "inbox", badge: inbox }] },
    { title: t("nav.boards"), entries: [{ key: "board", label: `${t("nav.board")} · ${profile?.name ?? ""}`, icon: "board", active: true }] },
    { title: t("nav.agents"), entries: [{ key: "agents", label: t("nav.agents.entry"), icon: "agents" }] },
  ];
  const navigate = (key: string) => {
    if (key === "today") board.current?.focusModule("plan");
    else if (key === "inbox") board.current?.focusModule("inbox");
    else if (key === "agents") board.current?.focusModule("agents");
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
          <Sidebar
            sections={sections}
            onNavigate={navigate}
            collapsed={collapsed}
            onToggleCollapsed={() => setCollapsed((v) => !v)}
            profile={{ id: profile?.id ?? "", name: profile?.name ?? "Orbit", available: true }}
            profiles={profiles.map((p) => ({ id: p.id, name: p.name, available: p.available }))}
            onSelectProfile={(id) => void choose(id)}
            onChooseTrade={() => setChoosing(true)}
            chooseTradeLabel={t("profile.choose")}
            catalog={CATALOG.map((key) => ({ key, label: MODULE_TITLES[key] }))}
            onAddModule={(key) => board.current?.addModule(key as (typeof CATALOG)[number])}
            onResetBoard={() => board.current?.reset()}
            dark={dark}
            onToggleDark={onToggleDark}
          />
        }
        bottom={<AssistantBar unavailable={t("assistant.none")} />}
      >
        <div className="flex h-full flex-col">
          <div className="flex h-9 shrink-0 items-center border-b border-border px-3 text-[13px] text-muted-foreground" aria-label={t("nav.path")}>
            {profile?.name ?? "Orbit"} <span className="px-1.5">/</span> <span className="text-foreground">{t("nav.board")}</span>
          </div>
          <div className="min-h-0 flex-1">
            {blocked ? <div className="h-full overflow-auto p-4">{blocked}</div> : profile ? <Board key={profile.id} handleRef={board} animateBuild={fresh} /> : null}
          </div>
        </div>
      </AppShell>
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
