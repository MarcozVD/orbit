import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Button, offerToast, DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuGroup, DropdownMenuLabel, DropdownMenuSeparator, DropdownMenuTrigger, SidebarInset, SidebarProvider, ToastProvider, TooltipProvider, useToast } from "@orbit/ui";
import { MoreHorizontal, RotateCcw } from "lucide-react";
import type { Item } from "@orbit/shared";
import { subscribeNavigation } from "./assistant/navigation.ts";
import { WorkflowsModule } from "./assistant/WorkflowsModule.tsx";
import { AgentsPage } from "./views/AgentsPage.tsx";
import { NoticeBridge } from "./board/NoticeBridge.tsx";
import { ViewScreen, type ViewHandle } from "./board/ViewScreen.tsx";
import { addableModules } from "./board/view-layout.ts";
import { MODULE_TITLES, isBoardSection, projectOf, spaceOf, type ModuleKey } from "./board/sections.ts";
import { ASSISTANT_OPEN_EVENT, AssistantProvider, useAssistant } from "./components/AssistantHost.tsx";
import { ItemSheet } from "./components/ItemSheet.tsx";
import { NewProjectDialog } from "./components/NewProjectDialog.tsx";
import { IdentityStep, Onboarding } from "./components/Onboarding.tsx";
import { LoadingBlock, gate } from "./components/States.tsx";
import { OrbitProvider, useOrbit } from "./data/OrbitProvider.tsx";
import { t } from "./i18n.ts";
import { addressName, chooseProfile, firstRunStep, needsIdentity, usePlan } from "./shell/plan.ts";
import { currentEntry, prune, pushEntry, startHistory, type NavEntry } from "./lib/nav-history.ts";
import { loadMenu, saveMenu, type MenuView } from "./lib/menu.ts";
import type { Command } from "./lib/palette.ts";
import { NoticePopover, type NoticePopoverHandle } from "./notify/NoticePopover.tsx";
import { NoticeHost, useNoticePosition } from "./notify/notify.tsx";
import { CommandPalette } from "./shell/CommandPalette.tsx";
import { Kiosk } from "./shell/Kiosk.tsx";
import { arrive, slideWidth, switchTheme } from "./motion/index.ts";
import { ViewTransition } from "./motion/ViewTransition.tsx";
import { AppSidebar } from "./shell/AppSidebar.tsx";
import { AssistantPanel } from "./shell/AssistantPanel.tsx";
import { HeaderStrip } from "./shell/HeaderStrip.tsx";
import { StageChip, useStage } from "./shell/useStage.tsx";
import { hasInlineSurface } from "./shell/conversation.ts";
import { applyAppearance, applyZoom, readZoom, syncWindowBackground } from "./shell/appearance.ts";
import { readDesktopPreferences } from "./lib/desktop-preferences.ts";
import { GLOW_EVENT, NUDGE_EVENT, NUDGE_PROMPT, PREFILL_EVENT, neverNudge, type ManualAction } from "./shell/nudge.ts";
import { AboutView, AccountView, SettingsView } from "./views/PageViews.tsx";
import { HomeView } from "./views/HomeView.tsx";

const DARK_KEY = "orbit.dark";
const ASSISTANT_KEY = "orbit.assistant.open";
const PANEL_WIDTH = 380;

