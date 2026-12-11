import { useEffect, useRef, useState, type ReactNode } from "react";
import { ArrowUp, Mic, Sparkles, Square, X } from "lucide-react";
import { AssistantTalkPanel, Button, ThinkingOrb, cn } from "@orbit/ui";
import { assistantText } from "../assistant/messages.ts";
import { useAssistant } from "../components/AssistantHost.tsx";
import { useOrbit } from "../data/OrbitProvider.tsx";
import { t } from "../i18n.ts";
import { buildHomeBrief } from "../views/home.ts";

import { claimVoice, ownsVoice, pushTurn, registerInline, takesTranscript, useTurns, type Step, type Turn } from "./conversation.ts";

function StepList({ steps }: { steps: Step[] }) {
  if (steps.length === 0) return null;
  return (
    <ol className="space-y-1.5">
      {steps.map((step) => (
        <li key={step.id} className="flex items-start gap-2 text-[13px] leading-snug text-muted-foreground">
          <span
            className={cn(
              "mt-[7px] size-1.5 shrink-0 rounded-full",
              step.status === "error" ? "bg-danger" : step.status === "ok" ? "bg-ok" : "animate-pulse bg-foreground",
            )}
            aria-hidden
          />
          <span className={step.status === "running" ? "text-foreground" : undefined}>{step.label}</span>
        </li>
      ))}
    </ol>
  );
}

function TurnView({ turn, live }: { turn: Turn; live?: { steps: Step[]; answer: string; error: string | null; waiting: string | null; thinking: boolean } }) {
  const steps = live ? live.steps : (turn.steps ?? []);
  const answer = live ? live.answer : turn.answer;
  const error = live ? live.error : turn.error;
  return (
    <li className="space-y-2.5" data-reveal>
      <p className="ml-auto w-fit max-w-[90%] rounded-card border border-border bg-surface-2 px-3 py-2 text-[13px] leading-relaxed text-foreground relief">{turn.prompt}</p>
      <div className="space-y-2 pl-0.5">
        <StepList steps={steps} />
        {live?.waiting ? (
          <p role="status" className="flex items-center gap-2 text-xs text-muted-foreground">
            <span className="size-1.5 shrink-0 animate-pulse rounded-full bg-warn" aria-hidden />
            {live.waiting}
          </p>
        ) : null}
        {error ? (
          <p role="alert" className="text-[13px] text-danger">{error}</p>
        ) : answer ? (
          <p className="whitespace-pre-wrap text-[13px] leading-relaxed text-foreground">{answer}</p>
        ) : live?.thinking && steps.length === 0 ? (
          <p className="text-[13px] text-muted-foreground">{t("assistant.working")}</p>
        ) : null}
      </div>
    </li>
  );
}

export interface Suggestion {
  label: string;
  prompt: string;
}

type Variant = "panel" | "hero" | "module";

/**
 * The conversation with the assistant (T42 Q6, Q20, Q21). Three shapes, one conversation:
 * - `panel`: docked on the right, list on top and the composer at the foot.
 * - `hero`: the centre of Inicio, a large composer with trade templates and the answer right below.
 * - `module`: the Chat block of Hoy, compact.
 */
