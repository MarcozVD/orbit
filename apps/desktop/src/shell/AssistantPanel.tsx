import { useEffect, useRef, useState, type ReactNode } from "react";
import { ArrowUp, FileText, Keyboard, Mic, Sparkles, Square, Trash2, X } from "lucide-react";
import { Button, ThinkingOrb, cn } from "@orbit/ui";
import { assistantText } from "../assistant/messages.ts";
import { ASSISTANT_OPEN_EVENT, useAssistant } from "../components/AssistantHost.tsx";
import { useOrbit } from "../data/OrbitProvider.tsx";
import { t } from "../i18n.ts";
import type { ConversationTurn } from "../lib/conversation.ts";
import { isComposerSubmit } from "../lib/keyboard.ts";
import { buildHomeBrief } from "../views/home.ts";
import { DocumentRunCard } from "../components/AgentChain.tsx";
import { useDocumentRun } from "../components/agent-run.ts";
import { AGENT_DATA_NOTICE } from "../lib/agent-client.ts";
import { SAMPLE_DOCUMENT, countWords, isDocument } from "../views/agent-chain.ts";

import { claimVoice, ownsVoice, takesTranscript } from "./conversation.ts";
import { PREFILL_EVENT } from "./nudge.ts";

type Step = { id: string; label: string; status: "running" | "ok" | "error" };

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

function Bubble({ children, spoken }: { children: ReactNode; spoken?: boolean }) {
  return (
    <p className="ml-auto flex w-fit max-w-[90%] items-start gap-1.5 rounded-card border border-border bg-surface-2 px-3 py-2 text-[13px] leading-relaxed text-foreground relief">
      {spoken ? <Mic className="mt-[3px] size-3 shrink-0 text-muted-foreground" aria-label="Dicho en voz alta" /> : null}
      <span>{children}</span>
    </p>
  );
}

function DoneTurn({ turn }: { turn: ConversationTurn }) {
  return (
    <li className="space-y-2.5">
      <Bubble spoken={turn.source === "talk"}>{turn.prompt}</Bubble>
      <p className={cn("whitespace-pre-wrap pl-0.5 text-[13px] leading-relaxed", turn.outcome === "answered" ? "text-foreground" : "text-muted-foreground")}>
        {turn.answer}
      </p>
    </li>
  );
}

