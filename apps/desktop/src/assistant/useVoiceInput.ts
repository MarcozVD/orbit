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

interface CaptureSession {
  mode: VoiceMode;
  startup: AbortController;
  recorder?: LiveVoice;
  finishing?: boolean;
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
  const capture = useRef<CaptureSession | null>(null);
  const timer = useRef<number | null>(null);
  const spoke = useRef(false);
  const quietMs = useRef(0);
  const nonce = useRef(0);

  const clearTimer = () => {
    if (timer.current !== null) {
      window.clearInterval(timer.current);
      timer.current = null;
    }
  };

  const stop = useCallback(async () => {
    const session = capture.current;
    if (!session?.recorder || session.finishing) return;
    session.finishing = true;
    clearTimer();
    setLevel(0);
    setState((current) => nextVoiceState(current, "stop"));
    try {
      const text = await session.recorder.stop();
      if (capture.current !== session) return;
      setPartial("");
      if (!text) {
        setError(assistantText.transcribeFailed);
        setState((current) => nextVoiceState(current, "fail"));
        setMode(null);
        return;
      }
      nonce.current += 1;
      setTranscript({ text, nonce: nonce.current, mode: session.mode });
      setState((current) => nextVoiceState(current, "done"));
      // Dictation ends with its text; conversation stays open for the next turn.
      if (session.mode !== "talk") setMode(null);
    } catch (caught) {
      if (capture.current !== session) return;
      setPartial("");
      setError(mapVoiceError(caught));
      setState((current) => nextVoiceState(current, "fail"));
      setMode(null);
    } finally {
      if (capture.current === session) capture.current = null;
    }
  }, []);

  const start = useCallback(
    (next: VoiceMode) => {
      if (capture.current) return;
      if (!options.enabled) {
        setError(assistantText.noModel);
        return;
      }
      setError(null);
      setPartial("");
      const session: CaptureSession = { mode: next, startup: new AbortController() };
      capture.current = session;
      setTranscript(null);
      setMode(next);
      const fail = (caught: unknown) => {
        if (capture.current !== session) return;
        capture.current = null;
        clearTimer();
        setLevel(0);
        setPartial("");
        setError(mapVoiceError(caught));
        setState((current) => nextVoiceState(current, "fail"));
        setMode(null);
      };
      void (async () => {
        try {
          const active = await startLiveVoice({
            signal: session.startup.signal,
            transcribe: (audio, signal) => options.transcriber.transcribe(audio, signal),
            onPartial: (text) => {
              if (capture.current === session) {
                setPartial(text);
                setError(null);
              }
            },
            onError: fail,
          });
          if (capture.current !== session) {
            active.cancel();
            return;
          }
          session.recorder = active;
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
          fail(caught);
        }
      })();
    },
    [options.enabled, options.transcriber, stop],
  );

  const cancel = useCallback(() => {
    clearTimer();
    capture.current?.startup.abort();
    capture.current?.recorder?.cancel();
    capture.current = null;
    setPartial("");
    setTranscript(null);
    setError(null);
    setLevel(0);
    setState("idle");
    setMode(null);
  }, []);

  useEffect(() => {
    return () => {
      clearTimer();
      capture.current?.startup.abort();
      capture.current?.recorder?.cancel();
      capture.current = null;
    };
  }, []);

  return { state, level, error, partial, transcript, mode, start, stop, cancel };
}