function Workspace({ dark, onSetDark, themeMode, onSetTheme }: { dark: boolean; onSetDark: (dark: boolean) => void; themeMode: ThemeMode; onSetTheme: (mode: ThemeMode) => void }) {
  const { phase, offline, profile, profiles, spaces, projects, items, reload, selectProfile } = useOrbit();
  const profileId = profile?.id ?? null;
  const activeSpaceIds = useMemo(() => profileId === null ? null : new Set(
    spaces.filter((space) => space.profile_id === profileId).map((space) => space.id),
  ), [profileId, spaces]);
  const { plan, chosen, identity, setChosen, setIdentity } = usePlan(profile?.id ?? null);
  const toast = useToast();
  const position = useNoticePosition();
  const board = useRef<ViewHandle | null>(null);
  const notices = useRef<NoticePopoverHandle | null>(null);
  const [itemSheet, setItemSheet] = useState<{ item: Item | null } | null>(null);
  const openItem = (item: Item | null) => setItemSheet({ item });
  const [history, setHistory] = useState(() => startHistory({ section: "home" }));
  const { section, questionId } = currentEntry(history);
  const [highlight, setHighlight] = useState<string | null>(null);
  const go = useCallback((target: NavEntry) => setHistory((h) => pushEntry(h, target)), []);
  // Notices about approvals land on the bell, where they are answered (T42 Q7).
  const goFromNotice = useCallback((target: NavEntry) => (target.section === "inbox" ? notices.current?.show() : go(target)), [go]);
  const setSection = useCallback((id: string) => go({ section: id }), [go]);
  const stage = useStage(setSection, section);
  const [paletteOpen, setPaletteOpen] = useState(false);
  const panel = useRef<HTMLDivElement>(null);
  const [assistantOpen, setAssistantOpen] = useState(() => window.localStorage.getItem(ASSISTANT_KEY) === "1");
  const assistant = useAssistant();
  const [menu, setMenuState] = useState<MenuView[]>([]);
  useEffect(() => {
    if (profile) setMenuState(loadMenu(window.localStorage, profile.id, profile.kind));
  }, [profile]);
  const setMenu = (views: MenuView[]) => {
    setMenuState(views);
    if (profile) saveMenu(window.localStorage, profile.id, views);
  };
  const [newProjectSpace, setNewProjectSpace] = useState<string | null>(null);
  // `choosing`: the onboarding is open on purpose (re-choosing a trade).
  const [choosing, setChoosing] = useState(false);
  // T74: a launch without a name is a first run: name, then «¿A qué te dedicas?», then the board.
  const [welcome, setWelcome] = useState(() => needsIdentity(identity));

  const choose = (id: string) => {
    // T60: the free plan opens two trades; the rest stay locked with the reason shown.
    const next = chooseProfile(plan, chosen, id, profile?.id ?? null);
    if (!next.access.allowed) {
      toast(next.access.reason ?? t("onboarding.locked"), "error");
      return;
    }
    setChosen(next.chosen);
    return selectProfile(id).then(
      () => {
        setChoosing(false);
        setWelcome(false);
        setSection("home");
        toast(t("toast.profile"));
      },
      () => toast(t("toast.failed"), "error"),
    );
  };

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
      arrive(element);
    };
    const timer = window.setTimeout(reveal, 350);
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
      if (settle) window.clearTimeout(settle);
    };
  }, [highlight, section, items]);

  const inbox = items.filter((i) => i.status === "backlog" && i.kind !== "time_block").length;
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

  // The assistant panel slides open on the right; its state survives a restart.
  useEffect(() => {
    slideWidth(panel.current, assistantOpen ? PANEL_WIDTH : 0);
    window.localStorage.setItem(ASSISTANT_KEY, assistantOpen ? "1" : "0");
  }, [assistantOpen]);
  useEffect(() => {
    const open = () => setAssistantOpen(true);
    window.addEventListener(ASSISTANT_OPEN_EVENT, open);
    return () => window.removeEventListener(ASSISTANT_OPEN_EVENT, open);
  }, []);
  // T50 Q29: after a manual action, offer the assistant once (rules in shell/nudge.ts) and make its
  // button glow. Accepting opens the panel with a start of the request in the box.
  useEffect(() => {
    const onNudge = (event: Event) => {
      const kind = (event as CustomEvent<{ kind: ManualAction }>).detail?.kind;
      if (!kind) return;
      // A moment after the action's own toast, so the two do not land together.
      window.setTimeout(() => {
      window.dispatchEvent(new Event(GLOW_EVENT));
      offerToast(t("nudge.title"), {
        description: t("nudge.body"),
        action: {
          label: t("nudge.try"),
          onClick: () => {
            setAssistantOpen(true);
            window.setTimeout(() => window.dispatchEvent(new CustomEvent(PREFILL_EVENT, { detail: { text: NUDGE_PROMPT[kind] } })), 60);
          },
        },
        dismiss: { label: t("nudge.never"), onClick: neverNudge },
      });
      }, 1200);
    };
    window.addEventListener(NUDGE_EVENT, onNudge);
    return () => window.removeEventListener(NUDGE_EVENT, onNudge);
  }, []);
  // When the assistant starts working (voice included), its panel shows what it does.
  useEffect(() => {
    // Nothing shows the conversation in place any more (T50 Q23 chose the panel); kept for inline surfaces.
    if (assistant.thinking && !hasInlineSurface()) setAssistantOpen(true);
  }, [assistant.thinking]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "j") {
        e.preventDefault();
        setAssistantOpen((v) => !v);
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
      for (const key of addableModules(profile?.id)) list.push({ id: `add:${key}`, title: `${t("palette.addModule")}: ${MODULE_TITLES[key]}`, group: t("palette.actions") });
    }
    return list;
  }, [spaces, projects, isBoard, profile?.id]);

  const runCommand = (id: string) => {
    if (id === "theme") onSetDark(!dark);
    else if (id === "reset") board.current?.reset();
    else if (id.startsWith("add:")) board.current?.addModule(id.slice(4) as ModuleKey);
    else if (id.startsWith("go:")) go({ section: id.slice(3) });
  };

  // After a profile switch the spaces arrive a moment later; the board must not be built from the old ones.
  const spacesMatch = profile !== null && spaces.length > 0 && spaces.every((s) => s.profile_id === profile.id);
  const blocked = gate(phase, offline, () => void reload()) ?? (profile && !spacesMatch ? <LoadingBlock /> : null);

  const step = phase === "ready" ? firstRunStep(welcome, identity, Boolean(profile)) : null;
  if (!blocked && (choosing || step)) {
    // T60: on the very first run Orbit asks who you are before the trade; «choose a trade again»
    // keeps the name and only shows the trades.
    const firstRun = step === "identity";
    const address = addressName(identity);
    return (
      <div className="flex h-full flex-col bg-background">
        <HeaderStrip minimal title="" assistantOpen={false} onToggleAssistant={() => undefined} notices={null} />
        {firstRun ? (
          <IdentityStep initial={identity} onSave={(next) => setIdentity(next)} />
        ) : (
          <Onboarding
            profiles={profiles}
            onChoose={(id) => void choose(id)}
            plan={plan}
            chosen={chosen}
            active={profile?.id ?? null}
            greeting={address ? `${t("onboarding.greeting")}, ${address}.` : undefined}
            words={!welcome}
          />
        )}
      </div>
    );
  }

  let body: React.ReactNode = null;
  if (blocked) body = <div className="h-full overflow-auto p-6">{blocked}</div>;
  else if (section === "home") body = <HomeView onGo={(id) => go({ section: id })} onOpenItem={openItem}/>;
  else if (profile && section === "agents") body = <AgentsPage profile={profile} questionId={questionId} selectedId={itemSheet?.item?.id} openItem={openItem} />;
  else if (profile && section === "workflows") body = <WorkflowsModule page />;
  else if (profile && isBoardSection(section)) body = <ViewScreen key={`${profile.id}:${section}`} section={section} handleRef={board} onNavigate={(id) => go({ section: id })} />;
  else if (section === "settings") body = <SettingsView themeMode={themeMode} onSetTheme={onSetTheme} />;
  else if (section === "about") body = <AboutView onChangeTrade={() => setChoosing(true)} />;
  else if (section === "account") body = <AccountView />;

  const space = spaceOf(section);
  const project = projectOf(section);
  const trail = project ? spaces.find((s) => s.id === projects.find((p) => p.id === project)?.space_id)?.name : space ? (profile?.name ?? undefined) : (profile?.name ?? undefined);

  const viewMenu =
    !blocked && isBoard ? (
      <DropdownMenu>
        <DropdownMenuTrigger render={<Button variant="ghost" size="icon-sm" aria-label={t("view.menu")} className="text-muted-foreground" />}>
          <MoreHorizontal />
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end">
          <DropdownMenuGroup>
            <DropdownMenuLabel>{t("board.add")}</DropdownMenuLabel>
            {addableModules(profile?.id).map((key) => (
              <DropdownMenuItem key={key} onClick={() => board.current?.addModule(key)}>
                {MODULE_TITLES[key]}
              </DropdownMenuItem>
            ))}
          </DropdownMenuGroup>
          <DropdownMenuSeparator />
          <DropdownMenuGroup>
            <DropdownMenuLabel>{t("palette.actions")}</DropdownMenuLabel>
            <DropdownMenuItem onClick={() => board.current?.reset()}>
              <RotateCcw className="size-4" /> {t("board.reset")}
            </DropdownMenuItem>
          </DropdownMenuGroup>
        </DropdownMenuContent>
      </DropdownMenu>
    ) : null;

  return (
    <TooltipProvider>
      <SidebarProvider className="h-full min-h-0">
        <AppSidebar
          profile={profile}
          profiles={profiles}
          menu={menu}
          spaces={spaces}
          projects={projects}
          items={items}
          active={section}
          dark={dark}
          inboxCount={inbox}
          onGo={(id) => go({ section: id })}
          onSearch={() => setPaletteOpen(true)}
          onChooseProfile={(id) => void choose(id)}
          onChooseTrade={() => setChoosing(true)}
          onNewProject={setNewProjectSpace}
          onToggleTheme={() => onSetDark(!dark)}
          onMenuChange={setMenu}
        />
        <SidebarInset className="min-h-0 min-w-0 overflow-hidden border border-border bg-surface relief">
          <HeaderStrip
            trail={trail}
            title={sectionTitle}
            actions={viewMenu}
            assistantOpen={assistantOpen}
            onToggleAssistant={() => setAssistantOpen((v) => !v)}
            notices={<NoticePopover handleRef={notices} onOpenItem={openItem} onSeeAll={() => go({ section: "inbox" })} />}
          />
          <div className="flex min-h-0 flex-1">
            <div className="relative min-h-0 min-w-0 flex-1">
              <ViewTransition id={`${section}:${profile?.id ?? ""}`} className="h-full">{body}</ViewTransition>
              <StageChip step={stage.step} onSkip={stage.skip} />
            </div>
            <div ref={panel} className="h-full shrink-0 overflow-hidden border-l border-border" style={{ width: assistantOpen ? PANEL_WIDTH : 0 }} inert={!assistantOpen}>
              <AssistantPanel open={assistantOpen} onClose={() => setAssistantOpen(false)} dark={dark} />
            </div>
          </div>
        </SidebarInset>
      </SidebarProvider>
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
      <ItemSheet item={itemSheet?.item ?? null} open={itemSheet !== null} onOpenChange={(open) => { if (!open) setItemSheet(null); }} />
      <NoticeBridge boardRef={board} navigate={goFromNotice} section={section} profileId={profileId} activeSpaceIds={activeSpaceIds} />
      <NoticeHost dark={dark} position={position} titleBar />
    </TooltipProvider>
  );
}

