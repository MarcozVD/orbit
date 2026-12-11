import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { AppShell, Button, DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuGroup, DropdownMenuLabel, DropdownMenuSeparator, DropdownMenuTrigger, SidebarNav, ToastProvider, useToast, type NavGroupData, type NavItemData } from "@orbit/ui";
import { Bot, CalendarDays, CreditCard, FolderKanban, House, Inbox, LayoutGrid, Moon, MoreHorizontal, Plus, RotateCcw, Settings, Sun, Sunrise, User, Workflow } from "lucide-react";
import type { Item } from "@orbit/shared";
import { subscribeNavigation } from "./assistant/navigation.ts";
import { WorkflowsModule } from "./assistant/WorkflowsModule.tsx";
import { AgentsView } from "./board/AgentsModule.tsx";
import { NoticeBridge } from "./board/NoticeBridge.tsx";
import { ViewScreen, type ViewHandle } from "./board/ViewScreen.tsx";
import { ADDABLE } from "./board/view-layout.ts";
import { MODULE_TITLES, isBoardSection, projectOf, spaceOf, type ModuleKey } from "./board/sections.ts";
import { AssistantActivity, AssistantOrb, AssistantProvider } from "./components/AssistantHost.tsx";
import { ItemSheet } from "./components/ItemSheet.tsx";
import { NewProjectDialog } from "./components/NewProjectDialog.tsx";
import { Onboarding } from "./components/Onboarding.tsx";
import { LoadingBlock, gate } from "./components/States.tsx";
import { OrbitProvider, useOrbit } from "./data/OrbitProvider.tsx";
import { t } from "./i18n.ts";
import { back, canBack, canForward, currentEntry, forward, prune, pushEntry, startHistory, type NavEntry } from "./lib/nav-history.ts";
import type { Command } from "./lib/palette.ts";
import { NoticePopover, type NoticePopoverHandle } from "./notify/NoticePopover.tsx";
import { NoticeHost, useNoticePosition } from "./notify/notify.tsx";
import { CommandPalette } from "./shell/CommandPalette.tsx";
import { Kiosk } from "./shell/Kiosk.tsx";
import { enterView, slideWidth } from "./shell/motion.ts";
import { TopBar } from "./shell/TopBar.tsx";
import { AboutView, AccountView, SettingsView } from "./views/PageViews.tsx";
import { HomeView } from "./views/HomeView.tsx";

const DARK_KEY = "orbit.dark";
const noop = () => undefined;
const DOTS = ["accent", "warn", "ok", "danger"] as const;

