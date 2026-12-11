import { useState, type ReactNode } from "react";
import { Button, ContactCard, Input, Label, PricingSection, useToast, type PricingPlan } from "@orbit/ui";
import { BookOpen, Briefcase, CalendarDays, ExternalLink, HardDrive, Infinity as InfinityIcon, KeyRound, Layers, Minus, Plus, Scale, ScrollText, ShieldCheck, Sparkles, Users } from "lucide-react";
import { LANDING_URL } from "../config.ts";
import { resetAllViews } from "../board/view-layout.ts";
import { useOrbit } from "../data/OrbitProvider.tsx";
import { t } from "../i18n.ts";
import { QuietHoursSettings } from "../notify/QuietHoursSettings.tsx";
import { AssistantSettings } from "../assistant/AssistantSettings.tsx";

const NAME_KEY = "orbit.name";

/** The page takes the width: cards in two columns on wide windows, one column on narrow ones. The view title lives in the bar above. */
function Page({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div className="orbit-scroll h-full px-6 pb-6 pt-5" aria-label={title}>
      <div className="mx-auto grid max-w-6xl items-start gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.15fr)]">{children}</div>
    </div>
  );
}

function Card({ title, children, wide = false }: { title: string; children: ReactNode; wide?: boolean }) {
  return (
    <section data-reveal className={`panel p-4 ${wide ? "lg:col-span-2" : ""}`}>
      <h2 className="label-mono mb-3">{title}</h2>
      {children}
    </section>
  );
}

/** Settings: only what exists. Theme, the connected assistant (never the key) and the saved boards. */
export function SettingsView({ dark, onSetDark }: { dark: boolean; onSetDark: (dark: boolean) => void }) {
  const { profile } = useOrbit();
  const toast = useToast();

  const choice = (label: string, active: boolean, onClick: () => void) => (
    <Button variant={active ? "default" : "outline"} size="sm" aria-pressed={active} onClick={onClick}>
      {label}
    </Button>
  );

  return (
    <Page title={t("section.settings")}>
      {/* Two columns that fill the first screen: small settings on the left, the assistant on the right. */}
      <div className="flex min-w-0 flex-col gap-4">
      <Card title={t("settings.theme")}>
        <div className="flex gap-2">
          {choice(t("settings.theme.light"), !dark, () => onSetDark(false))}
          {choice(t("settings.theme.dark"), dark, () => onSetDark(true))}
        </div>
      </Card>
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
      <div className="min-w-0">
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
      <div className="mx-auto max-w-6xl" data-reveal>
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
      <div className="mx-auto max-w-6xl">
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
