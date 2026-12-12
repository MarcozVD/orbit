import { useState, type FormEvent } from "react";
import type { Profile } from "@orbit/shared";
import { GetStartedButton, Input, Label } from "@orbit/ui";
import { Lock } from "lucide-react";
import { matchProfile } from "../lib/trade.ts";
import { pluralize } from "../lib/vocabulary.ts";
import { t } from "../i18n.ts";
import { PLAN_LABEL, PROFILE_LIMIT, profileAccess, type Identity, type PlanId } from "../shell/plan.ts";

/** First step of the first run (T60): who you are and how Orbit should call you. Editable later in Configuración. */
export function IdentityStep({ initial, onSave }: { initial: Identity; onSave: (identity: Identity) => void }) {
  const [name, setName] = useState(initial.name);
  const [callMe, setCallMe] = useState(initial.callMe);
  const [problem, setProblem] = useState(false);
  const first = name.trim().split(/\s+/)[0] ?? "";
  const last = name.trim().split(/\s+/).slice(-1)[0] ?? "";
  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return setProblem(true);
    onSave({ name, callMe });
  };
  return (
    <div className="flex min-h-0 flex-1 items-center justify-center overflow-auto p-6">
      <form onSubmit={submit} className="w-full max-w-[480px] space-y-5" data-testid="identity-step">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">{t("identity.title")}</h1>
          <p className="mt-1 text-sm leading-relaxed text-muted-foreground">{t("identity.body")}</p>
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="first-name">{t("identity.name")}</Label>
          <Input
            id="first-name"
            value={name}
            onChange={(e) => {
              setName(e.target.value);
              setProblem(false);
            }}
            placeholder={t("identity.name.placeholder")}
            autoFocus
            maxLength={60}
            autoComplete="name"
          />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="call-me">{t("identity.callme")}</Label>
          <Input
            id="call-me"
            value={callMe}
            onChange={(e) => setCallMe(e.target.value)}
            placeholder={
              name.trim()
                ? `Por ejemplo: ${first}, o Dra. ${last}`
                : t("identity.callme.placeholder")
            }
            maxLength={40}
          />
          <p className="text-xs text-muted-foreground">{t("identity.callme.hint")}</p>
        </div>
        {problem ? (
          <p role="alert" className="text-sm text-danger">
            {t("identity.incomplete")}
          </p>
        ) : null}
        <GetStartedButton variant="accent" type="submit" disabled={!name.trim()} data-testid="identity-continue">
          {t("identity.continue")}
        </GetStartedButton>
      </form>
    </div>
  );
}

/** First run (or "choose a trade again"): the trades that really exist, the plan's allowance, and a free-text shortcut. */
export function Onboarding({
  profiles,
  onChoose,
  plan = "free",
  chosen = [],
  active = null,
  greeting,
  words = true,
}: {
  profiles: Profile[];
  onChoose: (id: string) => void;
  plan?: PlanId;
  chosen?: string[];
  active?: string | null;
  greeting?: string;
  /** The written alternative («O cuéntalo con tus palabras»); hidden on the first run (T74): pick a card. */
  words?: boolean;
}) {
  const available = profiles.filter((p) => p.available);
  const [text, setText] = useState("");
  const [problem, setProblem] = useState<string | null>(null);
  const limited = Number.isFinite(PROFILE_LIMIT[plan]);
  const used = available.filter((p) => chosen.includes(p.id) || p.id === active).length;

  function submit(e: FormEvent) {
    e.preventDefault();
    const match = matchProfile(text, available);
    if (!match) return setProblem(t("onboarding.nomatch"));
    const access = profileAccess(plan, chosen, match.id, active);
    if (!access.allowed) return setProblem(access.reason ?? null);
    onChoose(match.id);
  }

  return (
    <div className="flex min-h-0 flex-1 items-center justify-center overflow-auto p-6">
      <div className="w-full max-w-[640px]">
        {greeting ? <p className="mb-1 text-sm text-muted-foreground">{greeting}</p> : null}
        <h1 className="text-2xl font-semibold tracking-tight">{t("onboarding.title")}</h1>
        <p className="mt-1 text-sm text-muted-foreground">{t("onboarding.body")}</p>
        {limited ? (
          <p
            className="mt-3 inline-flex items-center gap-2 rounded-control border border-border bg-surface-2 px-2.5 py-1 text-xs text-muted-foreground"
            data-testid="profile-allowance"
          >
            {t("onboarding.allowance")} · {PLAN_LABEL[plan]}: {Math.min(used, PROFILE_LIMIT[plan])} / {PROFILE_LIMIT[plan]}
          </p>
        ) : null}

        {available.length === 0 ? (
          <p className="mt-6 text-sm text-muted-foreground">{t("onboarding.none")}</p>
        ) : (
          <ul className="mt-6 grid gap-2 sm:grid-cols-2">
            {available.map((p) => {
              const access = profileAccess(plan, chosen, p.id, active);
              const mine = chosen.includes(p.id) || p.id === active;
              return (
                <li key={p.id}>
                  <button
                    type="button"
                    onClick={() => access.allowed && onChoose(p.id)}
                    aria-disabled={!access.allowed}
                    title={access.reason}
                    data-testid={`onboarding-${p.id}`}
                    className={
                      access.allowed
                        ? "flex h-full w-full cursor-pointer flex-col items-start gap-1 rounded-card border border-border bg-surface-2 p-4 text-left relief transition-[border-color,box-shadow,background-color] hover:border-foreground/30 hover:bg-surface-2"
                        : "flex h-full w-full cursor-not-allowed flex-col items-start gap-1 rounded-card border border-dashed border-border p-4 text-left text-muted-foreground"
                    }
                  >
                    <span className="flex w-full items-center gap-2 text-[15px] font-semibold">
                      {p.name}
                      {mine ? (
                        <span className="ml-auto text-[11px] font-normal text-muted-foreground">{t("onboarding.chosen")}</span>
                      ) : null}
                      {!access.allowed ? <Lock className="ml-auto size-3.5" aria-hidden="true" /> : null}
                    </span>
                    <span className="text-xs text-muted-foreground">
                      {t("onboarding.uses")}: {pluralize(p.vocabulary.project)} · {pluralize(p.vocabulary.item)} ·{" "}
                      {pluralize(p.vocabulary.event)}
                    </span>
                    {!access.allowed ? <span className="mt-1 text-xs">{access.reason}</span> : null}
                  </button>
                </li>
              );
            })}
          </ul>
        )}

        {words ? (
        <form onSubmit={submit} className="mt-6 space-y-2">
          <p className="text-xs font-medium text-muted-foreground">{t("onboarding.type")}</p>
          <div className="flex flex-col gap-2 sm:flex-row">
            <div className="flex-1">
              <Input
                value={text}
                onChange={(e) => {
                  setText(e.target.value);
                  setProblem(null);
                }}
                placeholder={t("onboarding.placeholder")}
              />
            </div>
            <GetStartedButton type="submit" disabled={!text.trim()}>
              {t("onboarding.go")}
            </GetStartedButton>
          </div>
          {problem ? (
            <p role="alert" className="text-sm text-danger">
              {problem}
            </p>
          ) : null}
        </form>
        ) : null}
      </div>
    </div>
  );
}
