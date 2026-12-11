import { useEffect, useState } from "react";
import { ThinkingOrb } from "thinking-orbs";
import { AnimatedAIChat, type AnimatedAIChatProps } from "./animated-ai-chat";
import { usePrefersReducedMotion } from "../effects/reduced-motion";
import { orbStateFor } from "./orb-state";

export interface AssistantLauncherProps extends Omit<AnimatedAIChatProps, "onClose"> {
  dark: boolean;
}

/**
 * The floating orb (D37): always visible at the bottom right. It opens the chat as a centred layer;
 * Ctrl/⌘ + J toggles it, Esc closes it. The orb animates while the assistant thinks.
 */
export function AssistantLauncher({ dark, thinking, ...chat }: AssistantLauncherProps) {
  const [open, setOpen] = useState(false);
  const reduced = usePrefersReducedMotion();

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "j") {
        e.preventDefault();
        setOpen((v) => !v);
      } else if (e.key === "Escape") {
        setOpen(false);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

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
        <ThinkingOrb state={orbStateFor({ thinking: Boolean(thinking), steps: chat.steps, voice: chat.voice })} paused={reduced} size={32} theme={dark ? "dark" : "light"} className="size-8" />
      </button>

      {open && (
        <div role="dialog" aria-modal="true" aria-labelledby="assistant-title" className="fixed inset-0 z-[2000] flex items-center justify-center bg-background/80 p-6" onMouseDown={(e) => e.target === e.currentTarget && setOpen(false)}>
          <AnimatedAIChat {...chat} thinking={thinking} onClose={() => setOpen(false)} />
        </div>
      )}
    </>
  );
}
