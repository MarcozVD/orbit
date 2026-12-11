import { useEffect, useRef, useState } from "react";
import { ArrowUp, Mic, Sparkles, Square, X } from "lucide-react";
import { AssistantTalkPanel, Button, ThinkingOrb, cn } from "@orbit/ui";
import { assistantText } from "../assistant/messages.ts";
import { useAssistant } from "../components/AssistantHost.tsx";
import { useOrbit } from "../data/OrbitProvider.tsx";
import { t } from "../i18n.ts";
import { buildHomeBrief } from "../views/home.ts";

type Step = { id: string; label: string; status: "running" | "ok" | "error" };
interface Turn {
  id: number;
  prompt: string;
  /** Filled when the turn is over (the live turn reads the assistant state instead). */
  steps?: Step[];
  answer?: string;
  error?: string | null;
}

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

/**
 * The assistant as a docked panel on the right (T42 Q6/Q16/Q17), on the same surface as the app:
 * conversation on top, the composer at the foot, voice inside. It replaces the floating orb and the
 * centred layer. It stays mounted while closed so a spoken turn is never lost.
 */
export function AssistantPanel({ open, onClose, dark }: { open: boolean; onClose: () => void; dark: boolean }) {
  const assistant = useAssistant();
  const { items, projects, spaces, profile } = useOrbit();
  const [value, setValue] = useState("");
  const [turns, setTurns] = useState<Turn[]>([]);
  const textarea = useRef<HTMLTextAreaElement>(null);
  const scroller = useRef<HTMLDivElement>(null);
  const nextId = useRef(1);

  const brief = buildHomeBrief({ name: window.localStorage.getItem("orbit.name"), now: new Date(), items, projects, spaces, vocabulary: profile?.vocabulary });

  const recording = assistant.voice.state === "recording";
  const busy = assistant.voice.state === "transcribing";
  const talking = assistant.voice.mode === "talk";
  const dictating = recording && assistant.voice.mode === "dictate";
  const blocked = !assistant.onSubmit || Boolean(assistant.unavailable);

  const send = (text: string) => {
    const clean = text.trim();
    if (!clean || !assistant.onSubmit) return;
    setTurns((prev) => [
      ...prev.map((turn, i) => (i === prev.length - 1 && turn.steps === undefined ? { ...turn, steps: assistant.steps, answer: assistant.answer, error: assistant.error } : turn)),
      { id: nextId.current++, prompt: clean },
    ]);
    assistant.onSubmit(clean);
    setValue("");
  };

  useEffect(() => {
    if (open) window.setTimeout(() => textarea.current?.focus(), 240);
  }, [open]);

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
    send(finished.text);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [nonce]);

  // Esc leaves conversation mode first, then closes the panel.
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      if (talking) assistant.voice.cancel();
      else onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, talking, assistant.voice, onClose]);

  // Keep the latest turn in sight.
  useEffect(() => {
    const el = scroller.current;
    if (el) el.scrollTo({ top: el.scrollHeight, behavior: "smooth" });
  }, [turns.length, assistant.steps.length, assistant.answer]);

  const status = assistant.waiting ?? (talking ? (recording ? assistantText.recording : "Hablando con el asistente") : assistant.thinking ? t("assistant.working") : assistant.unavailable ? assistant.unavailable : t("assistant.idle"));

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
        {turns.length === 0 ? (
          <div className="space-y-4">
            <div>
              <p className="text-[15px] font-medium leading-snug">{brief.greeting}</p>
              <p className="mt-1.5 text-[13px] leading-relaxed text-muted-foreground">{t("assistant.hint")}</p>
            </div>
            {brief.suggestions.length > 0 ? (
              <ul className="flex flex-col gap-1.5">
                {brief.suggestions.map((s) => (
                  <li key={s.label}>
                    <button
                      type="button"
                      onClick={() => send(s.prompt)}
                      disabled={blocked || assistant.thinking}
                      className="flex w-full cursor-pointer items-center gap-2.5 rounded-control border border-border bg-surface-2 px-3 py-2 text-left text-[13px] text-foreground relief transition-colors hover:bg-muted disabled:cursor-not-allowed disabled:opacity-50"
                    >
                      <Sparkles className="size-3.5 shrink-0 text-muted-foreground" />
                      <span className="min-w-0 flex-1">{s.label}</span>
                    </button>
                  </li>
                ))}
              </ul>
            ) : null}
          </div>
        ) : (
          <ol className="space-y-5" aria-live="polite">
            {turns.map((turn, i) => (
              <TurnView
                key={turn.id}
                turn={turn}
                live={i === turns.length - 1 && turn.steps === undefined ? { steps: assistant.steps, answer: assistant.answer, error: assistant.error, waiting: assistant.waiting, thinking: assistant.thinking } : undefined}
              />
            ))}
          </ol>
        )}
      </div>

      <div className="shrink-0 space-y-2 border-t border-border p-3">
        {assistant.unavailable ? <p className="text-xs text-danger">{assistant.unavailable}</p> : null}
        {!assistant.unavailable && assistant.notice ? <p className="text-xs text-muted-foreground">{assistant.notice}</p> : null}
        {assistant.voice.error ? <p role="alert" className="text-xs text-danger">{assistant.voice.error}</p> : null}
        <form
          onSubmit={(e) => {
            e.preventDefault();
            send(value);
          }}
          className="rounded-card border border-border bg-surface-2 p-2 relief-inset"
        >
          {talking ? (
            <AssistantTalkPanel
              className="mb-2 border-b border-border pb-2"
              orbState={assistant.orbState}
              recording={recording}
              status={recording ? assistantText.recording : busy ? assistantText.transcribing : "Pulsa el orbe para hablar"}
              partial={assistant.voice.partial}
              waiting={assistant.waiting}
              onToggle={() => (recording ? assistant.voice.stop() : assistant.voice.start("talk"))}
            />
          ) : null}
          <textarea
            ref={textarea}
            value={talking ? "" : dictating && assistant.voice.partial ? assistant.voice.partial : value}
            onChange={(e) => setValue(e.target.value)}
            readOnly={talking}
            onKeyDown={(e) => {
              if (e.key === "Enter" && !e.shiftKey) {
                e.preventDefault();
                send(value);
              }
            }}
            rows={2}
            aria-label="Pídele algo a Orbit"
            placeholder={assistantText.placeholder}
            className="w-full resize-none bg-transparent px-1.5 py-1 text-[13px] leading-relaxed text-foreground outline-none placeholder:text-muted-foreground"
            data-testid="assistant-input"
          />
          <div className="flex items-center gap-1">
            <Button
              type="button"
              variant="ghost"
              size="icon-sm"
              onClick={() => (dictating ? assistant.voice.stop() : assistant.voice.start("dictate"))}
              disabled={blocked || busy || talking}
              aria-pressed={dictating}
              aria-label={dictating ? "Detener dictado" : "Dictar"}
              title={dictating ? "Detener dictado (no se envía)" : "Dictar: el texto aparece aquí, tú decides cuándo enviar"}
            >
              {dictating ? <Square /> : <Mic />}
            </Button>
            <Button
              type="button"
              variant={talking ? "secondary" : "ghost"}
              size="icon-sm"
              onClick={() => (talking ? assistant.voice.cancel() : assistant.voice.start("talk"))}
              disabled={blocked || busy || dictating}
              aria-pressed={talking}
              aria-label={talking ? "Terminar conversación" : "Hablar con el asistente"}
              title={talking ? "Terminar conversación (Esc)" : "Hablar con el asistente"}
            >
              <Sparkles />
            </Button>
            <span className="min-w-0 flex-1 truncate px-1 text-xs text-muted-foreground">{dictating ? assistant.voice.partial || assistantText.recording : busy ? assistantText.transcribing : ""}</span>
            <Button type="submit" size="icon-sm" disabled={blocked || assistant.thinking || talking || value.trim().length === 0} aria-label={assistantText.send} data-testid="assistant-send">
              <ArrowUp />
            </Button>
          </div>
        </form>
        <p className="text-[11px] leading-relaxed text-muted-foreground">{assistantText.privacyNotice}</p>
      </div>
    </aside>
  );
}