function Workspace({ dark, onSetDark }: { dark: boolean; onSetDark: (dark: boolean) => void }) {
  const { phase, offline, profile, profiles, spaces, projects, items, reload, selectProfile } = useOrbit();
  const toast = useToast();
  const position = useNoticePosition();
  const board = useRef<ViewHandle | null>(null);
  const notices = useRef<NoticePopoverHandle | null>(null);
  const [itemSheet, setItemSheet] = useState<{ item: Item | null } | null>(null);
  const openItem = (item: Item | null) => setItemSheet({ item });
  const [collapsed, setCollapsed] = useState(false);
  const [history, setHistory] = useState(() => startHistory({ section: "home" }));
  const { section, questionId } = currentEntry(history);
  const [highlight, setHighlight] = useState<string | null>(null);
  const go = useCallback((target: NavEntry) => {
    if (target.section === "inbox") {
      notices.current?.show();
      return;
    }
    setHistory((h) => pushEntry(h, target));
  }, []);
  const setSection = useCallback((id: string) => go({ section: id }), [go]);
  const [paletteOpen, setPaletteOpen] = useState(false);
  const sidebar = useRef<HTMLDivElement>(null);
  const viewRef = useRef<HTMLDivElement>(null);
  const [newProjectSpace, setNewProjectSpace] = useState<string | null>(null);
  // `choosing`: the onboarding is open on purpose (re-choosing a trade).
  const [choosing, setChoosing] = useState(false);

  const choose = (id: string) =>
    selectProfile(id).then(
      () => {
        setChoosing(false);
        setSection("home");
        toast(t("toast.profile"));
      },
      () => toast(t("toast.failed"), "error"),
    );

  // The assistant navigates while it works: switch the view and light up what it touched (T34).
  useEffect(
    () =>
      subscribeNavigation((target) => {
        setHistory((h) => pushEntry(h, { section: target.section }));
        setHighlight(target.itemId ?? null);
      }),
    [],
  );

  // Once the target view has painted, bring the highlighted item into sight and reveal it.
  const revealed = useRef<string | null>(null);
  useEffect(() => {
    if (!highlight || revealed.current === highlight) return;
    let attempts = 0;
    let cancelled = false;
    let settle: number | undefined;
    const reveal = () => {
      if (cancelled) return;
      const element = document.querySelector<HTMLElement>(`[data-item-id="${CSS.escape(highlight)}"]`);
      if (!element) {
        attempts += 1;
        if (attempts < 40) settle = window.setTimeout(reveal, 250);
        return;
      }
      revealed.current = highlight;
      element.scrollIntoView({ block: "center", behavior: "smooth" });
      element.classList.add("orbit-arrived");
      if (!window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
        // Loaded on demand so the first paint never waits for the animation library.
        void import("gsap")
          .then(({ gsap }) => {
            if (cancelled) return;
            gsap.fromTo(
              element,
              { autoAlpha: 0, y: 10, scale: 0.97 },
              { autoAlpha: 1, y: 0, scale: 1, duration: 0.42, ease: "power2.out", clearProps: "opacity,visibility,transform" },
            );
          })
          .catch(() => undefined);
      }
      window.setTimeout(() => element.classList.remove("orbit-arrived"), 2800);
    };
    const timer = window.setTimeout(reveal, 350);
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
      if (settle) window.clearTimeout(settle);
    };
  }, [highlight, section, items]);

  const inbox = items.filter((i) => i.status === "backlog" && i.kind !== "time_block").length;
  const orderedSpaces = [...spaces].sort((a, b) => a.order - b.order);

  const groups: NavGroupData[] = [
    {
      items: [
        { id: "home", title: t("section.home"), icon: House },
        { id: "today", title: t("section.today"), icon: Sunrise },
        { id: "inbox", title: t("section.inbox"), icon: Inbox, badge: inbox || undefined },
        { id: "workflows", title: t("section.workflows"), icon: Workflow },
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

  const isBoard = section !== "agents" && section !== "workflows" && isBoardSection(section);

  const commands = useMemo<Command[]>(() => {
    const goto = t("palette.goto");
    const list: Command[] = [
      { id: "go:home", title: t("section.home"), group: goto, keywords: ["inicio"] },
      { id: "go:today", title: t("section.today"), group: goto, keywords: ["inicio", "hoy"] },
      { id: "go:inbox", title: t("section.inbox"), group: goto },
      { id: "go:workflows", title: t("section.workflows"), group: goto },
      { id: "go:calendar", title: t("section.calendar"), group: goto },
      { id: "go:agents", title: t("section.agents"), group: goto },
      ...[...spaces].sort((a, b) => a.order - b.order).map((x) => ({ id: `go:space:${x.id}`, title: x.name, group: goto })),
      ...projects.map((x) => ({ id: `go:project:${x.id}`, title: x.name, group: goto })),
      { id: "go:settings", title: t("section.settings"), group: goto },
      { id: "go:about", title: t("section.about"), group: goto },
      { id: "go:account", title: t("section.account"), group: goto },
      { id: "theme", title: t("palette.theme"), group: t("palette.actions"), keywords: ["oscuro", "claro", "tema"] },
    ];
    if (isBoard) {
      list.push({ id: "reset", title: t("palette.reset"), group: t("palette.actions"), keywords: ["tablero"] });
      for (const key of ADDABLE) list.push({ id: `add:${key}`, title: `${t("palette.addModule")}: ${MODULE_TITLES[key]}`, group: t("palette.actions") });
    }
    return list;
  }, [spaces, projects, isBoard]);

  const runCommand = (id: string) => {
    if (id === "theme") onSetDark(!dark);
    else if (id === "reset") board.current?.reset();
    else if (id.startsWith("add:")) board.current?.addModule(id.slice(4) as ModuleKey);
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
  else if (section === "home") body = <HomeView />;
  else if (profile && section === "agents") body = <AgentsView page questionId={questionId} selectedId={itemSheet?.item?.id} openItem={openItem} />;
  else if (profile && section === "workflows") body = <WorkflowsModule page />;
  else if (profile && isBoardSection(section)) body = <ViewScreen key={`${profile.id}:${section}`} section={section} handleRef={board} onNavigate={(id) => go({ section: id })} />;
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
            onHome={() => go({ section: "home" })}
            onSearch={() => setPaletteOpen(true)}
            sidebarCollapsed={collapsed}
            onToggleSidebar={() => setCollapsed((v) => !v)}
            notices={<NoticePopover handleRef={notices} onOpenItem={openItem} />}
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
            {!blocked && isBoard ? (
              <DropdownMenu>
                <DropdownMenuTrigger render={<Button variant="ghost" size="icon" aria-label={t("view.menu")} />}>
                  <MoreHorizontal />
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end">
                  <DropdownMenuGroup>
                    <DropdownMenuLabel>{t("board.add").toUpperCase()}</DropdownMenuLabel>
                    {ADDABLE.map((key) => (
                      <DropdownMenuItem key={key} onClick={() => board.current?.addModule(key)}>
                        {MODULE_TITLES[key]}
                      </DropdownMenuItem>
                    ))}
                  </DropdownMenuGroup>
                  <DropdownMenuSeparator />
                  <DropdownMenuGroup>
                    <DropdownMenuLabel>{t("palette.actions").toUpperCase()}</DropdownMenuLabel>
                    <DropdownMenuItem onClick={() => board.current?.reset()}>
                      <RotateCcw className="size-4" /> {t("board.reset")}
                    </DropdownMenuItem>
                  </DropdownMenuGroup>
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
      {section !== "home" ? <AssistantActivity /> : null}
      <CommandPalette open={paletteOpen} onClose={() => setPaletteOpen(false)} commands={commands} onRun={runCommand} />
      <Kiosk />
      <ItemSheet item={itemSheet?.item ?? null} open={itemSheet !== null} onOpenChange={(open) => { if (!open) setItemSheet(null); }} />
      <AssistantOrb dark={dark} />
      <NoticeBridge boardRef={board} navigate={go} section={section} />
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
