import { useEffect, useRef, useState } from "react";
import { AppShell, Button, DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel, DropdownMenuTrigger, SidebarNav, ToastProvider, useToast, type NavGroupData, type NavItemData } from "@orbit/ui";
import { Bot, CalendarDays, CreditCard, FolderKanban, House, Inbox, Layers, Moon, PanelLeftClose, PanelLeftOpen, Plus, RotateCcw, Settings, Sun, Sunrise, User } from "lucide-react";
import { insideTauri } from "./api/config.ts";
import { NoticeBridge } from "./board/NoticeBridge.tsx";
import { SectionBoard, type SectionBoardHandle } from "./board/SectionBoard.tsx";
import { CATALOG, MODULE_TITLES, isBoardSection, projectOf, spaceOf } from "./board/sections.ts";
import { AssistantActivity, AssistantOrb, AssistantProvider } from "./components/AssistantHost.tsx";
import { NewProjectDialog } from "./components/NewProjectDialog.tsx";
import { Onboarding } from "./components/Onboarding.tsx";
import { LoadingBlock, gate } from "./components/States.tsx";
import { TitleBar } from "./components/TitleBar.tsx";
import { subscribeNavigation } from "./assistant/navigation.ts";
import { OrbitProvider, useOrbit } from "./data/OrbitProvider.tsx";
import { t } from "./i18n.ts";
import { NoticeHost, useNoticePosition } from "./notify/notify.tsx";
import { AboutView, AccountView, SettingsView } from "./views/PageViews.tsx";
import { HomeView } from "./views/HomeView.tsx";

const DARK_KEY = "orbit.dark";

function Workspace({ dark, onSetDark }: { dark: boolean; onSetDark: (dark: boolean) => void }) {
  const { phase, offline, profile, profiles, spaces, projects, items, reload, selectProfile } = useOrbit();
  const toast = useToast();
  const position = useNoticePosition();
  const board = useRef<SectionBoardHandle | null>(null);
  const [collapsed, setCollapsed] = useState(false);
  const [section, setSection] = useState("home");
  const [highlight, setHighlight] = useState<string | null>(null);
  const [questionId, setQuestionId] = useState<string | undefined>(undefined);
  const go = (target: { section: string; questionId?: string }) => {
    setQuestionId(target.questionId);
    setSection(target.section);
  };

  // The assistant navigates while it works: switch the view and light up what it touched (T34).
  useEffect(
    () =>
      subscribeNavigation((target) => {
        setQuestionId(undefined);
        setSection(target.section);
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
  const [newProjectSpace, setNewProjectSpace] = useState<string | null>(null);
  // `choosing`: the onboarding is open on purpose (re-choosing a trade); `fresh`: the board was just chosen, so it builds in view.
  const [choosing, setChoosing] = useState(false);
  const [fresh, setFresh] = useState(false);

  const choose = (id: string) =>
    selectProfile(id).then(
      () => {
        setChoosing(false);
        setFresh(true);
        setSection("home");
        toast(t("toast.profile"));
      },
      () => toast(t("toast.failed"), "error"),
    );

  const inbox = items.filter((i) => i.status === "backlog" && i.kind !== "time_block").length;
  const orderedSpaces = [...spaces].sort((a, b) => a.order - b.order);

  const groups: NavGroupData[] = [
    {
      items: [
        { id: "home", title: t("section.home"), icon: House },
        { id: "today", title: t("section.today"), icon: Sunrise },
        { id: "inbox", title: t("section.inbox"), icon: Inbox, badge: inbox || undefined },
        { id: "calendar", title: t("section.calendar"), icon: CalendarDays },
        { id: "agents", title: t("section.agents"), icon: Bot },
      ],
    },
    {
      heading: t("section.spaces"),
      items: orderedSpaces.map<NavItemData>((s) => ({
        id: `space:${s.id}`,
        title: s.name,
        icon: Layers,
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

  let body: React.ReactNode = null;
  if (blocked) body = <div className="h-full overflow-auto p-4">{blocked}</div>;
  else if (section === "home") body = <HomeView />;
  else if (profile && isBoardSection(section)) body = <SectionBoard key={`${profile.id}:${section}`} section={section} handleRef={board} animateBuild={fresh && section === "today"} focusQuestionId={section === "agents" ? questionId : undefined} />;
  else if (section === "settings") body = <SettingsView dark={dark} onSetDark={onSetDark} />;
  else if (section === "about") body = <AboutView onChangeTrade={() => setChoosing(true)} />;
  else if (section === "account") body = <AccountView />;

  return (
    <>
      <AppShell
        titleBar={<TitleBar />}
        sidebar={
          <div className={`h-full shrink-0 overflow-hidden transition-[width] duration-300 ease-in-out motion-reduce:transition-none ${collapsed ? "w-0" : "w-[260px]"}`} inert={collapsed}>
            <SidebarNav
              groups={groups}
              bottomItems={bottomItems}
              activeId={section}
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
          <div className="flex h-10 shrink-0 items-center gap-2 border-b border-border px-3 text-[13px] text-muted-foreground" aria-label={t("nav.path")}>
            <button type="button" onClick={() => setCollapsed((v) => !v)} aria-label={collapsed ? t("nav.expand") : t("nav.collapse")} className="flex size-7 cursor-pointer items-center justify-center rounded-control hover:bg-muted hover:text-foreground">
              {collapsed ? <PanelLeftOpen className="size-4" /> : <PanelLeftClose className="size-4" />}
            </button>
            <span className="truncate">{profile?.name ?? "Orbit"}</span>
            <span>/</span>
            <span className="truncate text-foreground">{sectionTitle}</span>
            {!blocked && isBoardSection(section) ? (
              <div className="ml-auto flex items-center gap-1.5">
                <DropdownMenu>
                  <DropdownMenuTrigger asChild>
                    <Button variant="outline" size="sm">
                      <Plus /> {t("board.add")}
                    </Button>
                  </DropdownMenuTrigger>
                  <DropdownMenuContent align="end">
                    <DropdownMenuLabel>{t("board.add").toUpperCase()}</DropdownMenuLabel>
                    {CATALOG.map((key) => (
                      <DropdownMenuItem key={key} onSelect={() => board.current?.addModule(key)}>
                        {MODULE_TITLES[key]}
                      </DropdownMenuItem>
                    ))}
                  </DropdownMenuContent>
                </DropdownMenu>
                <Button variant="ghost" size="sm" onClick={() => board.current?.reset()}>
                  <RotateCcw /> {t("board.reset")}
                </Button>
              </div>
            ) : null}
          </div>
          <div className="min-h-0 flex-1">{body}</div>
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
      <AssistantOrb dark={dark} />
      <NoticeBridge boardRef={board} navigate={go} />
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
        <AssistantProvider>
          <Workspace dark={dark} onSetDark={setDark} />
        </AssistantProvider>
      </OrbitProvider>
    </ToastProvider>
  );
}
