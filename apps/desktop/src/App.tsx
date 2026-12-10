import { useEffect, useMemo, useRef, useState } from "react";
import { AppShell, Sidebar, ToastProvider, useToast, type NavSpec } from "@orbit/ui";
import type { Item } from "@orbit/shared";
import { insideTauri } from "./api/config.ts";
import { noticeFor, type NoticeText } from "./notify/mapping.ts";
import { NoticeHost, notify, useNoticePosition } from "./notify/notify.tsx";
import { useOrbitEvents } from "./notify/useOrbitEvents.ts";
import { ItemSheet } from "./components/ItemSheet.tsx";
import { gate } from "./components/States.tsx";
import { TitleBar } from "./components/TitleBar.tsx";
import { OrbitProvider, useOrbit } from "./data/OrbitProvider.tsx";
import { pluralize } from "./lib/vocabulary.ts";
import { t } from "./i18n.ts";
import { CalendarView } from "./views/CalendarView.tsx";
import { ComingSoonView } from "./views/ComingSoonView.tsx";
import { InboxView } from "./views/InboxView.tsx";
import { KanbanView } from "./views/KanbanView.tsx";
import { ListView } from "./views/ListView.tsx";
import { ProjectsView } from "./views/ProjectsView.tsx";
import { TodayView } from "./views/TodayView.tsx";

const DARK_KEY = "orbit.dark";

/** `default_view` of a profile → the nav key that opens it. `table` has no view of its own yet. */
const VIEW_FOR_DEFAULT: Record<string, string> = { today: "today", kanban: "kanban", list: "list", calendar: "calendar", table: "list" };

const SOON_TITLES: Record<string, string> = {
  assistant: "Asistente",
  gcal: "Calendario Google",
  telegram: "Telegram",
  agents: "Agentes",
  notifications: "Notificaciones",
};

const COPY: NoticeText = {
  created: (who) => `${t("notice.created")} ${who}`,
  scheduled: (who) => `${t("notice.scheduled")} ${who}`,
  deadlineFailed: t("notice.deadlineFailed"),
  question: (who) => `${t("notice.question")} ${who}`,
  runStarted: (who) => `${t("notice.runStarted")} ${who}`,
  runFinished: (who) => `${t("notice.runFinished")} ${who}`,
  noticeSent: t("notice.sent"),
  view: t("notice.view"),
  answer: t("notice.answer"),
};

interface DefaultsForNew {
  spaceId?: string | null;
  projectId?: string | null;
}

function Workspace({ dark, onToggleDark }: { dark: boolean; onToggleDark: () => void }) {
  const orbit = useOrbit();
  const toast = useToast();
  const { phase, offline, profile, profiles, spaces, items, reload, selectProfile } = orbit;
  const [nav, setNav] = useState("today");
  const [collapsed, setCollapsed] = useState(false);
  const [projectFilter, setProjectFilter] = useState<string | null>(null);
  const [sheet, setSheet] = useState<{ open: boolean; item: Item | null; defaults?: DefaultsForNew }>({ open: false, item: null });

  const word = profile?.vocabulary.project ?? "proyecto";
  const workspaces = useMemo<NavSpec[]>(
    () => [...spaces].sort((a, b) => a.order - b.order).map((s) => ({ key: `space:${s.id}`, label: s.name })),
    [spaces],
  );
  const views = useMemo<NavSpec[]>(
    () => [
      { key: "kanban", label: t("view.kanban") },
      { key: "list", label: t("view.list") },
      { key: "calendar", label: t("view.calendar") },
      { key: "projects", label: `${t("projects.progressOf")} ${pluralize(word)}` },
    ],
    [word],
  );

  // Open the profile's first view once it is known, and again when the person switches profile.
  const profileId = profile?.id;
  useEffect(() => {
    if (profile) setNav(VIEW_FOR_DEFAULT[profile.default_view] ?? "today");
    // Only when the *profile* changes, not on every refresh of its data.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [profileId]);

  const position = useNoticePosition();
  const navRef = useRef(nav);
  navRef.current = nav;
  useEffect(() => notify.clear, [position]);
  useOrbitEvents((event) => {
    const notice = noticeFor(event, { nav: navRef.current }, COPY);
    if (notice) notify.show(notice, { position, onAction: (target) => setNav(target) });
  });

  const openItem = (item: Item | null, defaults?: DefaultsForNew) => setSheet({ open: true, item, defaults });
  const inboxCount = items.filter((i) => i.status === "backlog" && i.kind !== "time_block").length;

  const navigate = (key: string) => {
    if (key !== "list") setProjectFilter(null);
    setNav(key);
  };

  const blocked = nav === "today" ? null : gate(phase, offline, () => void reload());

  let body;
  if (nav === "today") body = <TodayView dark={dark} />;
  else if (blocked) body = blocked;
  else if (nav === "inbox") body = <InboxView onOpenItem={openItem} />;
  else if (nav === "kanban") body = <KanbanView spaceId={spaces[0]?.id ?? null} onOpenItem={openItem} />;
  else if (nav.startsWith("space:")) body = <KanbanView spaceId={nav.slice(6)} onOpenItem={openItem} />;
  else if (nav === "list")
    body = <ListView projectId={projectFilter} onClearProject={() => setProjectFilter(null)} onOpenItem={openItem} />;
  else if (nav === "calendar") body = <CalendarView onOpenItem={openItem} />;
  else if (nav === "projects")
    body = (
      <ProjectsView
        onOpenProject={(id) => {
          setProjectFilter(id);
          setNav("list");
        }}
      />
    );
  else body = <ComingSoonView title={SOON_TITLES[nav] ?? nav} />;

  return (
    <>
      <AppShell
        topBar={<TitleBar />}
        sidebar={
          <Sidebar
            profile={{ id: profile?.id ?? "", name: profile?.name ?? "Orbit", available: true }}
            profiles={profiles.map((p) => ({ id: p.id, name: p.name, available: p.available }))}
            onSelectProfile={(id) => selectProfile(id).then(() => toast(t("toast.profile")), () => toast(t("toast.failed"), "error"))}
            workspaces={workspaces}
            views={views}
            inboxCount={inboxCount}
            active={nav}
            onNavigate={navigate}
            collapsed={collapsed}
            onToggleCollapsed={() => setCollapsed((v) => !v)}
            dark={dark}
            onToggleDark={onToggleDark}
            notifications={0}
          />
        }
      >
        <div className="mx-auto min-h-full max-w-[1500px]">{body}</div>
      </AppShell>
      <NoticeHost dark={dark} position={position} titleBar={insideTauri()} />
      <ItemSheet
        open={sheet.open}
        onOpenChange={(open) => setSheet((s) => ({ ...s, open }))}
        item={sheet.item}
        defaults={sheet.defaults}
      />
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
