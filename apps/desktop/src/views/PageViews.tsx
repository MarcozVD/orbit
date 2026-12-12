import { useState, type ReactNode } from "react";
import type { ThemeMode } from "../App.tsx";
import { insideTauri } from "../api/config.ts";
import { readDesktopPreferences, saveDesktopPreferences, type DesktopFont, type DesktopPreferences } from "../lib/desktop-preferences.ts";
import { ACCENTS, accentHex, FONTS, ZOOMS, applyAppearance, applyZoom, readZoom, saveZoom } from "../shell/appearance.ts";
import { Button, ContactCard, Input, Label, PricingSection, cn, useToast, type PricingPlan } from "@orbit/ui";
import { BookOpen, Briefcase, CalendarDays, ExternalLink, HardDrive, Infinity as InfinityIcon, KeyRound, Layers, Minus, Plus, Scale, ScrollText, ShieldCheck, Sparkles, Users } from "lucide-react";
import { LANDING_URL } from "../config.ts";
import { resetAllViews } from "../board/view-layout.ts";
import { useOrbit } from "../data/OrbitProvider.tsx";
import { t } from "../i18n.ts";
import { QuietHoursSettings } from "../notify/QuietHoursSettings.tsx";
import { AssistantSettings } from "../assistant/AssistantSettings.tsx";
import { ProfileHeader, RecentActivity } from "./ProfileHeader.tsx";

const NAME_KEY = "orbit.name";

/** The page takes the width (T50 Q30: it looked empty at 90 %): up to three columns on wide windows. The view title lives in the bar above. */
function Page({ title, children, className = "" }: { title: string; children: ReactNode; className?: string }) {
  return (
    <div className="orbit-scroll h-full px-6 pb-6 pt-5" aria-label={title}>
      <div className={`mx-auto grid max-w-[1500px] items-start gap-4 ${className}`}>{children}</div>
    </div>
  );
}

function Card({ title, children, wide = false, hint }: { title: string; children: ReactNode; wide?: boolean; hint?: string }) {
  return (
    <section data-reveal className={`panel p-4 ${wide ? "lg:col-span-2" : ""}`}>
      <h2 className="label-mono">{title}</h2>
      {hint ? <p className="mt-1 text-xs text-muted-foreground">{hint}</p> : null}
      <div className="mt-3">{children}</div>
    </section>
  );
}

