/**
 * Voice input hook (T25): microphone → Whisper (through the core) → a transcript the chat sends.
 *
 * Silence after speech stops the recording (1.6 s), and the capture is capped at 30 s. Levels and
 * state are just numbers, so the mic button paints without re-rendering the whole assistant on
 * every audio frame. Audio stays in memory: nothing is written to disk or logged.
 */

import { useCallback, useEffect, useRef, useState } from "react";

import { assistantText } from "./messages.ts";
import {
  mapVoiceError,
  nextVoiceState,
  shouldStopForSilence,
  startRecording,
  transcribeRecording,
  type Transcriber,
  type VoiceRecorder,
  type VoiceState,
} from "./voice.ts";

const TICK_MS = 120;
const SILENCE_MS = 1600;
const MAX_MS = 30_000;
const VOICE_THRESHOLD = 0.02;

export interface VoiceInput {
  state: VoiceState;
  /** 0–1 microphone level while recording. */
  level: number;
  error: string | null;
  /** The last transcript; the chat puts it in the input and sends it. */
  transcript: { text: string; nonce: number } | null;
  toggle: () => void;
}

export function useVoiceInput(options: { transcriber: Transcriber; enabled: boolean }): VoiceInput {
  const [state, setState] = useState<VoiceState>("idle");
  const [level, setLevel] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [transcript, setTranscript] = useState<{ text: string; nonce: number } | null>(null);
  const recorder = useRef<VoiceRecorder | null>(null);
  const timer = useRef<number | null>(null);
  const spoke = useRef(false);
  const quietMs = useRef(0);
  const startedAt = useRef(0);
  const nonce = useRef(0);
  const alive = useRef(true);

  const clearTimer = () => {
    if (timer.current !== null) {
      window.clearInterval(timer.current);
      timer.current = null;
    }
  };

  const stop = useCallback(async () => {
    const active = recorder.current;
    if (!active) return;
    recorder.current = null;
    clearTimer();
    setLevel(0);
    setState((current) => nextVoiceState(current, "stop"));
    try {
      const blob = await active.stop();
      const text = await transcribeRecording(options.transcriber, blob);
      if (!alive.current) return;
      if (!text) {
        setError(assistantText.transcribeFailed);
        setState((current) => nextVoiceState(current, "fail"));
        return;
      }
      nonce.current += 1;
      setTranscript({ text, nonce: nonce.current });
      setState((current) => nextVoiceState(current, "done"));
    } catch (caught) {
      if (!alive.current) return;
      setError(mapVoiceError(caught));
      setState((current) => nextVoiceState(current, "fail"));
    }
  }, [options.transcriber]);

  const start = useCallback(async () => {
    if (!options.enabled) {
      setError(assistantText.noModel);
      return;
    }
    setError(null);
    try {
      const active = await startRecording();
      if (!alive.current) {
        active.cancel();
        return;
      }
      recorder.current = active;
      spoke.current = false;
      quietMs.current = 0;
      startedAt.current = Date.now();
      setState((current) => nextVoiceState(current, "start"));
      timer.current = window.setInterval(() => {
        const value = active.level();
        setLevel(value);
        if (value > VOICE_THRESHOLD) {
          spoke.current = true;
          quietMs.current = 0;
        } else if (spoke.current) {
          quietMs.current += TICK_MS;
        }
        const tooLong = Date.now() - startedAt.current > MAX_MS;
        if (tooLong || shouldStopForSilence(spoke.current, quietMs.current, SILENCE_MS)) {
          void stop();
        }
      }, TICK_MS);
    } catch (caught) {
      if (!alive.current) return;
      setError(mapVoiceError(caught));
      setState((current) => nextVoiceState(current, "fail"));
    }
  }, [options.enabled, stop]);

  const toggle = useCallback(() => {
    if (recorder.current) void stop();
    else if (state !== "transcribing") void start();
  }, [start, state, stop]);

  useEffect(() => {
    alive.current = true;
    return () => {
      alive.current = false;
      clearTimer();
      recorder.current?.cancel();
      recorder.current = null;
    };
  }, []);

  return { state, level, error, transcript, toggle };
}