export function AssistantConversation({
  variant,
  dark,
  open = true,
  onClose,
  greeting,
  context,
  aside,
  suggestions: given,
}: {
  variant: Variant;
  dark: boolean;
  open?: boolean;
  onClose?: () => void;
  greeting?: string;
  /** Hero only: a line under the greeting and an action beside it. */
  context?: string;
  aside?: ReactNode;
  suggestions?: Suggestion[];
}) {
  const assistant = useAssistant();
  const { items, projects, spaces, profile } = useOrbit();
  const turns = useTurns();
  const [value, setValue] = useState("");
  const textarea = useRef<HTMLTextAreaElement>(null);
  const scroller = useRef<HTMLDivElement>(null);

  const brief = buildHomeBrief({ name: window.localStorage.getItem("orbit.name"), now: new Date(), items, projects, spaces, vocabulary: profile?.vocabulary });
  const suggestions = given ?? brief.suggestions;

  const recording = assistant.voice.state === "recording";
  const busy = assistant.voice.state === "transcribing";
  const talking = assistant.voice.mode === "talk";
  const dictating = recording && assistant.voice.mode === "dictate";
  const blocked = !assistant.onSubmit || Boolean(assistant.unavailable);
  const mine = ownsVoice(variant) || takesTranscript(variant);

  const send = (text: string) => {
    const clean = text.trim();
    if (!clean || !assistant.onSubmit) return;
    pushTurn(clean, { steps: assistant.steps, answer: assistant.answer, error: assistant.error });
    assistant.onSubmit(clean);
    setValue("");
  };

  const startVoice = (mode: "dictate" | "talk") => {
    claimVoice(variant);
    assistant.voice.start(mode);
  };

  // Inline surfaces keep the side panel from opening on its own while they are on screen.
  useEffect(() => (variant === "panel" ? undefined : registerInline(variant)), [variant]);

  useEffect(() => {
    if (variant === "panel" && open) window.setTimeout(() => textarea.current?.focus(), 240);
  }, [open, variant]);

  // Dictation writes into the composer and never sends; conversation sends (T41). Only the surface
  // that started the recording takes the transcript (the panel when nobody claimed it).
  const nonce = assistant.voice.transcript?.nonce;
  useEffect(() => {
    const finished = assistant.voice.transcript;
    if (!finished) return;
    if (!takesTranscript(variant)) return;
    if (finished.mode === "dictate") {
      setValue(finished.text);
      textarea.current?.focus();
      return;
    }
    send(finished.text);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [nonce]);

  // Esc leaves conversation mode first, then closes the panel.
  useEffect(() => {
    if (variant !== "panel" || !open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      if (talking) assistant.voice.cancel();
      else onClose?.();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, talking, assistant.voice, onClose, variant]);

  // Keep the latest turn in sight.
  useEffect(() => {
    const el = scroller.current;
    if (el && variant !== "hero") el.scrollTo({ top: el.scrollHeight, behavior: "smooth" });
  }, [turns.length, assistant.steps.length, assistant.answer, variant]);

  const status = assistant.waiting ?? (talking ? (recording ? assistantText.recording : "Hablando con el asistente") : assistant.thinking ? t("assistant.working") : assistant.unavailable ? assistant.unavailable : t("assistant.idle"));
  const hero = variant === "hero";
  const showTalk = talking && (mine || variant === "panel");

  const list =
    turns.length === 0 ? null : (
      <ol className="space-y-5" aria-live="polite">
        {turns.map((turn, i) => (
          <TurnView
            key={turn.id}
            turn={turn}
            live={i === turns.length - 1 && turn.steps === undefined ? { steps: assistant.steps, answer: assistant.answer, error: assistant.error, waiting: assistant.waiting, thinking: assistant.thinking } : undefined}
          />
        ))}
      </ol>
    );

  const chips =
    suggestions.length === 0 ? null : (
      <ul className={hero ? "flex flex-wrap gap-2" : "flex flex-col gap-1.5"} aria-label={t("assistant.templates")}>
        {suggestions.map((s) => (
          <li key={s.label} className={hero ? undefined : "w-full"}>
            <button
              type="button"
              onClick={() => (hero ? (setValue(s.prompt), textarea.current?.focus()) : send(s.prompt))}
              disabled={blocked || assistant.thinking}
              className={cn(
                "flex cursor-pointer items-center gap-2 rounded-control border border-border bg-surface-2 text-left text-[13px] text-foreground relief transition-colors hover:bg-muted disabled:cursor-not-allowed disabled:opacity-50",
                hero ? "px-3 py-1.5" : "w-full px-3 py-2",
              )}
              title={hero ? t("assistant.templateHint") : undefined}
            >
              <Sparkles className="size-3.5 shrink-0 text-muted-foreground" />
              <span className="min-w-0 flex-1">{s.label}</span>
            </button>
          </li>
        ))}
      </ul>
    );

  const composer = (
    <div className={cn("space-y-2", variant === "panel" && "shrink-0 border-t border-border p-3", variant === "module" && "shrink-0 pt-3")}>
      {assistant.unavailable ? <p className="text-xs text-danger">{assistant.unavailable}</p> : null}
      {!assistant.unavailable && assistant.notice ? <p className="text-xs text-muted-foreground">{assistant.notice}</p> : null}
      {assistant.voice.error && (mine || variant === "panel") ? <p role="alert" className="text-xs text-danger">{assistant.voice.error}</p> : null}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          send(value);
        }}
        className={cn("rounded-card border border-border bg-surface-2 relief-inset", hero ? "p-3" : "p-2")}
      >
        {showTalk ? (
          <AssistantTalkPanel
            className="mb-2 border-b border-border pb-2"
            orbState={assistant.orbState}
            recording={recording}
            status={recording ? assistantText.recording : busy ? assistantText.transcribing : "Pulsa el orbe para hablar"}
            partial={assistant.voice.partial}
            waiting={assistant.waiting}
            onToggle={() => (recording ? assistant.voice.stop() : startVoice("talk"))}
          />
        ) : null}
        <textarea
          ref={textarea}
          value={talking ? "" : dictating && mine && assistant.voice.partial ? assistant.voice.partial : value}
          onChange={(e) => setValue(e.target.value)}
          readOnly={talking}
          onKeyDown={(e) => {
            if (e.key === "Enter" && !e.shiftKey) {
              e.preventDefault();
              send(value);
            }
          }}
          rows={hero ? 3 : 2}
          aria-label="Pídele algo a Orbit"
          placeholder={assistantText.placeholder}
          className={cn("w-full resize-none bg-transparent px-1.5 py-1 leading-relaxed text-foreground outline-none placeholder:text-muted-foreground", hero ? "text-[15px]" : "text-[13px]")}
          data-testid={variant === "panel" ? "assistant-input" : `assistant-input-${variant}`}
        />
        <div className="flex items-center gap-1">
          <Button
            type="button"
            variant="ghost"
            size="icon-sm"
            onClick={() => (dictating ? assistant.voice.stop() : startVoice("dictate"))}
            disabled={blocked || busy || talking}
            aria-pressed={dictating && mine}
            aria-label={dictating ? "Detener dictado" : "Dictar"}
            title={dictating ? "Detener dictado (no se envía)" : "Dictar: el texto aparece aquí, tú decides cuándo enviar"}
          >
            {dictating && mine ? <Square /> : <Mic />}
          </Button>
          <Button
            type="button"
            variant={talking ? "secondary" : "ghost"}
            size="icon-sm"
            onClick={() => (talking ? assistant.voice.cancel() : startVoice("talk"))}
            disabled={blocked || busy || dictating}
            aria-pressed={talking}
            aria-label={talking ? "Terminar conversación" : "Hablar con el asistente"}
            title={talking ? "Terminar conversación (Esc)" : "Hablar con el asistente"}
          >
            <Sparkles />
          </Button>
          <span className="min-w-0 flex-1 truncate px-1 text-xs text-muted-foreground">{dictating && mine ? assistant.voice.partial || assistantText.recording : busy ? assistantText.transcribing : hero && !assistant.unavailable ? status : ""}</span>
          <Button type="submit" size={hero ? "sm" : "icon-sm"} disabled={blocked || assistant.thinking || talking || value.trim().length === 0} aria-label={assistantText.send} data-testid={variant === "panel" ? "assistant-send" : `assistant-send-${variant}`}>
            <ArrowUp />
            {hero ? assistantText.send : null}
          </Button>
        </div>
      </form>
      {variant === "panel" ? <p className="text-[11px] leading-relaxed text-muted-foreground">{assistantText.privacyNotice}</p> : null}
    </div>
  );

  if (hero) {
    return (
      <section aria-label={t("assistant.title")} className="space-y-3" data-testid="assistant-hero">
        <div className="flex items-end justify-between gap-3">
          <div className="min-w-0">
            {greeting ? <h1 className="text-[28px] font-semibold leading-tight tracking-tight">{greeting}</h1> : null}
            {context ? <p className="mt-1.5 text-[13px] leading-relaxed text-muted-foreground">{context}</p> : null}
          </div>
          {aside}
        </div>
        {composer}
        {turns.length === 0 ? chips : null}
        <p className="text-[11px] leading-relaxed text-muted-foreground">{assistantText.privacyNotice}</p>
        {list ? <div className="panel max-h-[420px] overflow-y-auto p-4 orbit-scroll" ref={scroller}>{list}</div> : null}
      </section>
    );
  }

  if (variant === "module") {
    return (
      <div className="flex h-full min-h-[260px] flex-col" data-testid="assistant-module">
        <div ref={scroller} className="orbit-scroll min-h-0 flex-1">
          {list ?? (
            <div className="space-y-3">
              <p className="text-[13px] leading-relaxed text-muted-foreground">{t("assistant.hint")}</p>
              {chips}
            </div>
          )}
        </div>
        {composer}
      </div>
    );
  }

  return (
    <aside aria-label={t("assistant.title")} className="flex h-full w-[380px] flex-col" data-testid="assistant-panel">
      <header className="flex h-12 shrink-0 items-center gap-2.5 border-b border-border px-3">
        <span className="flex size-7 items-center justify-center grayscale" aria-hidden>
          <ThinkingOrb state={assistant.orbState} size={32} theme={dark ? "dark" : "light"} className="size-7" />
        </span>
        <div className="min-w-0 flex-1">
          <p className="text-[13px] font-medium leading-tight">{t("assistant.title")}</p>
          <p className="truncate text-xs leading-tight text-muted-foreground" role="status" aria-live="polite">{status}</p>
        </div>
        <Button variant="ghost" size="icon-sm" onClick={onClose} aria-label={t("assistant.close")}>
          <X />
        </Button>
      </header>
      <div ref={scroller} className="orbit-scroll min-h-0 flex-1 px-4 py-4">
        {list ?? (
          <div className="space-y-4">
            <div>
              <p className="text-[15px] font-medium leading-snug">{brief.greeting}</p>
              <p className="mt-1.5 text-[13px] leading-relaxed text-muted-foreground">{t("assistant.hint")}</p>
            </div>
            {chips}
          </div>
        )}
      </div>
      {composer}
    </aside>
  );
}

/** The docked panel on the right (T42 Q6). It stays mounted while closed so a spoken turn is never lost. */
export function AssistantPanel({ open, onClose, dark }: { open: boolean; onClose: () => void; dark: boolean }) {
  return <AssistantConversation variant="panel" open={open} onClose={onClose} dark={dark} />;
}
