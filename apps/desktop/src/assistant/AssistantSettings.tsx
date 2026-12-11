/**
 * "Conectar tu propio asistente" — the Asistente block of Configuración (T43).
 *
 * The person picks a provider (Groq by default, any OpenAI-compatible endpoint, or Anthropic),
 * writes the model and the pace limits, and pastes the key **once**: the key goes straight to the
 * local core and then to the OS keychain, never to localStorage, logs or a screenshot; after
 * saving, only the last four characters are shown. Kept in its own file so work on `PageViews.tsx`
 * does not collide (same reason as `QuietHoursSettings`).
 *
 * Everything is plain Spanish: "Clave", "Modelo", "Probar conexión". The model's capabilities are
 * explained instead of assumed: whether it accepts tools and whether it can transcribe audio.
 */

import { useEffect, useState } from "react";
import { Button, useToast } from "@orbit/ui";
import { createClient, ASSISTANT_CONFIG_EVENT, type AssistantConfig, type AssistantConfigInput } from "../api/client.ts";
import { resolveApiConfig } from "../api/config.ts";
import { t } from "../i18n.ts";

/** Suggested endpoint and model of each family. They are only the starting point: saving
 * validates against the core (`crates/llm/src/config.rs`), which is the source of truth.
 *
 * HUECO: these defaults are copied here because the settings screen has no endpoint that
 * returns them; if the core changes its defaults, this table drifts. A generated type or a
 * `GET /api/assistant/providers` would remove the duplication. */
const SUGGESTIONS: Record<string, { baseUrl: string; model: string; transcribes: boolean }> = {
  groq: { baseUrl: "https://api.groq.com/openai/v1", model: "openai/gpt-oss-120b", transcribes: true },
  openai: { baseUrl: "https://api.openai.com/v1", model: "gpt-4.1-mini", transcribes: true },
  anthropic: { baseUrl: "https://api.anthropic.com/v1", model: "claude-sonnet-4-5", transcribes: false },
};

const PROVIDERS = ["groq", "openai", "anthropic"] as const;

interface Draft {
  kind: string;
  baseUrl: string;
  model: string;
  fallbackModel: string;
  requestsPerMinute: string;
  tokensPerMinute: string;
}

function draftOf(config: AssistantConfig): Draft {
  return {
    kind: config.kind,
    baseUrl: config.base_url,
    model: config.model,
    fallbackModel: config.fallback_model ?? "",
    requestsPerMinute: String(config.requests_per_minute),
    tokensPerMinute: String(config.tokens_per_minute),
  };
}

/** Digits only; an empty field keeps the previous value instead of saving NaN. */
function numberOr(value: string, fallback: number): number {
  const parsed = Number(value);
  return Number.isFinite(parsed) && parsed > 0 ? Math.trunc(parsed) : fallback;
}

