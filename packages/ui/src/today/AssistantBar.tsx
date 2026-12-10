import { useState } from "react";
import { Mic, SendHorizontal } from "lucide-react";
import { Button } from "../components/button";
import { cn } from "../lib/utils";

export interface AssistantBarProps {
  onSubmit?: (text: string) => void;
  /** When set the bar is disabled and shows this text (no model connected). */
  unavailable?: string;
}

/** Assistant bar, always at hand: text + microphone. A small dot says it is listening. */
export function AssistantBar({ onSubmit, unavailable }: AssistantBarProps) {
  const [text, setText] = useState("");
  const [listening, setListening] = useState(false);

  return (
    <form
      className="mx-auto flex max-w-[960px] items-center gap-2 px-3 py-2"
      onSubmit={(e) => {
        e.preventDefault();
        if (!text.trim()) return;
        onSubmit?.(text.trim());
        setText("");
      }}
    >
      <span className={cn("size-2 shrink-0 rounded-full", listening ? "animate-pulse bg-accent" : "bg-border")} aria-hidden />
      <input
        value={text}
        onChange={(e) => setText(e.target.value)}
        placeholder={unavailable ?? (listening ? "Te escucho…" : "Pídele algo a Orbit: «Me notificaron por estado un auto en el proceso Pérez»")}
        aria-label="Mensaje para el asistente"
        disabled={Boolean(unavailable)}
        className="h-8 min-w-0 flex-1 rounded-control border border-border bg-surface-2 px-3 text-[13px] outline-none placeholder:text-muted-foreground focus-visible:border-accent disabled:opacity-70"
      />
      <Button type="button" variant={listening ? "accent" : "ghost"} size="iconSm" aria-label={listening ? "Dejar de escuchar" : "Hablar con el asistente"} aria-pressed={listening} disabled={Boolean(unavailable)} onClick={() => setListening((v) => !v)}>
        <Mic />
      </Button>
      <Button type="submit" variant="accent" size="iconSm" aria-label="Enviar" disabled={Boolean(unavailable) || !text.trim()}>
        <SendHorizontal />
      </Button>
    </form>
  );
}
