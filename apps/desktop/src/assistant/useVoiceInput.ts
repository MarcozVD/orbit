/**
 * Voice input hook: microphone → live chunks → Whisper (through the core) → text.
 *
 * T41 splits two uses that used to be one:
 * - `dictate`: the text appears in the composer while the person speaks and is **not** sent; the
 *   person presses Enviar.
 * - `talk`: conversation mode; the text is **not** written into the composer, it is sent to the
 *   assistant when the person stops speaking.
 *
 * Audio stays in memory: every ~1.5 s a chunk is transcribed and appended to `partial`; silence
 * after speech stops the recording (1.6 s) and the capture is capped at 30 s. Nothing is written
 * to disk or logged.
 */

import { useCallback, useEffect, useRef, useState } from "react";

import { assistantText } from "./messages.ts";
import {
  mapVoiceError,
  nextVoiceState,
  shouldStopForSilence,
  type Transcriber,
  type VoiceMode,
  type VoiceState,
} from "./voice.ts";
import { startLiveVoice, type LiveVoice } from "./voiceLive.ts";

const TICK_MS = 120;
const SILENCE_MS = 1600;
const MAX_MS = 30_000;
const VOICE_THRESHOLD = 0.02;

export interface VoiceTranscript {
  text: string;
  nonce: number;
  /** Which button produced it: the composer fills vs. the assistant answers. */
  mode: VoiceMode;
}

export interface VoiceInput {
  state: VoiceState;
  /** 0–1 microphone level while recording. */
  level: number;
  error: string | null;
  /** Text recognized so far while the microphone is still open. */
  partial: string;
  /** The last final transcript, with the mode that produced it. */
  transcript: VoiceTranscript | null;
  /** The active voice mode, or `null` when the microphone is closed. */
  mode: VoiceMode | null;
  start: (mode: VoiceMode) => void;
  stop: () => void;
  cancel: () => void;
}

export function useVoiceInput(options: { transcriber: Transcriber; enabled: boolean }): VoiceInput {
  const [state, setState] = useState<VoiceState>("idle");
  const [level, setLevel] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [partial, setPartial] = useState("");
  const [transcript, setTranscript] = useState<VoiceTranscript | null>(null);
  const [mode, setMode] = useState<VoiceMode | null>(null);
  const recorder = useRef<LiveVoice | null>(null);
  const modeRef = useRef<VoiceMode | null>(null);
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
    const finishedMode = modeRef.current;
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
        modeRef.current = null;
        setMode(null);
        return;
      }
      nonce.current += 1;
      setTranscript({ text, nonce: nonce.current, mode: finishedMode ?? "dictate" });
      setState((current) => nextVoiceState(current, "done"));
      // Dictation ends with its text; conversation stays open for the next turn.
      if (finishedMode !== "talk") {
        modeRef.current = null;
        setMode(null);
      }
    } catch (caught) {
      if (!alive.current) return;
      setPartial("");
      setError(mapVoiceError(caught));
      setState((current) => nextVoiceState(current, "fail"));
      modeRef.current = null;
      setMode(null);
    }
  }, []);

  const start = useCallback(
    (next: VoiceMode) => {
      if (recorder.current) return;
      if (!options.enabled) {
        setError(assistantText.noModel);
        return;
      }
      setError(null);
      setPartial("");
      modeRef.current = next;
      setMode(next);
      void (async () => {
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
          modeRef.current = null;
          setMode(null);
        }
      })();
    },
    [options.enabled, options.transcriber, stop],
  );

  const cancel = useCallback(() => {
    clearTimer();
    recorder.current?.cancel();
    recorder.current = null;
    setPartial("");
    setLevel(0);
    setState("idle");
    modeRef.current = null;
    setMode(null);
  }, []);

  useEffect(() => {
    alive.current = true;
    return () => {
      alive.current = false;
      clearTimer();
      recorder.current?.cancel();
      recorder.current = null;
    };
  }, []);

  return { state, level, error, partial, transcript, mode, start, stop, cancel };
}
