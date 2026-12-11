import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { AppShell, Button, DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel, DropdownMenuTrigger, SidebarNav, ToastProvider, useToast, type NavGroupData, type NavItemData } from "@orbit/ui";
import { Bot, CalendarDays, CreditCard, FolderKanban, Inbox, LayoutGrid, Moon, MoreHorizontal, Plus, RotateCcw, Settings, Sun, Sunrise, User } from "lucide-react";
import { NoticeBridge } from "./board/NoticeBridge.tsx";
import { SectionBoard, type SectionBoardHandle } from "./board/SectionBoard.tsx";
import { CATALOG, MODULE_TITLES, isBoardSection, projectOf, spaceOf } from "./board/sections.ts";
import { AssistantOrb, AssistantProvider } from "./components/AssistantHost.tsx";
import { NewProjectDialog } from "./components/NewProjectDialog.tsx";
import { Onboarding } from "./components/Onboarding.tsx";
import { LoadingBlock, gate } from "./components/States.tsx";
import { OrbitProvider, useOrbit } from "./data/OrbitProvider.tsx";
import { t } from "./i18n.ts";
import { back, canBack, canForward, currentEntry, forward, prune, pushEntry, startHistory, type NavEntry } from "./lib/nav-history.ts";
import type { Command } from "./lib/palette.ts";
import { NoticeHost, useNoticePosition } from "./notify/notify.tsx";
import { CommandPalette } from "./shell/CommandPalette.tsx";
import { Kiosk } from "./shell/Kiosk.tsx";
import { enterView, slideWidth } from "./shell/motion.ts";
import { TopBar } from "./shell/TopBar.tsx";
import { AboutView, AccountView, SettingsView } from "./views/PageViews.tsx";

const DARK_KEY = "orbit.dark";
const noop = () => undefined;
const DOTS = ["accent", "warn", "ok", "danger"] as const;

