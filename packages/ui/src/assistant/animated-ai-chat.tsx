import { useCallback, useEffect, useRef, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { ArrowUpIcon, BookMarked, CalendarPlus, Calculator, Command, ListChecks, LoaderIcon, Mic, Paperclip, Sparkles, Square, Workflow, XIcon } from "lucide-react";
import type { OrbState } from "thinking-orbs";
import { cn } from "../lib/utils";
import { AssistantTalkPanel } from "./AssistantTalkPanel";

/**
 * Animated AI Chat from 21st.dev (jatin-yadav05), MIT; see `CREDITS.md`. Same structure as the original:
 * title, command palette on `/`, quick-action chips, attachments, send button and a "thinking" pill.
 * Adapted to Orbit: Spanish texts, Orbit's shortcuts instead of "Clone UI / Import Figma", flat solid
 * surfaces (no blur, halos, glow or gradients), Orbit tokens, `motion` instead of `framer-motion`, a
 * real file picker and a controlled shape (`onSubmit`, `thinking`, `unavailable`).
 *
 * T41 splits voice into two buttons: **Dictar** writes into the composer and never sends; **Hablar**
 * opens conversation mode with the Thinking Orb and sends what the person says.
 */

interface CommandSuggestion {
  icon: React.ReactNode;
  label: string;
  description: string;
  prefix: string;
}

const COMMANDS: CommandSuggestion[] = [
  { icon: <CalendarPlus className="size-4" />, label: "Marcar en el calendario", description: "Reservar un bloque o una cita", prefix: "/calendario" },
  { icon: <Workflow className="size-4" />, label: "Crear flujo de trabajo", description: "Automatizar un trámite repetido", prefix: "/flujo" },
  { icon: <ListChecks className="size-4" />, label: "Pendientes", description: "Qué tienes por hacer", prefix: "/pendientes" },
  { icon: <BookMarked className="size-4" />, label: "Prompts guardados", description: "Tus instrucciones frecuentes", prefix: "/prompts" },
  { icon: <Calculator className="size-4" />, label: "Calcular término", description: "Vencimiento con su cálculo", prefix: "/termino" },
];

function useAutoResizeTextarea(minHeight: number, maxHeight: number) {
  const ref = useRef<HTMLTextAreaElement>(null);
  const adjust = useCallback(
    (reset?: boolean) => {
      const el = ref.current;
      if (!el) return;
      el.style.height = `${minHeight}px`;
      if (reset) return;
      el.style.height = `${Math.max(minHeight, Math.min(el.scrollHeight, maxHeight))}px`;
    },
    [minHeight, maxHeight],
  );
  useEffect(() => {
    if (ref.current) ref.current.style.height = `${minHeight}px`;
  }, [minHeight]);
  return { ref, adjust };
}

function TypingDots() {
  return (
    <div className="ml-1 flex items-center" aria-hidden>
      {[1, 2, 3].map((dot) => (
        <motion.div
          key={dot}
          className="mx-0.5 size-1.5 rounded-full bg-foreground/80"
          initial={{ opacity: 0.3 }}
          animate={{ opacity: [0.3, 0.9, 0.3], scale: [0.85, 1.1, 0.85] }}
          transition={{ duration: 1.2, repeat: Infinity, delay: dot * 0.15, ease: "easeInOut" }}
        />
      ))}
    </div>
  );
}

export type VoiceButtonMode = "dictate" | "talk";

export interface ChatVoice {
  state: "idle" | "recording" | "transcribing";
  /** 0–1 microphone level while recording. */
  level: number;
  error: string | null;
  /** Live text while the microphone is open (dictation and conversation). */
  partial: string;
  /** A finished transcript, with the button that produced it. */
  transcript: { text: string; nonce: number; mode: VoiceButtonMode } | null;
  /** The active voice mode, or `null`. */
  mode: VoiceButtonMode | null;
  start: (mode: VoiceButtonMode) => void;
  stop: () => void;
  cancel: () => void;
}

export interface AnimatedAIChatProps {
  /** Closes the layer (not needed when `embedded`). */
  onClose?: () => void;
  /** Called with the text when the person sends. Without it (or with `unavailable`) sending is off. */
  onSubmit?: (text: string) => void;
  /** The assistant is working on the last message: shows the "thinking" pill. */
  thinking?: boolean;
  /** Why the assistant cannot answer (no model connected); shown under the title and disables sending. */
  unavailable?: string;
  /** What the assistant did so far (tool calls) and what it answered, shown above the input. */
  steps?: { id: string; label: string; status: "running" | "ok" | "error" }[];
  answer?: string;
  error?: string | null;
  /** Why the run is waiting on the provider (T41), in plain Spanish. */
  waiting?: string | null;
  /** Which Thinking Orb animation matches the current state (T41). */
  orbState?: OrbState;
  /** Microphone state and actions (T25/T41); without it the buttons stay off. */
  voice?: ChatVoice;
  /** Inside a box of the board: compact title, no quick-action chips and no close button. */
  embedded?: boolean;
}

export function AnimatedAIChat({ onClose = () => undefined, onSubmit, thinking = false, unavailable, steps = [], answer, error, waiting = null, orbState = "breathing", embedded = false, voice }: AnimatedAIChatProps) {
  const [value, setValue] = useState("");
  const [active, setActive] = useState(-1);
  const [palette, setPalette] = useState(false);
  const { ref, adjust } = useAutoResizeTextarea(60, 200);
  const paletteRef = useRef<HTMLDivElement>(null);
  const canSend = Boolean(onSubmit) && !unavailable && !thinking && value.trim().length > 0;
  const talking = voice?.mode === "talk";
  const recording = voice?.state === "recording";
  const dictating = recording && voice?.mode === "dictate";

  // The layer takes the focus when it opens; a chat box in the board does not (focusing it scrolled the board to it).
  useEffect(() => {
    if (!embedded) ref.current?.focus();
  }, [ref, embedded]);

  useEffect(() => {
    if (value.startsWith("/") && !value.includes(" ")) {
      setPalette(true);
      setActive(COMMANDS.findIndex((c) => c.prefix.startsWith(value)));
    } else {
      setPalette(false);
    }
  }, [value]);

  useEffect(() => {
    const onDown = (e: MouseEvent) => {
      const target = e.target as Node;
      if (paletteRef.current && !paletteRef.current.contains(target) && !(target as HTMLElement).closest?.("[data-command-button]")) setPalette(false);
    };
    document.addEventListener("mousedown", onDown);
    return () => document.removeEventListener("mousedown", onDown);
  }, []);

  const pick = (index: number) => {
    const c = COMMANDS[index];
    if (!c) return;
    setValue(`${c.prefix} `);
    setPalette(false);
    ref.current?.focus();
  };

  const submitText = (text: string) => {
    if (!onSubmit || !text.trim()) return;
    onSubmit(text.trim());
    setValue("");
    adjust(true);
    setPalette(false);
  };

  const send = () => {
    if (!canSend) return;
    submitText(value);
  };

  // Dictation writes into the composer while the person speaks; conversation never touches it.
  const partial = voice?.partial ?? "";
  useEffect(() => {
    if (!dictating || !partial) return;
    setValue(partial);
    adjust();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [partial, dictating]);

  // A finished transcript is either written (dictate) or sent (talk); the two never mix.
  const transcriptNonce = voice?.transcript?.nonce;
  useEffect(() => {
    const finished = voice?.transcript;
    if (!finished) return;
    if (finished.mode === "dictate") {
      setValue(finished.text);
      adjust();
      ref.current?.focus();
    } else {
      submitText(finished.text);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [transcriptNonce]);

  // Esc leaves conversation mode before closing the layer.
  useEffect(() => {
    if (!talking) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;
      event.stopPropagation();
      voice?.cancel();
    };
    window.addEventListener("keydown", onKey, true);
    return () => window.removeEventListener("keydown", onKey, true);
  }, [talking, voice]);

  const onKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (palette) {
      if (e.key === "ArrowDown") {
        e.preventDefault();
        setActive((p) => (p < COMMANDS.length - 1 ? p + 1 : 0));
      } else if (e.key === "ArrowUp") {
        e.preventDefault();
        setActive((p) => (p > 0 ? p - 1 : COMMANDS.length - 1));
      } else if (e.key === "Tab" || e.key === "Enter") {
        e.preventDefault();
        if (active >= 0) pick(active);
      } else if (e.key === "Escape") {
        e.preventDefault();
        setPalette(false);
      }
    } else if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      send();
    }
  };

  const dictationStatus = voice?.error
    ? voice.error
    : dictating
      ? partial || "Dictando…"
      : voice?.state === "transcribing"
        ? "Transcribiendo…"
        : "Dicta o escribe";

  return (
    <div className="relative mx-auto w-full max-w-2xl">
      <motion.div className={cn("relative z-10", embedded ? "space-y-3" : "space-y-8")} initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.3, ease: "easeOut" }}>
        <div className="space-y-2 text-center">
          <h1 id="assistant-title" className={cn("font-medium tracking-tight text-foreground", embedded ? "text-base" : "text-2xl")}>
            ¿En qué te ayudo hoy?
          </h1>
          <p className="text-sm text-muted-foreground">{unavailable ?? "Escribe una orden o haz una pregunta"}</p>
        </div>

        {steps.length > 0 || answer || error ? (
          <div aria-live="polite" className="max-h-52 space-y-2 overflow-y-auto rounded-card border border-border bg-card p-3 text-sm">
            {steps.length > 0 ? (
              <ol className="space-y-1 text-xs text-muted-foreground">
                {steps.map((s) => (
                  <li key={s.id} className="flex items-center gap-2">
                    <span className={cn("size-1.5 rounded-full", s.status === "error" ? "bg-danger" : s.status === "ok" ? "bg-ok" : "animate-pulse bg-accent")} aria-hidden />
                    {s.label}
                  </li>
                ))}
              </ol>
            ) : null}
            {error ? <p role="alert" className="text-danger">{error}</p> : answer ? <p className="whitespace-pre-wrap text-foreground">{answer}</p> : null}
          </div>
        ) : null}

        <div className="relative rounded-card border border-border bg-card">
          <AnimatePresence>
            {palette && (
              <motion.div
                ref={paletteRef}
                role="listbox"
                aria-label="Comandos"
                className="absolute bottom-full left-4 right-4 z-50 mb-2 overflow-hidden rounded-control border border-border bg-card"
                initial={{ opacity: 0, y: 5 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: 5 }}
                transition={{ duration: 0.15 }}
              >
                <div className="py-1">
                  {COMMANDS.map((c, i) => (
                    <div
                      key={c.prefix}
                      role="option"
                      aria-selected={active === i}
                      className={cn("flex cursor-pointer items-center gap-2 px-3 py-2 text-xs transition-colors", active === i ? "bg-muted text-foreground" : "text-muted-foreground hover:bg-muted/60")}
                      onClick={() => pick(i)}
                    >
                      <div className="flex size-5 items-center justify-center">{c.icon}</div>
                      <div className="font-medium">{c.label}</div>
                      <div className="ml-1 text-xs text-muted-foreground">{c.prefix}</div>
                    </div>
                  ))}
                </div>
              </motion.div>
            )}
          </AnimatePresence>

          {talking ? (
            <AssistantTalkPanel
              className="border-b border-border p-3"
              orbState={orbState}
              recording={recording}
              status={recording ? "Escuchando…" : voice?.state === "transcribing" ? "Transcribiendo…" : "Pulsa el orbe para hablar"}
              partial={partial}
              waiting={waiting}
              onToggle={() => (recording ? voice?.stop() : voice?.start("talk"))}
            />
          ) : null}

          <div className="p-4">
            <textarea
              ref={ref}
              value={talking ? "" : value}
              onChange={(e) => {
                setValue(e.target.value);
                adjust();
              }}
              onKeyDown={onKeyDown}
              placeholder={talking ? "El asistente te escucha: habla cuando quieras" : "Pregúntale algo a Orbit…"}
              aria-label="Mensaje para el asistente"
              readOnly={talking}
              className="min-h-[60px] w-full resize-none overflow-hidden border-none bg-transparent px-4 py-3 text-sm text-foreground outline-none placeholder:text-muted-foreground"
            />
          </div>

          <div className="flex items-center justify-between gap-4 border-t border-border p-3">
            <div className="flex items-center gap-1">
              {/* HUECO: adjuntar archivos no está conectado al asistente (T5 solo recibe texto); se muestra como próximamente. */}
              <button type="button" disabled aria-label="Adjuntar archivo (próximamente)" title="Adjuntar archivo: próximamente" className="cursor-not-allowed rounded-control p-2 text-muted-foreground opacity-60">
                <Paperclip className="size-4" />
              </button>
              <button
                type="button"
                data-command-button
                aria-label="Comandos"
                aria-expanded={palette}
                onClick={(e) => {
                  e.stopPropagation();
                  setPalette((p) => !p);
                }}
                className={cn("cursor-pointer rounded-control p-2 text-muted-foreground transition-colors hover:bg-muted hover:text-foreground", palette && "bg-muted text-foreground")}
              >
                <Command className="size-4" />
              </button>
              {/* Dictar (T41): transcribe into the composer, never sends. */}
              <button
                type="button"
                onClick={() => (dictating ? voice?.stop() : voice?.start("dictate"))}
                disabled={!voice || voice.state === "transcribing" || talking}
                aria-pressed={dictating}
                aria-label={dictating ? "Detener dictado" : "Dictar"}
                title={dictating ? "Detener dictado (no se envía)" : "Dictar: el texto aparece aquí, tú decides cuándo enviar"}
                className={cn(
                  "rounded-control p-2 transition-colors",
                  dictating ? "bg-danger-soft text-danger" : "text-muted-foreground hover:bg-muted hover:text-foreground",
                  (!voice || voice.state === "transcribing" || talking) && "cursor-not-allowed opacity-60",
                )}
              >
                {dictating ? <Square className="size-4" /> : <Mic className="size-4" />}
              </button>
              {dictating ? (
                <span className="flex h-1 w-14 overflow-hidden rounded-full bg-border" aria-hidden>
                  <span
                    className="block h-full bg-danger transition-[width] duration-100"
                    style={{ width: `${Math.max(2, Math.min(100, Math.round((voice?.level ?? 0) * 100)))}%` }}
                  />
                </span>
              ) : null}
              {/* Hablar (T41): conversation mode with the Thinking Orb; same button or Esc leaves. */}
              <button
                type="button"
                onClick={() => (talking ? voice?.cancel() : voice?.start("talk"))}
                disabled={!voice || voice.state === "transcribing" || dictating}
                aria-pressed={talking}
                aria-label={talking ? "Terminar conversación" : "Hablar con el asistente"}
                title={talking ? "Terminar conversación (Esc)" : "Hablar con el asistente"}
                className={cn(
                  "rounded-control p-2 transition-colors",
                  talking ? "bg-accent-soft text-accent" : "text-muted-foreground hover:bg-muted hover:text-foreground",
                  (!voice || voice.state === "transcribing" || dictating) && "cursor-not-allowed opacity-60",
                )}
              >
                <Sparkles className="size-4" />
              </button>
              <span
                className={cn("ml-1 text-xs", voice?.error ? "text-danger" : "text-muted-foreground")}
                role={voice?.error ? "alert" : undefined}
                aria-live="polite"
              >
                {talking ? (waiting ?? (recording ? "Escuchando…" : "Hablando con el asistente")) : dictationStatus}
              </span>
            </div>

            <button
              type="button"
              onClick={send}
              disabled={!canSend || talking}
              className={cn("flex cursor-pointer items-center gap-2 rounded-control px-4 py-2 text-sm font-medium transition-colors disabled:cursor-not-allowed", canSend && !talking ? "bg-foreground text-background" : "bg-muted text-muted-foreground")}
            >
              {thinking ? <LoaderIcon className="size-4 animate-[spin_2s_linear_infinite] motion-reduce:animate-none" /> : <ArrowUpIcon className="size-4" />}
              <span>Enviar</span>
            </button>
          </div>
        </div>

        <div className={cn("flex flex-wrap items-center justify-center gap-2", embedded && "hidden")}>
          {COMMANDS.map((c, i) => (
            <motion.button key={c.prefix} type="button" onClick={() => pick(i)} className="flex cursor-pointer items-center gap-2 rounded-control border border-border bg-card px-3 py-2 text-sm text-muted-foreground transition-colors hover:bg-muted hover:text-foreground" initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.05 }}>
              {c.icon}
              <span>{c.label}</span>
            </motion.button>
          ))}
        </div>
      </motion.div>

      <AnimatePresence>
        {(thinking || waiting) && (
          <motion.div role="status" className={cn("rounded-control border border-border bg-card px-4 py-2", embedded ? "absolute bottom-0 left-1/2 -translate-x-1/2" : "fixed bottom-8 left-1/2 -translate-x-1/2")} initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: 16 }}>
            <div className="flex items-center gap-3 text-sm text-muted-foreground">
              <span>{waiting ?? "Pensando"}</span>
              {waiting ? null : <TypingDots />}
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {embedded ? null : (
        <button type="button" onClick={onClose} aria-label="Cerrar asistente" className="absolute -top-2 right-0 cursor-pointer rounded-control p-2 text-muted-foreground hover:bg-muted hover:text-foreground">
          <XIcon className="size-4" />
        </button>
      )}
    </div>
  );
}
