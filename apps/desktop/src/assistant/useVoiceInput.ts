/**
 * Voice input hook (T25/T34): microphone → live chunks → Whisper (through the core) → text.
 *
 * The text appears while the person speaks: every ~1.5 s a chunk is transcribed and appended to
 * `partial`. Silence after speech stops the recording (1.6 s) and the capture is capped at 30 s;
 * the final text replaces the partial and the view sends it. Audio stays in memory: nothing is
 * written to disk or logged.
 */

import { useCallback, useEffect, useRef, useState } from "react";

import { assistantText } from "./messages.ts";
import {
  mapVoiceError,
  nextVoiceState,
  shouldStopForSilence,
  type Transcriber,
  type VoiceState,
} from "./voice.ts";
import { startLiveVoice, type LiveVoice } from "./voiceLive.ts";

const TICK_MS = 120;
const SILENCE_MS = 1600;
const MAX_MS = 30_000;
const VOICE_THRESHOLD = 0.02;

export interface VoiceInput {
  state: VoiceState;
  /** 0–1 microphone level while recording. */
  level: number;
  error: string | null;
  /** The last final transcript; the view puts it in the input and sends it. */
  transcript: { text: string; nonce: number } | null;
  /** Text recognized so far while the microphone is still open (T34). */
  partial: string;
  toggle: () => void;
}

export function useVoiceInput(options: { transcriber: Transcriber; enabled: boolean }): VoiceInput {
  const [state, setState] = useState<VoiceState>("idle");
  const [level, setLevel] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [partial, setPartial] = useState("");
  const [transcript, setTranscript] = useState<{ text: string; nonce: number } | null>(null);
  const recorder = useRef<LiveVoice | null>(null);
  const timer = useRef<number | null>(null);
  const spoke = useRef(false);
  const quietMs = useRef(0);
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
      const text = await active.stop();
      if (!alive.current) return;
      setPartial("");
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
      setPartial("");
      setError(mapVoiceError(caught));
      setState((current) => nextVoiceState(current, "fail"));
    }
  }, []);

  const start = useCallback(async () => {
    if (!options.enabled) {
      setError(assistantText.noModel);
      return;
    }
    setError(null);
    setPartial("");
    try {
      const active = await startLiveVoice({
        transcribe: (audio) => options.transcriber.transcribe(audio),
        onPartial: (text) => {
          if (alive.current) {
            setPartial(text);
            setError(null);
          }
        },
        onChunkError: () => {
          if (alive.current) setError(assistantText.chunkFailed);
        },
      });
      if (!alive.current) {
        active.cancel();
        return;
      }
      recorder.current = active;
      spoke.current = false;
      quietMs.current = 0;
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
        const tooLong = active.elapsedMs() > MAX_MS;
        if (tooLong || shouldStopForSilence(spoke.current, quietMs.current, SILENCE_MS)) {
          void stop();
        }
      }, TICK_MS);
    } catch (caught) {
      if (!alive.current) return;
      setError(mapVoiceError(caught));
      setState((current) => nextVoiceState(current, "fail"));
    }
  }, [options.enabled, options.transcriber, stop]);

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

  return { state, level, error, transcript, partial, toggle };
}
