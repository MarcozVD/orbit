/**
 * Inicio (T34, D56): the assistant in the centre.
 *
 * The greeting comes from the store (`home.ts`): what was worked on yesterday, what is due
 * tomorrow and 2–3 one-click actions. The person speaks or writes; while a run is active the
 * steps and the answer stay here, and as soon as the assistant navigates the view switches and
 * the floating orb keeps the short timeline (AssistantActivity).
 */

import { useEffect, useRef, useState, type ComponentType } from "react";
import { ArrowUp, CalendarClock, CircleDot, House, Mic, Sparkles, Square, Sunrise } from "lucide-react";
import { AssistantTalkPanel } from "@orbit/ui";
import { useAssistant } from "../components/AssistantHost.tsx";
import { useOrbit } from "../data/OrbitProvider.tsx";
import { clockOf, dueLabel, isoDay } from "../lib/dates.ts";
import { assistantText } from "../assistant/messages.ts";
import { buildHomeBrief } from "./home.ts";

const NAME_KEY = "orbit.name";

function StatCard({ label, value, icon: Icon }: { label: string; value: number; icon: ComponentType<{ className?: string }> }) {
  return (
    <div className="flex items-center justify-between gap-3 rounded-card border border-border bg-card px-4 py-3">
      <div>
        <p className="text-xs text-muted-foreground">{label}</p>
        <p className="mt-1 text-2xl font-semibold tracking-tight text-foreground">{value}</p>
      </div>
      <span className="flex size-9 items-center justify-center rounded-control border border-border bg-surface text-muted-foreground" aria-hidden>
        <Icon className="size-4" />
      </span>
    </div>
  );
}

