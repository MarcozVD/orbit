import { useEffect, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { ThinkingOrb, type OrbState } from "thinking-orbs";
import { AnimatedAIChat, type AnimatedAIChatProps } from "./animated-ai-chat";

export interface AssistantLauncherProps extends Omit<AnimatedAIChatProps, "onClose"> {
  dark: boolean;
  /** Thinking Orb animation for the current state; defaults to the old thinking/breathing pair. */
  orbState?: OrbState;
}

/**
 * The floating orb (D37): always visible at the bottom right. It opens the chat as a centred layer;
 * Ctrl/⌘ + J toggles it, Esc closes it (or leaves conversation mode first, T41). The orb animates
 * with the state the assistant is in: breathing, listening, working, solving or waiting.
 */
export function AssistantLauncher({ dark, thinking, orbState, ...chat }: AssistantLauncherProps) {
  const [open, setOpen] = useState(false);
  const talking = chat.voice?.mode === "talk";

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "j") {
        e.preventDefault();
        setOpen((v) => !v);
      } else if (e.key === "Escape") {
        if (talking) chat.voice?.cancel();
        else setOpen(false);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [talking, chat.voice]);

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-label={open ? "Cerrar asistente" : "Abrir asistente"}
        aria-expanded={open}
        title="Asistente (Ctrl+J)"
        className="fixed bottom-5 right-5 z-[1900] flex size-14 cursor-pointer items-center justify-center rounded-full border border-border bg-card"
      >
        <span className="relative flex size-8 items-center justify-center">
          <AnimatePresence mode="popLayout" initial={false}>
            <motion.span
              key={orbState ?? (thinking ? "working" : "breathing")}
              className="absolute inset-0 flex items-center justify-center"
              initial={{ opacity: 0, scale: 0.86 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.86 }}
              transition={{ duration: 0.28, ease: "easeOut" }}
            >
              <ThinkingOrb state={orbState ?? (thinking ? "working" : "breathing")} size={32} theme={dark ? "dark" : "light"} className="size-8" />
            </motion.span>
          </AnimatePresence>
        </span>
      </button>

      {open && (
        <div role="dialog" aria-modal="true" aria-labelledby="assistant-title" className="fixed inset-0 z-[2000] flex items-center justify-center bg-background/80 p-6" onMouseDown={(e) => e.target === e.currentTarget && setOpen(false)}>
          <AnimatedAIChat {...chat} thinking={thinking} orbState={orbState} onClose={() => setOpen(false)} />
        </div>
      )}
    </>
  );
}