export function AssistantSettings() {
  const toast = useToast();
  const [saved, setSaved] = useState<AssistantConfig | null>(null);
  const [draft, setDraft] = useState<Draft | null>(null);
  const [key, setKey] = useState("");
  const [state, setState] = useState<"loading" | "ready" | "error">("loading");
  const [busy, setBusy] = useState<"save" | "test" | "key" | null>(null);
  const [testResult, setTestResult] = useState<{ ok: boolean; model: string; toolCalls: boolean } | null>(null);

  useEffect(() => {
    let alive = true;
    resolveApiConfig()
      .then((cfg) => createClient(cfg).getAssistantConfig())
      .then((config) => {
        if (!alive) return;
        setSaved(config);
        setDraft(draftOf(config));
        setState("ready");
      })
      .catch(() => alive && setState("error"));
    return () => {
      alive = false;
    };
  }, []);

  function pick(kind: string) {
    const suggestion = SUGGESTIONS[kind];
    setTestResult(null);
    setDraft((previous) =>
      previous
        ? {
            ...previous,
            kind,
            // A new provider starts from its own endpoint and model, never the previous one.
            baseUrl: suggestion?.baseUrl ?? previous.baseUrl,
            model: suggestion?.model ?? previous.model,
          }
        : previous,
    );
  }

  async function saveConfig(): Promise<AssistantConfig | null> {
    if (!draft || !saved) return null;
    const input: AssistantConfigInput = {
      kind: draft.kind,
      base_url: draft.baseUrl.trim(),
      model: draft.model.trim(),
      fallback_model: draft.fallbackModel.trim() === "" ? null : draft.fallbackModel.trim(),
      requests_per_minute: numberOr(draft.requestsPerMinute, saved.requests_per_minute),
      tokens_per_minute: numberOr(draft.tokensPerMinute, saved.tokens_per_minute),
    };
    try {
      const config = await createClient(await resolveApiConfig()).saveAssistantConfig(input);
      setSaved(config);
      setDraft(draftOf(config));
      // Moving the endpoint to another service forgets the key on purpose (L4.12); say so.
      if (saved.has_key && !config.has_key) toast(t("settings.assistant.key.dropped"));
      // The running assistant reloads its limits and capabilities (T43).
      window.dispatchEvent(new Event(ASSISTANT_CONFIG_EVENT));
      return config;
    } catch (error) {
      toast(error instanceof Error && error.message ? error.message : t("settings.assistant.saveFailed"));
      return null;
    }
  }

  async function onSave() {
    setBusy("save");
    try {
      if (await saveConfig()) toast(t("settings.assistant.saved"));
    } finally {
      setBusy(null);
    }
  }

  async function onTest() {
    setBusy("test");
    setTestResult(null);
    try {
      // Testing always saves first: what is proved is exactly what the assistant will use.
      if (!(await saveConfig())) return;
      const result = await createClient(await resolveApiConfig()).assistantTest();
      setTestResult({ ok: result.connected, model: result.model, toolCalls: result.toolCalls });
      const fresh = await createClient(await resolveApiConfig()).getAssistantConfig();
      setSaved(fresh);
      // The probe saved the tool-support flag; the assistant reads it from here (T43).
      window.dispatchEvent(new Event(ASSISTANT_CONFIG_EVENT));
    } catch (error) {
      setTestResult({ ok: false, model: "", toolCalls: false });
      toast(error instanceof Error && error.message ? error.message : t("settings.assistant.testFailed"));
    } finally {
      setBusy(null);
    }
  }

  async function onSaveKey() {
    if (key.trim() === "") {
      toast(t("settings.assistant.key.empty"));
      return;
    }
    setBusy("key");
    try {
      // The key belongs to the *selected* provider: save the form first, so a freshly picked
      // provider does not store the key under the previous one.
      if (!(await saveConfig())) return;
      const config = await createClient(await resolveApiConfig()).saveAssistantKey(key.trim());
      setSaved(config);
      setKey("");
      setTestResult(null);
      window.dispatchEvent(new Event(ASSISTANT_CONFIG_EVENT));
      toast(t("settings.assistant.key.saved"));
    } catch (error) {
      toast(error instanceof Error && error.message ? error.message : t("settings.assistant.saveFailed"));
    } finally {
      setBusy(null);
    }
  }

  async function onForgetKey() {
    setBusy("key");
    try {
      const config = await createClient(await resolveApiConfig()).deleteAssistantKey();
      setSaved(config);
      setTestResult(null);
      window.dispatchEvent(new Event(ASSISTANT_CONFIG_EVENT));
      toast(t("settings.assistant.key.removed"));
    } catch {
      toast(t("settings.assistant.saveFailed"));
    } finally {
      setBusy(null);
    }
  }

  if (state === "loading") {
    return (
      <section className="rounded-card border border-border bg-surface p-4" aria-label={t("settings.assistant")}>
        <h2 className="label-mono mb-3">{t("settings.assistant")}</h2>
        <p className="text-sm text-muted-foreground" role="status">
          {t("state.loading")}
        </p>
      </section>
    );
  }

  if (state === "error" || !draft || !saved) {
    return (
      <section className="rounded-card border border-border bg-surface p-4" aria-label={t("settings.assistant")}>
        <h2 className="label-mono mb-3">{t("settings.assistant")}</h2>
        <p className="text-sm text-danger" role="status">
          {t("settings.assistant.unknown")}
        </p>
      </section>
    );
  }

  const transcribes = SUGGESTIONS[draft.kind]?.transcribes ?? saved.transcribes;
  const inputClass = "h-10 w-full rounded-field border border-border bg-surface px-3 text-sm";
  const disabled = busy !== null;

  return (
    <section className="rounded-card border border-border bg-surface p-4" aria-label={t("settings.assistant")}>
      <div className="mb-3 flex items-center justify-between gap-3">
        <h2 className="label-mono">{t("settings.assistant")}</h2>
        <span className="flex items-center gap-1.5 text-xs" role="status">
          <span
            className={`size-1.5 rounded-full ${saved.has_key ? "bg-ok" : "bg-muted-foreground"}`}
            aria-hidden
          />
          {saved.has_key ? t("settings.assistant.on") : t("settings.assistant.off")}
        </span>
      </div>

      <p className="mb-4 text-xs leading-relaxed text-muted-foreground">{t("settings.assistant.intro")}</p>

      <div className="grid gap-3 sm:grid-cols-2">
        <label className="flex flex-col gap-1 text-sm sm:col-span-2">
          <span className="text-muted-foreground">{t("settings.assistant.provider")}</span>
          <div className="flex flex-wrap gap-2">
            {PROVIDERS.map((kind) => (
              <Button
                key={kind}
                variant={draft.kind === kind ? "default" : "outline"}
                size="sm"
                aria-pressed={draft.kind === kind}
                disabled={disabled}
                onClick={() => pick(kind)}
              >
                {t(`settings.assistant.provider.${kind}` as "settings.assistant.provider.groq")}
              </Button>
            ))}
          </div>
        </label>

        <label className="flex flex-col gap-1 text-sm sm:col-span-2">
          <span className="text-muted-foreground">{t("settings.assistant.url")}</span>
          <input
            type="url"
            inputMode="url"
            spellCheck={false}
            autoComplete="off"
            value={draft.baseUrl}
            disabled={disabled}
            onChange={(event) => setDraft({ ...draft, baseUrl: event.target.value })}
            className={inputClass}
          />
          <span className="text-xs text-muted-foreground">{t("settings.assistant.url.hint")}</span>
        </label>

        <label className="flex flex-col gap-1 text-sm">
          <span className="text-muted-foreground">{t("settings.assistant.model")}</span>
          <input
            spellCheck={false}
            autoComplete="off"
            value={draft.model}
            disabled={disabled}
            onChange={(event) => setDraft({ ...draft, model: event.target.value })}
            className={inputClass}
          />
        </label>

        <label className="flex flex-col gap-1 text-sm">
          <span className="text-muted-foreground">{t("settings.assistant.fallback")}</span>
          <input
            spellCheck={false}
            autoComplete="off"
            value={draft.fallbackModel}
            disabled={disabled}
            onChange={(event) => setDraft({ ...draft, fallbackModel: event.target.value })}
            className={inputClass}
          />
          <span className="text-xs text-muted-foreground">{t("settings.assistant.fallback.hint")}</span>
        </label>

        <div className="flex flex-col gap-1 text-sm sm:col-span-2">
          <span className="text-muted-foreground">{t("settings.assistant.limits")}</span>
          <div className="flex flex-wrap gap-3">
            <label className="flex flex-1 flex-col gap-1">
              <span className="text-xs text-muted-foreground">{t("settings.assistant.limits.requests")}</span>
              <input
                type="number"
                min={1}
                max={100000}
                value={draft.requestsPerMinute}
                disabled={disabled}
                onChange={(event) => setDraft({ ...draft, requestsPerMinute: event.target.value })}
                className={inputClass}
              />
            </label>
            <label className="flex flex-1 flex-col gap-1">
              <span className="text-xs text-muted-foreground">{t("settings.assistant.limits.tokens")}</span>
              <input
                type="number"
                min={256}
                max={10000000}
                value={draft.tokensPerMinute}
                disabled={disabled}
                onChange={(event) => setDraft({ ...draft, tokensPerMinute: event.target.value })}
                className={inputClass}
              />
            </label>
          </div>
          <span className="text-xs text-muted-foreground">{t("settings.assistant.limits.hint")}</span>
        </div>

        <div className="flex flex-col gap-1 text-sm sm:col-span-2">
          <span className="text-muted-foreground">{t("settings.assistant.key")}</span>
          <div className="flex flex-wrap items-center gap-2">
            <input
              type="password"
              autoComplete="off"
              spellCheck={false}
              placeholder={saved.key_hint ?? "••••"}
              value={key}
              disabled={disabled}
              onChange={(event) => setKey(event.target.value)}
              aria-label={t("settings.assistant.key")}
              className={`${inputClass} max-w-xs`}
            />
            <Button size="sm" variant="outline" disabled={disabled} onClick={() => void onSaveKey()}>
              {t("settings.assistant.key.save")}
            </Button>
            <Button
              size="sm"
              variant="ghost"
              disabled={disabled || !saved.has_key}
              onClick={() => void onForgetKey()}
            >
              {t("settings.assistant.key.delete")}
            </Button>
            <span className="text-xs text-muted-foreground" role="status">
              {saved.has_key && saved.key_hint
                ? `${t("settings.assistant.key.set")} ${saved.key_hint}`
                : t("settings.assistant.key.missing")}
            </span>
          </div>
          <span className="text-xs text-muted-foreground">{t("settings.assistant.key.hint")}</span>
        </div>
      </div>

      {!transcribes ? (
        <p className="mt-3 text-xs text-muted-foreground">{t("settings.assistant.notranscribe")}</p>
      ) : null}

      <div className="mt-4 flex flex-wrap items-center gap-2">
        <Button size="sm" disabled={disabled} onClick={() => void onSave()}>
          {t("settings.assistant.save")}
        </Button>
        <Button size="sm" variant="outline" disabled={disabled} onClick={() => void onTest()}>
          {busy === "test" ? t("settings.assistant.testing") : t("settings.assistant.test")}
        </Button>
        {testResult ? (
          <p className={`text-sm ${testResult.ok ? "text-ok" : "text-danger"}`} role="status">
            {testResult.ok
              ? `${t("settings.assistant.test.connected")}: ${testResult.model} · ${
                  testResult.toolCalls
                    ? t("settings.assistant.test.tools")
                    : t("settings.assistant.test.noTools")
                }`
              : t("settings.assistant.test.failed")}
          </p>
        ) : null}
      </div>
    </section>
  );
}
