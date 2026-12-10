import { useState } from "react";
import { BorderBeam } from "border-beam";
import { Mic, SendHorizontal } from "lucide-react";
import { ThinkingOrb, type OrbState } from "thinking-orbs";
import { Button } from "../components/button";

export interface AssistantBarProps {
  dark: boolean;
  onSubmit?: (text: string) => void;
}

/** Cuadro del asistente: texto + micrófono. El Orb refleja el estado (reposo, escucha, resolviendo). */
export function AssistantBar({ dark, onSubmit }: AssistantBarProps) {
  const [text, setText] = useState("");
  const [listening, setListening] = useState(false);
  const orb: OrbState = listening ? "listening" : text ? "composing" : "breathing";

  const bar = (
    <form
      className="flex items-center gap-3 rounded-card bg-surface p-3 pl-4"
      onSubmit={(e) => {
        e.preventDefault();
        if (!text.trim()) return;
        onSubmit?.(text.trim());
        setText("");
      }}
    >
      <ThinkingOrb state={orb} size={64} theme={dark ? "dark" : "light"} className="size-10 shrink-0" />
      <input
        value={text}
        onChange={(e) => setText(e.target.value)}
        placeholder={listening ? "Te escucho…" : "Pídele algo a Orbit: «Me notificaron por estado un auto en el proceso Pérez»"}
        aria-label="Mensaje para el asistente"
        className="h-10 min-w-0 flex-1 bg-transparent text-[15px] outline-none placeholder:text-muted-foreground"
      />
      <Button
        type="button"
        variant={listening ? "default" : "soft"}
        size="icon"
        aria-label={listening ? "Dejar de escuchar" : "Hablar con el asistente"}
        aria-pressed={listening}
        onClick={() => setListening((v) => !v)}
      >
        <Mic />
      </Button>
      <Button type="submit" size="icon" aria-label="Enviar" disabled={!text.trim()}>
        <SendHorizontal />
      </Button>
    </form>
  );

  return (
    <BorderBeam active={listening} colorVariant="ocean" theme={dark ? "dark" : "light"} size="line">
      {bar}
    </BorderBeam>
  );
}