function Workspace({ dark, onSetDark }: { dark: boolean; onSetDark: (dark: boolean) => void }) {
  const { phase, offline, profile, profiles, spaces, projects, items, reload, selectProfile } = useOrbit();
  const toast = useToast();
  const position = useNoticePosition();
  const board = useRef<SectionBoardHandle | null>(null);
  const [collapsed, setCollapsed] = useState(false);
  const [history, setHistory] = useState(() => startHistory({ section: "today" }));
  const { section, questionId } = currentEntry(history);
  const go = useCallback((target: NavEntry) => setHistory((h) => pushEntry(h, target)), []);
  const setSection = useCallback((id: string) => go({ section: id }), [go]);
  const [paletteOpen, setPaletteOpen] = useState(false);
  const sidebar = useRef<HTMLDivElement>(null);
  const viewRef = useRef<HTMLDivElement>(null);
  const [newProjectSpace, setNewProjectSpace] = useState<string | null>(null);
  // `choosing`: the onboarding is open on purpose (re-choosing a trade); `fresh`: the board was just chosen, so it builds in view.
  const [choosing, setChoosing] = useState(false);
  const [fresh, setFresh] = useState(false);

  const choose = (id: string) =>
    selectProfile(id).then(
      () => {
        setChoosing(false);
        setFresh(true);
        setSection("today");
        toast(t("toast.profile"));
      },
      () => toast(t("toast.failed"), "error"),
    );

  const inbox = items.filter((i) => i.status === "backlog" && i.kind !== "time_block").length;
  const orderedSpaces = [...spaces].sort((a, b) => a.order - b.order);

  const groups: NavGroupData[] = [
    {
      items: [
        { id: "today", title: t("section.today"), icon: Sunrise },
        { id: "inbox", title: t("section.inbox"), icon: Inbox, badge: inbox || undefined },
        { id: "calendar", title: t("section.calendar"), icon: CalendarDays },
        { id: "agents", title: t("section.agents"), icon: Bot },
      ],
    },
    {
      heading: t("section.spaces"),
      items: orderedSpaces.map<NavItemData>((s, i) => ({
        id: `space:${s.id}`,
        title: s.name,
        dot: DOTS[i % DOTS.length],
        selectable: true,
        children: [
          ...projects.filter((p) => p.space_id === s.id).map<NavItemData>((p) => ({ id: `project:${p.id}`, title: p.name, icon: FolderKanban })),
          { id: `newproject:${s.id}`, title: t("section.newProject"), icon: Plus },
        ],
      })),
    },
  ];
  const bottomItems: NavItemData[] = [
    { id: "settings", title: t("section.settings"), icon: Settings },
    { id: "about", title: t("section.about"), icon: User },
    { id: "account", title: t("section.account"), icon: CreditCard },
    { id: "theme", title: dark ? t("nav.light") : t("nav.dark"), icon: dark ? Sun : Moon },
  ];

  const onSelect = (id: string) => {
    if (id === "theme") onSetDark(!dark);
    else if (id.startsWith("newproject:")) setNewProjectSpace(id.slice(11));
    else go({ section: id });
  };

  const sectionTitle = (() => {
    const space = spaceOf(section);
    const project = projectOf(section);
    if (space) return spaces.find((s) => s.id === space)?.name ?? section;
    if (project) return projects.find((p) => p.id === project)?.name ?? section;
    return t(`section.${section}` as Parameters<typeof t>[0]);
  })();

  const sectionExists = useCallback(
    (id: string) => {
      const space = spaceOf(id);
      const project = projectOf(id);
      if (space) return spaces.some((x) => x.id === space);
      if (project) return projects.some((x) => x.id === project);
      return true;
    },
    [spaces, projects],
  );
  // A deleted project must not stay reachable with "back".
  useEffect(() => {
    if (spaces.length === 0) return;
    setHistory((h) => prune(h, sectionExists));
  }, [spaces, projects, sectionExists]);

  useEffect(() => slideWidth(sidebar.current, collapsed ? 0 : 260), [collapsed]);
  useEffect(() => enterView(viewRef.current), [section, profile?.id]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setPaletteOpen((v) => !v);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  const commands = useMemo<Command[]>(() => {
    const goto = t("palette.goto");
    const list: Command[] = [
      { id: "go:today", title: t("section.today"), group: goto, keywords: ["inicio", "hoy"] },
      { id: "go:inbox", title: t("section.inbox"), group: goto },
      { id: "go:calendar", title: t("section.calendar"), group: goto },
      { id: "go:agents", title: t("section.agents"), group: goto },
      ...[...spaces].sort((a, b) => a.order - b.order).map((x) => ({ id: `go:space:${x.id}`, title: x.name, group: goto })),
      ...projects.map((x) => ({ id: `go:project:${x.id}`, title: x.name, group: goto })),
      { id: "go:settings", title: t("section.settings"), group: goto },
      { id: "go:about", title: t("section.about"), group: goto },
      { id: "go:account", title: t("section.account"), group: goto },
      { id: "theme", title: t("palette.theme"), group: t("palette.actions"), keywords: ["oscuro", "claro", "tema"] },
    ];
    if (isBoardSection(section)) {
      list.push({ id: "reset", title: t("palette.reset"), group: t("palette.actions"), keywords: ["tablero"] });
      for (const key of CATALOG) list.push({ id: `add:${key}`, title: `${t("palette.addModule")}: ${MODULE_TITLES[key]}`, group: t("palette.actions") });
    }
    return list;
  }, [spaces, projects, section]);

  const runCommand = (id: string) => {
    if (id === "theme") onSetDark(!dark);
    else if (id === "reset") board.current?.reset();
    else if (id.startsWith("add:")) board.current?.addModule(id.slice(4) as (typeof CATALOG)[number]);
    else if (id.startsWith("go:")) go({ section: id.slice(3) });
  };

  // After a profile switch the spaces arrive a moment later; the board must not be built from the old ones.
  const spacesMatch = profile !== null && spaces.length > 0 && spaces.every((s) => s.profile_id === profile.id);
  const blocked = gate(phase, offline, () => void reload()) ?? (profile && !spacesMatch ? <LoadingBlock /> : null);

  if (!blocked && (choosing || (phase === "ready" && !profile))) {
    return (
      <div className="flex h-full flex-col bg-background">
        <TopBar minimal canBack={false} canForward={false} onBack={noop} onForward={noop} onHome={noop} onSearch={noop} sidebarCollapsed={false} onToggleSidebar={noop} />
        <Onboarding profiles={profiles} onChoose={(id) => void choose(id)} />
      </div>
    );
  }

  let body: React.ReactNode = null;
  if (blocked) body = <div className="h-full overflow-auto p-4">{blocked}</div>;
  else if (profile && isBoardSection(section)) body = <SectionBoard key={`${profile.id}:${section}`} section={section} handleRef={board} animateBuild={fresh && section === "today"} focusQuestionId={section === "agents" ? questionId : undefined} />;
  else if (section === "settings") body = <SettingsView dark={dark} onSetDark={onSetDark} />;
  else if (section === "about") body = <AboutView onChangeTrade={() => setChoosing(true)} />;
  else if (section === "account") body = <AccountView />;

  return (
    <>
      <AppShell
        titleBar={<TopBar
            canBack={canBack(history)}
            canForward={canForward(history)}
            onBack={() => setHistory(back)}
            onForward={() => setHistory(forward)}
            onHome={() => go({ section: "today" })}
            onSearch={() => setPaletteOpen(true)}
            sidebarCollapsed={collapsed}
            onToggleSidebar={() => setCollapsed((v) => !v)}
          />}
        sidebar={
          <div ref={sidebar} className="h-full shrink-0 overflow-hidden" style={{ width: 260 }} inert={collapsed}>
            <SidebarNav
              groups={groups}
              bottomItems={bottomItems}
              activeId={section}
              footerCard={{ title: t("nav.planTitle"), body: t("nav.planBody"), action: t("nav.planAction"), onAction: () => go({ section: "account" }) }}
              onSelect={onSelect}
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
          <div className="flex shrink-0 items-end gap-3 px-6 pb-3 pt-4">
            <div className="min-w-0 flex-1">
              <p className="flex items-center gap-1.5 text-xs text-muted-foreground">
                <LayoutGrid className="size-3.5" strokeWidth={1.75} />
                <span className="truncate">{profile?.name ?? "Orbit"}</span>
              </p>
              <h1 className="mt-1 truncate text-2xl font-semibold tracking-tight">{sectionTitle}</h1>
            </div>
            {!blocked && isBoardSection(section) ? (
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <Button variant="ghost" size="icon" aria-label={t("view.menu")}>
                    <MoreHorizontal />
                  </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end">
                  <DropdownMenuLabel>{t("board.add").toUpperCase()}</DropdownMenuLabel>
                  {CATALOG.map((key) => (
                    <DropdownMenuItem key={key} onSelect={() => board.current?.addModule(key)}>
                      {MODULE_TITLES[key]}
                    </DropdownMenuItem>
                  ))}
                  <DropdownMenuLabel>{t("palette.actions").toUpperCase()}</DropdownMenuLabel>
                  <DropdownMenuItem onSelect={() => board.current?.reset()}>
                    <RotateCcw className="size-4" /> {t("board.reset")}
                  </DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>
            ) : null}
          </div>
          <div ref={viewRef} className="min-h-0 flex-1">{body}</div>
        </div>
      </AppShell>
      <NewProjectDialog
        spaceId={newProjectSpace}
        onClose={() => setNewProjectSpace(null)}
        onCreated={(id) => {
          setNewProjectSpace(null);
          setSection(`project:${id}`);
        }}
      />
      <CommandPalette open={paletteOpen} onClose={() => setPaletteOpen(false)} commands={commands} onRun={runCommand} />
      <Kiosk />
      <AssistantOrb dark={dark} />
      <NoticeBridge boardRef={board} navigate={go} />
      <NoticeHost dark={dark} position={position} titleBar />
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
        <AssistantProvider>
          <Workspace dark={dark} onSetDark={setDark} />
        </AssistantProvider>
      </OrbitProvider>
    </ToastProvider>
  );
}