function Segmented<T extends string | number>({ label, value, options, onChange, disabled = false }: { label: string; value: T; options: { value: T; label: string; style?: React.CSSProperties }[]; onChange: (value: T) => void; disabled?: boolean }) {
  return (
    <div role="radiogroup" aria-label={label} aria-disabled={disabled || undefined} className={cn("flex flex-wrap gap-1.5", disabled && "pointer-events-none opacity-50")}>
      {options.map((o) => (
        <button
          key={String(o.value)}
          type="button"
          role="radio"
          aria-checked={value === o.value}
          onClick={() => onChange(o.value)}
          style={o.style}
          className={cn(
            "cursor-pointer rounded-control border px-3 py-1.5 text-[13px] transition-colors",
            value === o.value ? "border-foreground/40 bg-surface-2 text-foreground relief" : "border-border text-muted-foreground hover:bg-muted hover:text-foreground",
          )}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}

/**
 * Apariencia (T50 Q30): theme, accent, typeface and zoom. Accent and typeface persist through T49's
 * desktop preferences; presets only, so contrast stays AA.
 */
function AppearanceSettings({ themeMode, onSetTheme }: { themeMode: ThemeMode; onSetTheme: (mode: ThemeMode) => void }) {
  const toast = useToast();
  const [prefs, setPrefs] = useState<DesktopPreferences>(() => readDesktopPreferences(window.localStorage));
  const [zoom, setZoom] = useState(() => readZoom());
  const native = insideTauri();
  const update = (next: DesktopPreferences, nextZoom = zoom) => {
    try {
      const saved = saveDesktopPreferences(window.localStorage, next);
      const z = saveZoom(nextZoom);
      setPrefs(saved);
      setZoom(z);
      applyAppearance(saved);
      if (z !== zoom) void applyZoom(z);
    } catch (error) {
      toast(error instanceof Error ? error.message : t("toast.failed"), "error");
    }
  };
  return (
    <Card title={t("settings.appearance")}>
      <div className="space-y-5">
        <div className="space-y-2">
          <p className="text-[13px] font-medium">{t("settings.theme")}</p>
          <Segmented
            label={t("settings.theme")}
            value={themeMode}
            onChange={onSetTheme}
            options={[
              { value: "light", label: t("settings.theme.light") },
              { value: "dark", label: t("settings.theme.dark") },
              { value: "system", label: t("settings.theme.system") },
            ]}
          />
        </div>
        <div className="space-y-2">
          <p className="text-[13px] font-medium">{t("settings.accent")}</p>
          <div role="radiogroup" aria-label={t("settings.accent")} className="flex flex-wrap gap-2">
            {ACCENTS.map((a) => {
              const hex = accentHex(a);
              const active = (prefs.accent ?? null) === hex;
              return (
                <button
                  key={a.id}
                  type="button"
                  role="radio"
                  aria-checked={active}
                  aria-label={a.label}
                  title={a.label}
                  onClick={() => update({ ...prefs, accent: hex })}
                  className={cn(
                    "flex cursor-pointer items-center gap-2 rounded-control border px-2.5 py-1.5 text-[13px] transition-colors",
                    active ? "border-foreground/40 bg-surface-2 text-foreground relief" : "border-border text-muted-foreground hover:bg-muted",
                  )}
                >
                  <span className="size-3.5 rounded-full border border-border" style={{ background: a.token ? `var(${a.token})` : "var(--foreground)" }} aria-hidden />
                  {a.label}
                </button>
              );
            })}
          </div>
          <p className="text-xs text-muted-foreground">{t("settings.accent.hint")}</p>
        </div>
        <div className="space-y-2">
          <p className="text-[13px] font-medium">{t("settings.font")}</p>
          <Segmented label={t("settings.font")} value={prefs.font} onChange={(font: DesktopFont) => update({ ...prefs, font })} options={FONTS.map((f) => ({ value: f.id, label: f.label, style: { fontFamily: f.id === "geist" ? undefined : f.sample } }))} />
        </div>
        <div className="space-y-2">
          <p className="text-[13px] font-medium">{t("settings.zoom")}</p>
          <Segmented label={t("settings.zoom")} disabled={!native} value={zoom} onChange={(z: number) => update(prefs, z)} options={ZOOMS.map((z) => ({ value: z, label: `${Math.round(z * 100)} %` }))} />
          <p className="text-xs text-muted-foreground">{native ? t("settings.zoom.hint") : t("settings.zoom.browser")}</p>
        </div>
      </div>
    </Card>
  );
}

/** Settings: only what exists. Appearance, notices, integrations, boards and the connected assistant (never the key). */
export function SettingsView({ themeMode, onSetTheme }: { themeMode: ThemeMode; onSetTheme: (mode: ThemeMode) => void }) {
  const { profile } = useOrbit();
  const toast = useToast();

  return (
    <Page title={t("section.settings")} className="lg:grid-cols-2 2xl:grid-cols-3">
      <div className="flex min-w-0 flex-col gap-4">
        <AppearanceSettings themeMode={themeMode} onSetTheme={onSetTheme} />
      </div>
      <div className="flex min-w-0 flex-col gap-4">
        <QuietHoursSettings />
        <Card title={t("settings.integrations")}>
          {/* HUECO: Google Calendar aún no existe; se muestra como próximamente, sin conectar ni fingir (D48). */}
          <div className="flex items-center justify-between gap-3 text-sm">
            <span className="font-medium">{t("settings.integrations.gcal")}</span>
            <span className="rounded-field border border-border px-2 py-0.5 text-xs text-muted-foreground">{t("settings.integrations.soon")}</span>
          </div>
        </Card>
        {profile ? (
          <Card title={t("settings.boards")}>
            <Button
              variant="outline"
              size="sm"
              onClick={() => {
                resetAllViews(window.localStorage, profile.id);
                toast(t("settings.boards.done"));
              }}
            >
              {t("settings.boards.reset")}
            </Button>
          </Card>
        ) : null}
      </div>
      <div className="min-w-0 lg:col-span-2 2xl:col-span-1">
        <AssistantSettings />
      </div>
    </Page>
  );
}

/** About me (T42 Q13): the Contact Card of 21st.dev with what Orbit knows of you; the side holds what you can change. */
export function AboutView({ onChangeTrade }: { onChangeTrade: () => void }) {
  const { profile, spaces } = useOrbit();
  const [name, setName] = useState(() => window.localStorage.getItem(NAME_KEY) ?? "");
  return (
    <div className="orbit-scroll h-full px-6 py-6" aria-label={t("section.about")}>
      <div className="mx-auto flex max-w-[1500px] flex-col gap-4" data-reveal>
        <ProfileHeader name={name} />
        <ContactCard
          title={name.trim() ? name : t("about.title")}
          description={t("about.body")}
          contactInfo={[
            { icon: Briefcase, label: t("about.trade"), value: profile?.name ?? "—" },
            { icon: Layers, label: t("about.spaces"), value: spaces.map((s) => s.name).join(" · ") || "—" },
            { icon: BookOpen, label: t("about.vocabulary"), value: profile ? `${profile.vocabulary.project} · ${profile.vocabulary.item} · ${profile.vocabulary.event}` : "—" },
            { icon: Scale, label: t("about.rules"), value: profile?.rule_ids.join(" · ") || "—" },
          ]}
        >
          <div className="w-full space-y-4">
            <div className="flex flex-col gap-2">
              <Label htmlFor="about-name">{t("about.name")}</Label>
              <Input
                id="about-name"
                value={name}
                onChange={(e) => {
                  setName(e.target.value);
                  window.localStorage.setItem(NAME_KEY, e.target.value);
                }}
                placeholder={t("about.name.placeholder")}
              />
              <p className="text-xs text-muted-foreground">{t("about.name.hint")}</p>
            </div>
            <div className="flex flex-col gap-2 border-t border-border pt-4">
              <Label>{t("about.trade")}</Label>
              <p className="text-[13px] text-muted-foreground">{t("about.trade.body")}</p>
              <Button variant="outline" className="w-full" onClick={onChangeTrade}>
                {t("about.trade.change")}
              </Button>
            </div>
          </div>
        </ContactCard>
        <RecentActivity />
      </div>
    </div>
  );
}

// Plans from D49 / IDEA §23. HUECO: no billing in the API, so the current plan is always Gratis.
const TEAM_PRICE = 7;

/** Account → Planes (T42 Q10): the Pricing Section of 21st.dev with the plans as they are today. Informative only. */
export function AccountView() {
  const [people, setPeople] = useState(10);
  const open = () => window.open(LANDING_URL, "_blank", "noopener,noreferrer");
  const change = (
    <Button variant="outline" className="w-full" disabled={!LANDING_URL} onClick={open}>
      {t("account.change")} <ExternalLink />
    </Button>
  );
  const plans: PricingPlan[] = [
    {
      id: "free",
      name: t("account.plan.free"),
      description: t("account.plan.free.body"),
      price: 0,
      unit: "USD",
      note: t("account.plan.current"),
      features: [
        { text: t("account.f.local"), icon: HardDrive },
        { text: t("account.f.twoProfiles"), icon: Users },
        { text: t("account.f.ownModel"), icon: KeyRound },
      ],
      includesTitle: t("account.inc.free"),
      includes: [t("account.i.views"), t("account.i.rules"), t("account.i.agents")],
      action: (
        <Button variant="secondary" className="w-full" disabled>
          {t("account.plan.yours")}
        </Button>
      ),
    },
    {
      id: "pro",
      name: t("account.plan.pro"),
      description: t("account.plan.pro.body"),
      price: 10,
      unit: t("account.perMonth"),
      highlight: true,
      features: [
        { text: t("account.f.orbitModel"), icon: Sparkles },
        { text: t("account.f.unlimited"), icon: InfinityIcon },
        { text: t("account.f.calendars"), icon: CalendarDays },
      ],
      includesTitle: t("account.inc.pro"),
      includes: [t("account.i.sync"), t("account.i.notices"), t("account.i.packages")],
      action: change,
    },
    {
      id: "teams",
      name: t("account.plan.teams"),
      description: t("account.plan.teams.body"),
      price: TEAM_PRICE * people,
      unit: t("account.perMonth"),
      note: `${TEAM_PRICE} USD ${t("account.perPerson")} · ${t("account.plan.teams.note")}`,
      extra: (
        <label className="flex items-center justify-between gap-3 rounded-control border border-border bg-surface px-3 py-2 text-[13px] relief-inset">
          <span className="text-muted-foreground">{t("account.people")}</span>
          <span className="flex items-center gap-1">
            <Button variant="ghost" size="icon-xs" aria-label={t("account.people.less")} disabled={people <= 2} onClick={() => setPeople((n) => Math.max(2, n - 1))}>
              <Minus />
            </Button>
            <span className="w-6 text-center tabular-nums" aria-live="polite">{people}</span>
            <Button variant="ghost" size="icon-xs" aria-label={t("account.people.more")} disabled={people >= 100} onClick={() => setPeople((n) => Math.min(100, n + 1))}>
              <Plus />
            </Button>
          </span>
        </label>
      ),
      features: [
        { text: t("account.f.shared"), icon: Users },
        { text: t("account.f.roles"), icon: ShieldCheck },
        { text: t("account.f.audit"), icon: ScrollText },
      ],
      includesTitle: t("account.inc.teams"),
      includes: [t("account.i.proAll"), t("account.i.discount")],
      action: change,
    },
  ];
  return (
    <div className="orbit-scroll h-full px-6 py-6" aria-label={t("section.account")}>
      <div className="mx-auto max-w-[1500px]">
        <div className="mb-5">
          <ProfileHeader name={window.localStorage.getItem(NAME_KEY) ?? ""} aside={<span className="rounded-field border border-border bg-surface-2 px-2.5 py-1 text-xs font-medium">{t("account.plan.free")} · {t("account.plan.current")}</span>} />
        </div>
        <div className="mb-5 flex flex-wrap items-end justify-between gap-3" data-reveal>
          <div>
            <h1 className="text-[24px] font-semibold leading-tight tracking-[-0.015em]">{t("account.plans.title")}</h1>
            <p className="mt-1.5 max-w-2xl text-[13px] leading-relaxed text-muted-foreground">{t("account.plans.body")}</p>
          </div>
          {!LANDING_URL ? <span className="text-xs text-muted-foreground">{t("account.change.off")}</span> : null}
        </div>
        <PricingSection plans={plans} />
      </div>
    </div>
  );
}