export function HomeView() {
  const { items, projects, spaces, profile } = useOrbit();
  const assistant = useAssistant();
  const [value, setValue] = useState("");
  const textarea = useRef<HTMLTextAreaElement>(null);
  const [name] = useState(() => window.localStorage.getItem(NAME_KEY));

  const brief = buildHomeBrief({
    name,
    now: new Date(),
    items,
    projects,
    spaces,
    vocabulary: profile?.vocabulary,
  });

  useEffect(() => {
    textarea.current?.focus();
  }, []);

  // Dictation writes into the composer and never sends; conversation sends (T41).
  const nonce = assistant.voice.transcript?.nonce;
  useEffect(() => {
    const finished = assistant.voice.transcript;
    if (!finished) return;
    if (finished.mode === "dictate") {
      setValue(finished.text);
      textarea.current?.focus();
      return;
    }
    if (!assistant.onSubmit) return;
    assistant.onSubmit(finished.text);
    setValue("");
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [nonce]);

  const submit = (text: string) => {
    const clean = text.trim();
    if (!clean || !assistant.onSubmit) return;
    assistant.onSubmit(clean);
    setValue("");
  };

  const today = isoDay(new Date());
  const recording = assistant.voice.state === "recording";
  const busy = assistant.voice.state === "transcribing";
  const talking = assistant.voice.mode === "talk";
  const dictating = recording && assistant.voice.mode === "dictate";

  return (
    <div className="h-full overflow-auto">
      <div className="mx-auto flex max-w-6xl flex-col gap-6 px-6 py-6">
        <div>
          <p className="label-mono flex items-center gap-2 text-muted-foreground">
            <House className="size-3.5" aria-hidden /> Inicio
          </p>
          <h1 className="mt-2 text-[clamp(1.9rem,3.2vw,2.6rem)] font-semibold leading-tight tracking-[-0.02em] text-foreground">
            {brief.greeting}
          </h1>
          <p className="mt-2 max-w-3xl text-[15px] leading-relaxed text-muted-foreground">{brief.context}</p>
        </div>

        <div className="grid gap-3 sm:grid-cols-3">
          <StatCard label="Vence esta semana" value={brief.stats.dueSoon} icon={CalendarClock} />
          <StatCard label="En curso" value={brief.stats.active} icon={CircleDot} />
          <StatCard label="Para hoy" value={brief.stats.today} icon={Sunrise} />
        </div>

        <div className="grid gap-6 lg:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)] lg:items-start">
        <section className="rounded-card border border-border bg-card p-5" aria-labelledby="home-assistant">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <h2 id="home-assistant" className="text-[15px] font-semibold text-foreground">
              ¿Qué hacemos?
            </h2>
            <p className="text-xs text-muted-foreground">Habla o escribe; tú decides lo que se hace.</p>
          </div>

          <div className="mt-3 flex flex-wrap gap-2">
            {brief.suggestions.map((suggestion) => (
              <button
                key={suggestion.label}
                type="button"
                onClick={() => submit(suggestion.prompt)}
                disabled={!assistant.onSubmit || Boolean(assistant.unavailable) || assistant.thinking}
                className="cursor-pointer rounded-control border border-border bg-surface px-3 py-1.5 text-left text-[13px] text-foreground transition-colors hover:bg-muted disabled:cursor-not-allowed disabled:opacity-50"
              >
                {suggestion.label}
              </button>
            ))}
          </div>

          <form
            className="mt-4"
            onSubmit={(event) => {
              event.preventDefault();
              submit(value);
            }}
          >
            <div className="rounded-card border border-border bg-surface p-3">
              {talking ? (
                <AssistantTalkPanel
                  className="mb-3 border-b border-border pb-3"
                  orbState={assistant.orbState}
                  recording={recording}
                  status={recording ? "Escuchando…" : busy ? "Transcribiendo…" : "Pulsa el orbe para hablar"}
                  partial={assistant.voice.partial}
                  waiting={assistant.waiting}
                  onToggle={() => (recording ? assistant.voice.stop() : assistant.voice.start("talk"))}
                />
              ) : null}
              <textarea
                ref={textarea}
                value={talking ? "" : dictating && assistant.voice.partial ? assistant.voice.partial : value}
                onChange={(event) => setValue(event.target.value)}
                readOnly={talking}
                onKeyDown={(event) => {
                  if (event.key === "Enter" && !event.shiftKey) {
                    event.preventDefault();
                    submit(value);
                  }
                }}
                rows={2}
                aria-label="Pídele algo a Orbit"
                placeholder={assistantText.placeholder}
                className="w-full resize-none bg-transparent text-[15px] leading-relaxed text-foreground outline-none placeholder:text-muted-foreground"
              />
              <div className="mt-2 flex items-center justify-between gap-3">
                <div className="flex min-w-0 items-center gap-2 text-xs text-muted-foreground">
                  {/* Dictar (T41): transcribe into the composer, never sends. */}
                  <button
                    type="button"
                    onClick={() => (dictating ? assistant.voice.stop() : assistant.voice.start("dictate"))}
                    disabled={!assistant.onSubmit || Boolean(assistant.unavailable) || busy || talking}
                    aria-pressed={dictating}
                    aria-label={dictating ? "Detener dictado" : "Dictar"}
                    title={dictating ? "Detener dictado (no se envía)" : "Dictar: el texto aparece aquí, tú decides cuándo enviar"}
                    className="flex size-9 shrink-0 cursor-pointer items-center justify-center rounded-full border border-border bg-card text-foreground transition-colors hover:bg-muted disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    {dictating ? <Square className="size-3.5" /> : <Mic className="size-4" />}
                  </button>
                  {/* Hablar (T41): conversation mode with the Thinking Orb; same button or Esc exits. */}
                  <button
                    type="button"
                    onClick={() => (talking ? assistant.voice.cancel() : assistant.voice.start("talk"))}
                    disabled={!assistant.onSubmit || Boolean(assistant.unavailable) || busy || dictating}
                    aria-pressed={talking}
                    aria-label={talking ? "Terminar conversación" : "Hablar con el asistente"}
                    title={talking ? "Terminar conversación (Esc)" : "Hablar con el asistente"}
                    className="flex size-9 shrink-0 cursor-pointer items-center justify-center rounded-full border border-border bg-card text-foreground transition-colors hover:bg-muted disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    <Sparkles className="size-4" />
                  </button>
                  <span className="flex min-w-0 items-center gap-1.5 truncate" role="status">
                    {assistant.waiting ? (
                      <>
                        <span className="size-1.5 shrink-0 animate-pulse rounded-full bg-accent" aria-hidden />
                        <span className="truncate">{assistant.waiting}</span>
                      </>
                    ) : talking ? (
                      recording ? "Escuchando…" : "Hablando con el asistente"
                    ) : dictating ? (
                      assistant.voice.partial || assistantText.recording
                    ) : busy ? (
                      assistantText.transcribing
                    ) : (
                      "Dicta o habla"
                    )}
                  </span>
                </div>
                <button
                  type="submit"
                  disabled={!assistant.onSubmit || Boolean(assistant.unavailable) || assistant.thinking || talking || value.trim().length === 0}
                  className="flex size-9 cursor-pointer items-center justify-center rounded-full bg-accent text-accent-foreground transition-opacity hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-40"
                  aria-label={assistantText.send}
                >
                  <ArrowUp className="size-4" />
                </button>
              </div>
            </div>
          </form>

          <p className="mt-2 text-[11px] leading-relaxed text-muted-foreground">{assistantText.privacyNotice}</p>
          {assistant.unavailable ? (
            <p className="mt-2 text-[13px] text-danger">{assistant.unavailable}</p>
          ) : null}
          {!assistant.unavailable && assistant.notice ? (
            <p className="mt-2 text-[13px] text-muted-foreground">{assistant.notice}</p>
          ) : null}
          {assistant.voice.error ? (
            <p role="alert" className="mt-2 text-[13px] text-danger">
              {assistant.voice.error}
            </p>
          ) : null}

          {assistant.steps.length > 0 || assistant.answer || assistant.error || assistant.waiting ? (
            <div aria-live="polite" className="mt-4 space-y-2 rounded-card border border-border bg-surface p-3 text-sm">
              {assistant.steps.length > 0 ? (
                <ol className="space-y-1 text-xs text-muted-foreground">
                  {assistant.steps.map((step) => (
                    <li key={step.id} className="flex items-center gap-2">
                      <span
                        className={
                          step.status === "error"
                            ? "size-1.5 rounded-full bg-danger"
                            : step.status === "ok"
                              ? "size-1.5 rounded-full bg-ok"
                              : "size-1.5 animate-pulse rounded-full bg-accent"
                        }
                        aria-hidden
                      />
                      {step.label}
                    </li>
                  ))}
                </ol>
              ) : null}
              {assistant.waiting ? (
                <p role="status" className="flex items-center gap-2 text-xs text-muted-foreground">
                  <span className="size-1.5 shrink-0 animate-pulse rounded-full bg-accent" aria-hidden />
                  {assistant.waiting}
                </p>
              ) : null}
              {assistant.error ? (
                <p role="alert" className="text-danger">
                  {assistant.error}
                </p>
              ) : assistant.answer ? (
                <p className="whitespace-pre-wrap text-foreground">{assistant.answer}</p>
              ) : null}
            </div>
          ) : null}
        </section>

        <aside className="rounded-card border border-border bg-card">
          <div className="flex items-center justify-between border-b border-border px-4 py-3">
            <h2 id="home-day" className="text-[15px] font-semibold text-foreground">
              Tu día
            </h2>
            <span className="text-xs text-muted-foreground">Lo que viene</span>
          </div>
          {brief.upcoming.length > 0 ? (
            <ul className="divide-y divide-border">
              {brief.upcoming.map((item) => (
                <li key={item.id} className="flex items-center justify-between gap-3 px-4 py-2.5">
                  <span className="min-w-0 truncate text-[14px] text-foreground">{item.title}</span>
                  <span className="shrink-0 text-xs text-muted-foreground">
                    {item.due_date ? dueLabel(item.due_date, today) : item.starts_at ? clockOf(item.starts_at) : ""}
                  </span>
                </li>
              ))}
            </ul>
          ) : (
            <p className="px-4 py-6 text-sm text-muted-foreground">Nada pendiente. Pídele algo al asistente.</p>
          )}
        </aside>
        </div>
      </div>
    </div>
  );
}

