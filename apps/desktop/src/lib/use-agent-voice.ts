import { useCallback, useEffect, useRef, useState } from "react";

import type { AssistantArtifacts } from "../assistant/types.ts";
import { speakLocally, spokenReply } from "./speech.ts";

/** Desktop playback reads the assistant's real reply through a local voice (D98). */
export function useAgentVoice() {
  const playback = useRef<AbortController | null>(null);
  const [speaking, setSpeaking] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const cancel = useCallback(() => {
    playback.current?.abort();
    playback.current = null;
    setSpeaking(false);
  }, []);

  const speak = useCallback((outcome: "answered" | "failed", answer: string, artifacts: AssistantArtifacts, proposals?: number) => {
    playback.current?.abort();
    const controller = new AbortController();
    playback.current = controller;
    setError(null);
    setSpeaking(true);
    void speakLocally(spokenReply(outcome, artifacts, proposals, answer), controller.signal)
      .catch((error: unknown) => {
        if (!controller.signal.aborted) {
          setError(error instanceof Error ? error.message : "No se pudo reproducir la voz del asistente.");
        }
      })
      .finally(() => {
        if (playback.current !== controller) return;
        playback.current = null;
        setSpeaking(false);
      });
  }, []);

  const isPlaying = useCallback(() => playback.current !== null, []);
  const clearError = useCallback(() => setError(null), []);

  useEffect(() => () => {
    playback.current?.abort();
    playback.current = null;
  }, []);

  return { speak, cancel, isPlaying, speaking, error, clearError };
}
