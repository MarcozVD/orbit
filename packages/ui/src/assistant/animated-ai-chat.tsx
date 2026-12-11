import { useCallback, useEffect, useRef, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { ArrowUpIcon, BookMarked, CalendarPlus, Calculator, Command, ListChecks, LoaderIcon, Mic, Paperclip, Workflow, XIcon } from "lucide-react";
import { cn } from "../lib/utils";

/**
 * Animated AI Chat from 21st.dev (jatin-yadav05), MIT; see `CREDITS.md`. Same structure as the original:
 * title, command palette on `/`, quick-action chips, attachments, send button and a "thinking" pill.
 * Adapted to Orbit: Spanish texts, Orbit's shortcuts instead of "Clone UI / Import Figma", flat solid
 * surfaces (no blur, halos, glow or gradients), Orbit tokens, `motion` instead of `framer-motion`, a
 * real file picker and a microphone button, and a controlled shape (`onSubmit`, `thinking`, `unavailable`).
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

export interface AnimatedAIChatProps {
  /** Closes the layer (not needed when `embedded`). */
  onClose?: () => void;
  /** Called with the text when the person sends. Without it (or with `unavailable`) sending is off. */
  onSubmit?: (text: string, attachments: string[]) => void;
  /** The assistant is working on the last message: shows the "thinking" pill. */
  thinking?: boolean;
  /** Why the assistant cannot answer (no model connected); shown under the title and disables sending. */
  unavailable?: string;
  /** What the assistant did so far (tool calls) and what it answered, shown above the input. */
  steps?: { id: string; label: string; status: "running" | "ok" | "error" }[];
  answer?: string;
  error?: string | null;
  /** Inside a box of the board: compact title, no quick-action chips and no close button. */
  embedded?: boolean;
}

export function AnimatedAIChat({ onClose = () => undefined, onSubmit, thinking = false, unavailable, steps = [], answer, error, embedded = false }: AnimatedAIChatProps) {
  const [value, setValue] = useState("");
  const [attachments, setAttachments] = useState<string[]>([]);
  const [active, setActive] = useState(-1);
  const [palette, setPalette] = useState(false);
  const [listening, setListening] = useState(false);
  const { ref, adjust } = useAutoResizeTextarea(60, 200);
  const paletteRef = useRef<HTMLDivElement>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const canSend = Boolean(onSubmit) && !unavailable && !thinking && value.trim().length > 0;

  useEffect(() => {
    ref.current?.focus();
  }, [ref]);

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

  const send = () => {
    if (!canSend) return;
    onSubmit?.(value.trim(), attachments);
    setValue("");
    setAttachments([]);
    adjust(true);
  };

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
                      <div className="ml-1 text-xs text-muted-foreground/70">{c.prefix}</div>
                    </div>
                  ))}
                </div>
              </motion.div>
            )}
          </AnimatePresence>

          <div className="p-4">
            <textarea
              ref={ref}
              value={value}
              onChange={(e) => {
                setValue(e.target.value);
                adjust();
              }}
              onKeyDown={onKeyDown}
              placeholder="Pregúntale algo a Orbit…"
              aria-label="Mensaje para el asistente"
              className="min-h-[60px] w-full resize-none overflow-hidden border-none bg-transparent px-4 py-3 text-sm text-foreground outline-none placeholder:text-muted-foreground"
            />
          </div>

          <AnimatePresence>
            {attachments.length > 0 && (
              <motion.div className="flex flex-wrap gap-2 px-4 pb-3" initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: "auto" }} exit={{ opacity: 0, height: 0 }}>
                {attachments.map((file, index) => (
                  <motion.div key={`${file}-${index}`} className="flex items-center gap-2 rounded-control bg-muted px-3 py-1.5 text-xs text-foreground/80" initial={{ opacity: 0, scale: 0.9 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0, scale: 0.9 }}>
                    <span>{file}</span>
                    <button type="button" aria-label={`Quitar ${file}`} onClick={() => setAttachments((prev) => prev.filter((_, i) => i !== index))} className="cursor-pointer text-muted-foreground hover:text-foreground">
                      <XIcon className="size-3" />
                    </button>
                  </motion.div>
                ))}
              </motion.div>
            )}
          </AnimatePresence>

          <div className="flex items-center justify-between gap-4 border-t border-border p-3">
            <div className="flex items-center gap-1">
              <input ref={fileRef} type="file" multiple hidden onChange={(e) => setAttachments((prev) => [...prev, ...Array.from(e.target.files ?? []).map((f) => f.name)])} />
              <button type="button" aria-label="Adjuntar archivo" onClick={() => fileRef.current?.click()} className="cursor-pointer rounded-control p-2 text-muted-foreground transition-colors hover:bg-muted hover:text-foreground">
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
              <button type="button" aria-label={listening ? "Dejar de escuchar" : "Hablar con el asistente"} aria-pressed={listening} onClick={() => setListening((v) => !v)} className={cn("cursor-pointer rounded-control p-2 text-muted-foreground transition-colors hover:bg-muted hover:text-foreground", listening && "bg-accent-soft text-accent")}>
                <Mic className="size-4" />
              </button>
            </div>

            <button
              type="button"
              onClick={send}
              disabled={!canSend}
              className={cn("flex cursor-pointer items-center gap-2 rounded-control px-4 py-2 text-sm font-medium transition-colors disabled:cursor-not-allowed", canSend ? "bg-foreground text-background" : "bg-muted text-muted-foreground")}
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
        {thinking && (
          <motion.div role="status" className={cn("rounded-control border border-border bg-card px-4 py-2", embedded ? "absolute bottom-0 left-1/2 -translate-x-1/2" : "fixed bottom-8 left-1/2 -translate-x-1/2")} initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: 16 }}>
            <div className="flex items-center gap-3 text-sm text-muted-foreground">
              <span>Pensando</span>
              <TypingDots />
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
