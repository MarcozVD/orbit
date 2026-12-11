import { AnimatePresence, motion } from "motion/react";
import { ThinkingOrb, type OrbState } from "thinking-orbs";
import { cn } from "../lib/utils";

export interface AssistantTalkPanelProps {
  /** Animation that matches the assistant's state (breathing, listening, working, solving…). */
  orbState: OrbState;
  /** True while the microphone is open in conversation mode. */
  recording: boolean;
  /** One-line status in plain Spanish. */
  status: string;
  /** Live transcript while the person speaks (never sent to the composer). */
  partial?: string;
  /** Why the run is waiting for the provider, if it is. */
  waiting?: string | null;
  /** Pressing the orb stops the current recording or starts another turn. */
  onToggle: () => void;
  className?: string;
}

/**
 * Conversation mode (T41): the Thinking Orb replaces the composer as the centre of the interaction.
 * It cross-fades between animations so the person sees listening → thinking → acting without a cut;
 * the orb is also the button to speak again.
 */
export function AssistantTalkPanel({ orbState, recording, status, partial, waiting, onToggle, className }: AssistantTalkPanelProps) {
  return (
    <div className={cn("flex items-center gap-3", className)}>
      <button
        type="button"
        onClick={onToggle}
        aria-label={recording ? "Terminar de hablar y enviar" : "Hablar otra vez"}
        aria-pressed={recording}
        className="relative flex size-12 shrink-0 cursor-pointer items-center justify-center rounded-full border border-border bg-surface"
      >
        <AnimatePresence mode="popLayout" initial={false}>
          <motion.span
            key={orbState}
            className="absolute inset-0 flex items-center justify-center"
            initial={{ opacity: 0, scale: 0.86 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 0.86 }}
            transition={{ duration: 0.28, ease: "easeOut" }}
          >
            <ThinkingOrb state={orbState} size={32} theme="auto" className="size-8" />
          </motion.span>
        </AnimatePresence>
      </button>
      <div className="min-w-0 flex-1">
        <p className="flex items-center gap-2 text-sm font-medium text-foreground">
          Hablando con el asistente
          {recording ? <span className="size-1.5 animate-pulse rounded-full bg-danger" aria-hidden /> : null}
        </p>
        <p className="truncate text-xs text-muted-foreground" role="status" aria-live="polite">
          {waiting ?? status}
        </p>
        {recording && partial ? <p className="mt-1 line-clamp-2 text-xs text-foreground">{partial}</p> : null}
      </div>
    </div>
  );
}
