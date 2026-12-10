import { useState, type FormEvent } from "react";
import type { Profile } from "@orbit/shared";
import { Button, Input } from "@orbit/ui";
import { ArrowRight } from "lucide-react";
import { matchProfile } from "../lib/trade.ts";
import { pluralize } from "../lib/vocabulary.ts";
import { t } from "../i18n.ts";

/** First run (or "choose a trade again"): the trades that really exist, and a free-text shortcut. */
export function Onboarding({ profiles, onChoose }: { profiles: Profile[]; onChoose: (id: string) => void }) {
  const available = profiles.filter((p) => p.available);
  const [text, setText] = useState("");
  const [problem, setProblem] = useState(false);

  function submit(e: FormEvent) {
    e.preventDefault();
    const match = matchProfile(text, available);
    if (match) onChoose(match.id);
    else setProblem(true);
  }

  return (
    <div className="flex min-h-0 flex-1 items-center justify-center overflow-auto p-6">
      <div className="w-full max-w-[640px]">
        <h1 className="text-2xl font-semibold tracking-tight">{t("onboarding.title")}</h1>
        <p className="mt-1 text-sm text-muted-foreground">{t("onboarding.body")}</p>

        {available.length === 0 ? (
          <p className="mt-6 text-sm text-muted-foreground">{t("onboarding.none")}</p>
        ) : (
          <ul className="mt-6 grid gap-2 sm:grid-cols-2">
            {available.map((p) => (
              <li key={p.id}>
                <button
                  type="button"
                  onClick={() => onChoose(p.id)}
                  className="flex h-full w-full cursor-pointer flex-col items-start gap-1 rounded-card border border-border bg-surface p-4 text-left hover:border-accent hover:bg-accent-soft"
                >
                  <span className="text-[15px] font-semibold">{p.name}</span>
                  <span className="text-xs text-muted-foreground">
                    {t("onboarding.uses")}: {pluralize(p.vocabulary.project)} · {pluralize(p.vocabulary.item)} · {pluralize(p.vocabulary.event)}
                  </span>
                </button>
              </li>
            ))}
          </ul>
        )}

        {available.length > 0 ? (
          <form onSubmit={submit} className="mt-6 flex flex-col gap-2">
            <label className="label-mono" htmlFor="trade-text">
              {t("onboarding.type")}
            </label>
            <div className="flex gap-2">
              <Input
                id="trade-text"
                value={text}
                onChange={(e) => {
                  setText(e.target.value);
                  setProblem(false);
                }}
                placeholder={t("onboarding.placeholder")}
              />
              <Button variant="accent" type="submit" icon={<ArrowRight />} disabled={!text.trim()}>
                {t("onboarding.go")}
              </Button>
            </div>
            {problem ? (
              <p role="alert" className="text-sm text-danger">
                {t("onboarding.nomatch")}
              </p>
            ) : null}
          </form>
        ) : null}
      </div>
    </div>
  );
}