/** The turn in progress: the steps appear as the assistant takes them (T42 Q8). */
function LiveTurnView() {
  const a = useAssistant();
  if (!a.active) return null;
  return (
    <li className="space-y-2.5" data-reveal>
      <Bubble spoken={a.active.source === "talk"}>{a.active.prompt}</Bubble>
      <div className="space-y-2 pl-0.5">
        {a.active.document ? null : <StepList steps={a.steps} />}
        {a.waiting ? (
          <p role="status" className="flex items-center gap-2 text-xs text-muted-foreground">
            <span className="size-1.5 shrink-0 animate-pulse rounded-full bg-warn" aria-hidden />
            {a.waiting}
          </p>
        ) : null}
        {a.error && a.active.document ? null : a.error ? (
          <p role="alert" className="text-[13px] text-danger">{a.error}</p>
        ) : a.answer ? (
          <p className="whitespace-pre-wrap text-[13px] leading-relaxed text-foreground">{a.answer}</p>
        ) : a.steps.length === 0 && !a.active.document ? (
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

/**
 * Talk mode (T50 Q25): no text box for the person, only the conversation. A big orb shows whether the
 * assistant listens, thinks or speaks, and is the button for the next take. "Escribir" goes back to
 * the composer; "Detener" stops the microphone, the voice and the run.
 */
function TalkStage({ onWrite, compact }: { onWrite: () => void; compact?: boolean }) {
  const a = useAssistant();
  const recording = a.voice.state === "recording";
  const transcribing = a.voice.state === "transcribing";
  const status = a.speaking
    ? "Respondiendo en voz alta · toca el orbe para callar"
    : recording
      ? `${assistantText.recording} · toca el orbe cuando termines`
      : transcribing
        ? assistantText.transcribing
        : a.waiting ?? (a.thinking ? t("assistant.working") : "Toca el orbe y habla");
  const toggle = () => {
    if (a.speaking) a.cancel();
    else if (recording) a.voice.stop();
    else if (!transcribing && !a.thinking) {
      claimVoice("panel");
      a.voice.start("talk");
    }
  };
  return (
    <div className={cn("flex flex-col items-center gap-3 text-center", compact ? "py-3" : "py-5")} data-testid="assistant-talk">
      <button
        type="button"
        onClick={toggle}
        disabled={transcribing || (a.thinking && !a.speaking)}
        aria-label={a.speaking ? "Callar al asistente" : recording ? "Terminar de hablar y enviar" : "Hablar"}
        aria-pressed={recording}
        className={cn(
          "relative flex shrink-0 cursor-pointer items-center justify-center rounded-full border border-border bg-surface relief transition-shadow hover:relief-hover disabled:cursor-wait",
          compact ? "size-20" : "size-28",
          recording && "ring-2 ring-danger/50 ring-offset-2 ring-offset-background",
        )}
      >
        <ThinkingOrb state={a.orbState} size={64} theme="auto" className={compact ? "size-16" : "size-[92px]"} />
      </button>
      <p className="text-[13px] font-medium" role="status" aria-live="polite">{status}</p>
      {recording && a.voice.partial ? <p className="line-clamp-3 max-w-[90%] text-[13px] text-muted-foreground">{a.voice.partial}</p> : null}
      {a.voice.error ? <p role="alert" className="text-xs text-danger">{a.voice.error}</p> : null}
      {a.speechError ? <p role="alert" className="text-xs text-danger">{a.speechError}</p> : null}
      <div className="flex items-center gap-2">
        <Button type="button" variant="outline" size="sm" onClick={() => a.cancel()} data-testid="talk-stop">
          <Square /> Detener
        </Button>
        <Button type="button" variant="ghost" size="sm" onClick={onWrite} data-testid="talk-write">
          <Keyboard /> Escribir
        </Button>
      </div>
    </div>
  );
}

type Variant = "panel" | "hero";

/**
 * The conversation with the assistant (T42 Q6/Q21, T50 Q22–Q25). One conversation, two shapes:
 * - `panel`: docked on the right, list on top and the composer (or the talk stage) at the foot.
 * - `hero`: the centre of Inicio, a large composer with trade templates. The answer goes to the side
 *   panel, never pushing the page (T50 Q23: the persona compared it with a card under the box).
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
  const [value, setValue] = useState("");
  const [notice, setNotice] = useState<string | null>(null);
  const [writing, setWriting] = useState(false);
  const [confirmClear, setConfirmClear] = useState(false);
  const textarea = useRef<HTMLTextAreaElement>(null);
  const scroller = useRef<HTMLDivElement>(null);
  // A pasted document is offered to the agents' chain instead of being sent as a chat line (T56).
  const doc = useDocumentRun();
  const run = doc.run;
  const [docDismissed, setDocDismissed] = useState(false);
  const lastDocument = useRef("");
  const docOffer = !docDismissed && isDocument(value);
  // The pasted text is kept only to retry a failed run; once the chain answered it is dropped.
  useEffect(() => {
    if (run.phase !== "failed" && run.phase !== "running") lastDocument.current = "";
  }, [run.phase]);

  const brief = buildHomeBrief({ name: window.localStorage.getItem("orbit.name"), now: new Date(), items, projects, spaces, vocabulary: profile?.vocabulary });
  const suggestions = given ?? brief.suggestions;
  const hero = variant === "hero";

  const recording = assistant.voice.state === "recording";
  const transcribing = assistant.voice.state === "transcribing";
  const dictating = assistant.voice.mode === "dictate";
  const blocked = !assistant.submit || Boolean(assistant.unavailable);
  // The assistant cannot take another turn while it works or speaks (T49 rules); say why instead of
  // leaving a dead button (T50 Q25: writing, talking and the microphone used to block each other).
  const busyReason = assistant.thinking
    ? "Espera a que el asistente termine o pulsa Detener."
    : assistant.speaking
      ? "El asistente está hablando; tócalo para callarlo."
      : null;
  const talkActive = assistant.voice.mode === "talk" || assistant.speaking || assistant.active?.source === "talk";
  // Talk mode lives in the side panel (T50 Q23/Q25); the box on Inicio hands it over.
  const talkView = variant === "panel" && !writing && talkActive;
  const mine = ownsVoice(variant) || takesTranscript(variant);

  // A talk session left open (the hook keeps it for the next take) would refuse typed turns: the text
  // waits, the microphone closes, and the text goes once the voice mode is really off.
  const pending = useRef<string | null>(null);
  const send = async (text: string) => {
    const clean = text.trim();
    if (!clean || !assistant.submit) return;
    if (busyReason) {
      setNotice(busyReason);
      return;
    }
    if (assistant.voice.mode) {
      pending.current = clean;
      assistant.voice.cancel();
      return;
    }
    const accepted = await assistant.submit(clean, "text");
    if (!accepted) {
      setNotice("El asistente no pudo tomar tu mensaje ahora. Inténtalo de nuevo en un momento.");
      return;
    }
    setNotice(null);
    setValue("");
    if (hero) window.dispatchEvent(new Event(ASSISTANT_OPEN_EVENT));
  };

  const readDocument = (text: string) => {
    const clean = text.trim();
    if (!clean || run.phase === "running") return;
    lastDocument.current = clean;
    void doc.read(clean).then((accepted) => {
      if (!accepted) {
        setNotice("El asistente está ocupado con otra cosa. Espera a que termine o pulsa Detener.");
        return;
      }
      setValue("");
      setDocDismissed(false);
      setNotice(null);
      if (hero) window.dispatchEvent(new Event(ASSISTANT_OPEN_EVENT));
    });
  };

  const startVoice = (mode: "dictate" | "talk") => {
    if (busyReason) {
      setNotice(busyReason);
      return;
    }
    setNotice(null);
    if (assistant.voice.mode) assistant.voice.cancel();
    claimVoice(mode === "talk" ? "panel" : variant);
    setWriting(false);
    if (mode === "talk") {
      if (hero) window.dispatchEvent(new Event(ASSISTANT_OPEN_EVENT));
    }
    assistant.voice.start(mode);
  };

  useEffect(() => {
    if (assistant.voice.mode || !pending.current) return;
    const text = pending.current;
    pending.current = null;
    void send(text);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [assistant.voice.mode]);

  const leaveTalk = () => {
    setWriting(true);
    assistant.voice.cancel();
    window.setTimeout(() => textarea.current?.focus({ preventScroll: true }), 0);
  };

  // "Probar" on the "also with the assistant" notice (T50 Q29) leaves a start of the request here.
  useEffect(() => {
    if (variant !== "panel") return;
    const onPrefill = (event: Event) => {
      const text = (event as CustomEvent<{ text?: string }>).detail?.text;
      if (!text) return;
      setWriting(true);
      setValue(text);
      window.setTimeout(() => {
        const el = textarea.current;
        el?.focus({ preventScroll: true });
        el?.setSelectionRange(text.length, text.length);
      }, 0);
    };
    window.addEventListener(PREFILL_EVENT, onPrefill);
    return () => window.removeEventListener(PREFILL_EVENT, onPrefill);
  }, [variant]);

  useEffect(() => {
    if (variant === "panel" && open) window.setTimeout(() => textarea.current?.focus({ preventScroll: true }), 240);
  }, [open, variant]);

  // Dictation writes into the composer and never sends (T41). Only the surface that started the
  // recording takes it (the panel when nobody claimed it). Talk turns are sent by the host (T49).
  const nonce = assistant.voice.transcript?.nonce;
  useEffect(() => {
    const finished = assistant.voice.transcript;
    if (!finished || finished.mode !== "dictate" || !takesTranscript(variant)) return;
    setValue((previous) => (previous.trim() ? `${previous.trim()} ${finished.text}` : finished.text));
    textarea.current?.focus({ preventScroll: true });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [nonce]);

  // Esc leaves talk mode first, then closes the panel.
  useEffect(() => {
    if (variant !== "panel" || !open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Escape" || e.defaultPrevented) return;
      if (talkActive) assistant.cancel();
      else onClose?.();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, talkActive, assistant, onClose, variant]);

  // Keep the latest turn in sight inside its own scroll box; the page itself never moves.
  const turnCount = assistant.turns.length + (assistant.active ? 1 : 0);
  const runProgress = run.steps.filter((s) => s.state === "done").length;
  useEffect(() => {
    const el = scroller.current;
    if (el) el.scrollTo({ top: el.scrollHeight, behavior: "smooth" });
  }, [turnCount, assistant.steps.length, assistant.answer, run.phase, runProgress]);

  const status = assistant.waiting ?? (assistant.speaking ? "Hablando" : recording ? assistantText.recording : assistant.thinking ? t("assistant.working") : assistant.unavailable ? assistant.unavailable : t("assistant.idle"));

  const list =
    turnCount === 0 ? null : (
      <ol className="space-y-5" aria-live="polite">
        {assistant.turns.map((turn) => <DoneTurn key={turn.id} turn={turn} />)}
        <LiveTurnView />
      </ol>
    );

  const chips =
    suggestions.length === 0 ? null : (
      <ul className={hero ? "flex flex-wrap gap-2" : "flex flex-col gap-1.5"} aria-label={t("assistant.templates")}>
        {suggestions.map((s) => (
          <li key={s.label} className={hero ? undefined : "w-full"}>
            <button
              type="button"
              onClick={() => (hero ? (setValue(s.prompt), textarea.current?.focus()) : void send(s.prompt))}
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
    <div className={cn("space-y-2", variant === "panel" && "shrink-0 border-t border-border p-3")}>
      {assistant.unavailable ? <p className="text-xs text-danger">{assistant.unavailable}</p> : null}
      {!assistant.unavailable && assistant.notice ? <p className="text-xs text-muted-foreground">{assistant.notice}</p> : null}
      {assistant.voice.error && (mine || variant === "panel") && !talkView ? <p role="alert" className="text-xs text-danger">{assistant.voice.error}</p> : null}
      {notice ? <p role="status" className="text-xs text-warn">{notice}</p> : null}
      {docOffer ? (
        <div className="space-y-2 rounded-card border border-border bg-surface-2 px-2.5 py-2 relief" role="group" aria-label="Documento pegado" data-testid="document-offer">
          <p className="flex gap-2 text-[12px] leading-snug">
            <FileText className="mt-px size-4 shrink-0 text-muted-foreground" strokeWidth={1.5} aria-hidden="true" />
            <span className="min-w-0">Parece un documento ({countWords(value)} palabras). Los agentes pueden leerlo y proponerte qué crear.</span>
          </p>
          <p className="pl-6 text-[11px] leading-relaxed text-muted-foreground">{AGENT_DATA_NOTICE}</p>
          <span className="flex flex-wrap gap-1 pl-6">
            <Button type="button" size="xs" onClick={() => readDocument(value)} disabled={run.phase === "running"} data-testid="document-read">
              <Sparkles /> Leer con los agentes
            </Button>
            <Button type="button" size="xs" variant="ghost" onClick={() => setDocDismissed(true)}>Es un mensaje</Button>
          </span>
        </div>
      ) : null}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          void send(value);
        }}
        className={cn("rounded-card border border-border bg-surface-2 relief-inset focus-within:ring-2 focus-within:ring-ring/40", hero ? "p-3" : "p-2")}
      >
        <textarea
          ref={textarea}
          value={dictating && mine && recording && assistant.voice.partial ? `${value ? `${value} ` : ""}${assistant.voice.partial}` : value}
          onChange={(e) => {
            setValue(e.target.value);
            if (!e.target.value.trim()) setDocDismissed(false);
          }}
          readOnly={dictating && recording}
          onKeyDown={(e) => {
            if (isComposerSubmit(e.nativeEvent)) {
              e.preventDefault();
              void send(value);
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
            variant={dictating && mine ? "secondary" : "ghost"}
            size="icon-sm"
            onClick={() => (dictating && recording ? assistant.voice.stop() : startVoice("dictate"))}
            disabled={blocked || transcribing}
            aria-pressed={dictating && mine}
            aria-label={dictating && recording ? "Terminar dictado" : "Dictar"}
            title={dictating && recording ? "Terminar dictado (no se envía)" : "Dictar: el texto aparece aquí y tú decides cuándo enviar"}
          >
            {dictating && recording && mine ? <Square /> : <Mic />}
          </Button>
          <Button
            type="button"
            variant="ghost"
            size={hero ? "sm" : "icon-sm"}
            onClick={() => startVoice("talk")}
            disabled={blocked || transcribing || (dictating && recording)}
            aria-label="Hablar con el asistente"
            title="Hablar: conversación por voz, el asistente te responde"
            data-testid={variant === "panel" ? "assistant-talk-start" : `assistant-talk-start-${variant}`}
          >
            <Sparkles />
            {hero ? "Hablar" : null}
          </Button>
          <span className="min-w-0 flex-1 truncate px-1 text-xs text-muted-foreground" aria-live="polite">
            {dictating && recording && mine ? assistantText.recording : transcribing && mine ? assistantText.transcribing : hero && !assistant.unavailable ? status : ""}
          </span>
          {assistant.thinking ? (
            <Button type="button" variant="outline" size={hero ? "sm" : "icon-sm"} onClick={() => assistant.cancel()} aria-label="Detener">
              <Square />
              {hero ? "Detener" : null}
            </Button>
          ) : (
            <Button type="submit" size={hero ? "sm" : "icon-sm"} disabled={blocked || assistant.speaking || recording || value.trim().length === 0} aria-label={assistantText.send} data-testid={variant === "panel" ? "assistant-send" : `assistant-send-${variant}`}>
              <ArrowUp />
              {hero ? assistantText.send : null}
            </Button>
          )}
        </div>
      </form>
      {variant === "panel" ? <p className="text-[11px] leading-relaxed text-muted-foreground">{assistantText.privacyNotice}</p> : null}
    </div>
  );

  const historyTools =
    assistant.turns.length === 0 && !assistant.persistenceError ? null : (
      <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
        {assistant.persistenceError ? <span role="alert" className="text-warn">No se pudo guardar el historial en este equipo.</span> : null}
        {assistant.turns.length > 0 ? (
          confirmClear ? (
            <span className="flex items-center gap-2" role="group" aria-label="Confirmar borrado">
              ¿Borrar el historial de este perfil?
              <Button
                type="button"
                variant="destructive"
                size="xs"
                onClick={() => {
                  assistant.clearHistory();
                  setConfirmClear(false);
                }}
              >
                Borrar
              </Button>
              <Button type="button" variant="ghost" size="xs" onClick={() => setConfirmClear(false)}>Cancelar</Button>
            </span>
          ) : (
            <Button type="button" variant="ghost" size="xs" onClick={() => setConfirmClear(true)} data-testid="clear-history">
              <Trash2 /> Borrar historial de este perfil
            </Button>
          )
        ) : null}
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
        {chips}
        <p className="text-[11px] leading-relaxed text-muted-foreground">{assistantText.privacyNotice}</p>
      </section>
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
      <div ref={scroller} className="orbit-scroll min-h-0 flex-1 space-y-4 px-4 py-4">
        {list ?? (
          <div className="space-y-4">
            <div>
              <p className="text-[15px] font-medium leading-snug">{brief.greeting}</p>
              <p className="mt-1.5 text-[13px] leading-relaxed text-muted-foreground">{t("assistant.hint")}</p>
            </div>
            {talkView ? null : chips}
            {talkView ? null : (
              <button
                type="button"
                onClick={() => {
                  setWriting(true);
                  setDocDismissed(false);
                  setValue(SAMPLE_DOCUMENT);
                  textarea.current?.focus({ preventScroll: true });
                }}
                className="flex w-full cursor-pointer items-center gap-2 rounded-control border border-dashed border-border px-3 py-2 text-left text-[13px] text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
              >
                <FileText className="size-3.5 shrink-0" />
                <span className="min-w-0 flex-1">Pega un documento y los agentes lo leen <span className="text-[11px]">(ejemplo ficticio)</span></span>
              </button>
            )}
          </div>
        )}
        <DocumentRunCard doc={doc} onRetry={lastDocument.current ? () => readDocument(lastDocument.current) : undefined} />
        {historyTools}
      </div>
      {talkView ? (
        <div className="shrink-0 border-t border-border px-3">
          <TalkStage onWrite={leaveTalk} />
        </div>
      ) : (
        composer
      )}
    </aside>
  );
}

/** The docked panel on the right (T42 Q6). It stays mounted while closed so a spoken turn is never lost. */
export function AssistantPanel({ open, onClose, dark }: { open: boolean; onClose: () => void; dark: boolean }) {
  return <AssistantConversation variant="panel" open={open} onClose={onClose} dark={dark} />;
}
