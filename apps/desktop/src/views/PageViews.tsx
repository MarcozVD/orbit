import { useEffect, useState, type ReactNode } from "react";
import { Button, useToast } from "@orbit/ui";
import { ExternalLink } from "lucide-react";
import { createClient } from "../api/client.ts";
import { resolveApiConfig } from "../api/config.ts";
import { LANDING_URL } from "../config.ts";
import { resetAllViews } from "../board/view-layout.ts";
import { useOrbit } from "../data/OrbitProvider.tsx";
import { t } from "../i18n.ts";
import { QuietHoursSettings } from "../notify/QuietHoursSettings.tsx";

const NAME_KEY = "orbit.name";

/** The page takes the width: cards in two columns on wide windows, one column on narrow ones. The view title lives in the bar above. */
function Page({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div className="orbit-scroll h-full px-6 pb-6 pt-1" aria-label={title}>
      <div className="grid items-start gap-x-8 gap-y-6 lg:grid-cols-2 2xl:grid-cols-3">{children}</div>
    </div>
  );
}

function Card({ title, children, wide = false }: { title: string; children: ReactNode; wide?: boolean }) {
  return (
    <section data-reveal className={`border-t border-border pt-4 ${wide ? "lg:col-span-2 2xl:col-span-3" : ""}`}>
      <h2 className="label-mono mb-3">{title}</h2>
      {children}
    </section>
  );
}

type AssistantState = "loading" | "on" | "off" | "unknown";

/** Settings: only what exists. Theme, the assistant's state (never the key) and the saved boards. */
export function SettingsView({ dark, onSetDark }: { dark: boolean; onSetDark: (dark: boolean) => void }) {
  const { profile } = useOrbit();
  const toast = useToast();
  const [assistant, setAssistant] = useState<{ state: AssistantState; model: string | null }>({ state: "loading", model: null });

  useEffect(() => {
    let alive = true;
    resolveApiConfig()
      .then((cfg) => createClient(cfg).assistantStatus())
      .then((s) => alive && setAssistant({ state: s.connected ? "on" : "off", model: s.model }))
      .catch(() => alive && setAssistant({ state: "unknown", model: null }));
    return () => {
      alive = false;
    };
  }, []);

  const choice = (label: string, active: boolean, onClick: () => void) => (
    <Button variant={active ? "default" : "outline"} size="sm" aria-pressed={active} onClick={onClick}>
      {label}
    </Button>
  );

  return (
    <Page title={t("section.settings")}>
      <Card title={t("settings.theme")}>
        <div className="flex gap-2">
          {choice(t("settings.theme.light"), !dark, () => onSetDark(false))}
          {choice(t("settings.theme.dark"), dark, () => onSetDark(true))}
        </div>
      </Card>
      <QuietHoursSettings />
      <Card title={t("settings.assistant")}>
        <p className="text-sm" role="status">
          {assistant.state === "loading" ? t("state.loading") : assistant.state === "on" ? `${t("settings.assistant.on")}${assistant.model ? ` · ${assistant.model}` : ""}` : assistant.state === "off" ? t("settings.assistant.off") : t("settings.assistant.unknown")}
        </p>
      </Card>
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
    </Page>
  );
}

/** About me: a local name, the trade (with the way back to the onboarding) and what Orbit uses from the profile. */
export function AboutView({ onChangeTrade }: { onChangeTrade: () => void }) {
  const { profile, spaces } = useOrbit();
  const [name, setName] = useState(() => window.localStorage.getItem(NAME_KEY) ?? "");
  return (
    <Page title={t("section.about")}>
      <Card title={t("about.name")}>
        <input
          value={name}
          onChange={(e) => {
            setName(e.target.value);
            window.localStorage.setItem(NAME_KEY, e.target.value);
          }}
          aria-label={t("about.name")}
          className="h-10 w-full rounded-field border border-border bg-surface px-3 text-sm"
        />
        <p className="mt-1.5 text-xs text-muted-foreground">{t("about.name.hint")}</p>
      </Card>
      <Card title={t("about.trade")}>
        <div className="flex items-center justify-between gap-3">
          <span className="text-sm font-medium">{profile?.name ?? "—"}</span>
          <Button variant="outline" size="sm" onClick={onChangeTrade}>
            {t("about.trade.change")}
          </Button>
        </div>
      </Card>
      {profile ? (
        <Card title={t("about.uses")}>
          <dl className="flex flex-col gap-3 text-sm">
            <div>
              <dt className="text-xs text-muted-foreground">{t("about.spaces")}</dt>
              <dd>{spaces.map((s) => s.name).join(" · ") || "—"}</dd>
            </div>
            <div>
              <dt className="text-xs text-muted-foreground">{t("about.vocabulary")}</dt>
              <dd>
                {profile.vocabulary.project} · {profile.vocabulary.item} · {profile.vocabulary.event}
              </dd>
            </div>
            <div>
              <dt className="text-xs text-muted-foreground">{t("about.rules")}</dt>
              <dd>{profile.rule_ids.join(" · ") || "—"}</dd>
            </div>
          </dl>
        </Card>
      ) : null}
    </Page>
  );
}

// Plans from D49. HUECO: no billing in the API, so the current plan is always Gratis.
const PLANS = [
  { id: "free", current: true },
  { id: "pro", current: false },
  { id: "teams", current: false },
] as const;

/** Account: the current plan and a way to the landing, where plans and prices live. Informative only. */
export function AccountView() {
  const open = () => window.open(LANDING_URL, "_blank", "noopener,noreferrer");
  return (
    <Page title={t("section.account")}>
      <Card title={t("account.plans")} wide>
        <ul className="grid gap-3 sm:grid-cols-3">
          {PLANS.map((p) => (
            <li key={p.id} className={`rounded-card border p-3 ${p.current ? "border-brand" : "border-border"}`}>
              <div className="flex items-center justify-between gap-2">
                <span className="text-sm font-semibold">{t(`account.plan.${p.id}`)}</span>
                {p.current ? <span className="text-xs text-muted-foreground">{t("account.plan.current")}</span> : null}
              </div>
              <p className="mt-2 text-sm">{t(`account.plan.${p.id}.price`)}</p>
              {p.id === "teams" ? <p className="text-xs text-muted-foreground">{t("account.plan.teams.note")}</p> : null}
            </li>
          ))}
        </ul>
        <p className="mt-3 text-sm text-muted-foreground">{t("account.plans.body")}</p>
        <div className="mt-3 flex items-center gap-3">
          <Button variant="accent" size="sm" disabled={!LANDING_URL} onClick={open}>
            {t("account.change")} <ExternalLink />
          </Button>
          {!LANDING_URL ? <span className="text-xs text-muted-foreground">{t("account.change.off")}</span> : null}
        </div>
      </Card>
    </Page>
  );
}