export type ThemeMode = "light" | "dark" | "system";

function readThemeMode(): ThemeMode {
  const saved = window.localStorage.getItem(DARK_KEY);
  return saved === "0" ? "light" : saved === "system" ? "system" : "dark";
}

export default function App() {
  // Dark is the default (T42 Q15); light and "follow the system" (T50 Q30) stay one click away.
  const [mode, setMode] = useState<ThemeMode>(readThemeMode);
  const [systemDark, setSystemDark] = useState(() => window.matchMedia?.("(prefers-color-scheme: dark)").matches ?? true);
  useEffect(() => {
    const query = window.matchMedia?.("(prefers-color-scheme: dark)");
    if (!query) return;
    const on = () => setSystemDark(query.matches);
    query.addEventListener("change", on);
    return () => query.removeEventListener("change", on);
  }, []);
  const dark = mode === "system" ? systemDark : mode === "dark";
  const setDark = useCallback((next: boolean) => setMode(next ? "dark" : "light"), []);
  useEffect(() => {
    window.localStorage.setItem(DARK_KEY, mode === "system" ? "system" : mode === "dark" ? "1" : "0");
  }, [mode]);
  // Accent, typeface and zoom (T50 Q30), from the saved preferences, before the first paint settles.
  useEffect(() => {
    applyAppearance(readDesktopPreferences(window.localStorage));
    void applyZoom(readZoom());
  }, []);
  const themed = useRef(false);
  useEffect(() => {
    const apply = () => document.documentElement.classList.toggle("dark", dark);
    // The window behind the page takes the theme colour too, or resizing flashes a pale band (T57).
    void syncWindowBackground(dark);
    // The first paint takes the saved theme at once; only a real switch cross-fades.
    if (themed.current) switchTheme(apply);
    else apply();
    themed.current = true;
  }, [dark]);
  return (
    <ToastProvider>
      <OrbitProvider>
        <AssistantProvider>
          <Workspace dark={dark} onSetDark={setDark} themeMode={mode} onSetTheme={setMode} />
        </AssistantProvider>
      </OrbitProvider>
    </ToastProvider>
  );
}
