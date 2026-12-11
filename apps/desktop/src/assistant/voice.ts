/**
 * Voice input via `MediaRecorder` → `/api/assistant/transcribe` → text.
 *
 * The Web Speech API is not reliable inside Tauri's webview (`docs/IDEA.md` §11), so the app
 * records audio and lets the core call Groq Whisper. Everything degrades to a clear Spanish
 * message when the browser has no microphone or the person denies permission (L8.1). Audio never
 * touches disk or logs: it lives in memory until the transcription request ends.
 */

import { assistantText } from "./messages.ts";

/** The one method the transcription needs from the API client. */
export interface Transcriber {
  transcribe(audio: Blob, signal?: AbortSignal): Promise<string>;
}

/** Finished recording, ready to send. */
export interface VoiceRecorder {
  stop(): Promise<Blob>;
  cancel(): void;
  /** 0–1 RMS of the microphone, for the level meter and the silence detector. */
  level(): number;
}

/** Recording state machine; pure so the transitions are tested without a browser. */
export type VoiceState = "idle" | "recording" | "transcribing";
export type VoiceEvent = "start" | "stop" | "done" | "fail" | "cancel";

/** The two buttons of T41: transcribe into the composer, or talk to the assistant. */
export type VoiceMode = "dictate" | "talk";
export type VoiceDelivery = "fill" | "send" | "ignore";

/**
 * What to do with a recognized piece of text: dictation fills the composer (and never sends);
 * conversation ignores the live preview and sends the final transcript. Keeps the two modes from
 * stepping on each other.
 */
export function voiceDelivery(mode: VoiceMode, kind: "partial" | "final"): VoiceDelivery {
  if (mode === "dictate") return "fill";
  return kind === "final" ? "send" : "ignore";
}

export function nextVoiceState(state: VoiceState, event: VoiceEvent): VoiceState {
  switch (event) {
    case "start":
      return "recording";
    case "stop":
      return state === "recording" ? "transcribing" : state;
    case "done":
    case "fail":
    case "cancel":
      return "idle";
    default:
      return state;
  }
}

/** Human message for the usual failures; anything else keeps its own text. */
export function mapVoiceError(error: unknown): string {
  const name = error && typeof error === "object" && "name" in error ? String((error as { name: unknown }).name) : "";
  if (name === "NotAllowedError" || name === "PermissionDeniedError") return assistantText.micDenied;
  if (name === "NotFoundError" || name === "DevicesNotFoundError") return assistantText.micMissing;
  if (name === "NotReadableError" || name === "TrackStartError") return assistantText.micBusy;
  if (error instanceof Error && error.message) return error.message;
  return assistantText.transcribeFailed;
}

/** The person spoke and has now been quiet long enough: stop without another click. */
export function shouldStopForSilence(spoke: boolean, quietMs: number, limitMs: number): boolean {
  return spoke && quietMs >= limitMs;
}

/** 0–1 level as a 0–100 percentage for the meter. */
export function levelPercent(level: number): number {
  if (!Number.isFinite(level)) return 0;
  return Math.max(0, Math.min(100, Math.round(level * 100)));
}

/** Whether this environment can record audio. */
export function isVoiceSupported(): boolean {
  return (
    typeof navigator !== "undefined" &&
    typeof MediaRecorder !== "undefined" &&
    typeof navigator.mediaDevices?.getUserMedia === "function"
  );
}

function pickMimeType(): string | undefined {
  if (typeof MediaRecorder === "undefined" || typeof MediaRecorder.isTypeSupported !== "function") {
    return undefined;
  }
  const candidates = ["audio/webm;codecs=opus", "audio/webm", "audio/ogg;codecs=opus"];
  return candidates.find((type) => MediaRecorder.isTypeSupported(type));
}

/** Starts recording. The caller decides when to `stop()` or `cancel()`. */
export async function startRecording(): Promise<VoiceRecorder> {
  if (!isVoiceSupported()) {
    throw new Error(assistantText.voiceUnsupported);
  }

  let stream: MediaStream;
  try {
    stream = await navigator.mediaDevices.getUserMedia({ audio: true });
  } catch (error) {
    throw new Error(mapVoiceError(error));
  }

  const context = typeof AudioContext !== "undefined" ? new AudioContext() : null;
  const analyser = context?.createAnalyser() ?? null;
  if (context && analyser) {
    analyser.fftSize = 512;
    context.createMediaStreamSource(stream).connect(analyser);
  }
  const samples = analyser ? new Uint8Array(analyser.fftSize) : null;

  const mimeType = pickMimeType();
  const recorder = mimeType ? new MediaRecorder(stream, { mimeType }) : new MediaRecorder(stream);
  const chunks: BlobPart[] = [];
  recorder.ondataavailable = (event) => {
    if (event.data.size > 0) chunks.push(event.data);
  };

  const release = () => {
    for (const track of stream.getTracks()) track.stop();
    void context?.close().catch(() => undefined);
  };

  let finished: Promise<Blob> | null = null;

  const stop = (): Promise<Blob> => {
    if (finished) return finished;
    finished = new Promise<Blob>((resolve, reject) => {
      recorder.onstop = () => {
        release();
        resolve(new Blob(chunks, { type: recorder.mimeType || "audio/webm" }));
      };
      recorder.onerror = () => {
        release();
        reject(new Error(assistantText.transcribeFailed));
      };
      recorder.stop();
    });
    return finished;
  };

  const cancel = () => {
    finished = Promise.resolve(new Blob());
    try {
      recorder.stop();
    } catch {
      // Already stopped; nothing to do.
    }
    release();
  };

  const level = (): number => {
    if (!analyser || !samples) return 0;
    analyser.getByteTimeDomainData(samples);
    let sum = 0;
    for (const value of samples) {
      const centered = (value - 128) / 128;
      sum += centered * centered;
    }
    return Math.sqrt(sum / samples.length);
  };

  recorder.start();
  return { stop, cancel, level };
}

/** Sends a finished recording to the core and returns the transcript. */
export async function transcribeRecording(transcriber: Transcriber, recording: Blob): Promise<string> {
  if (recording.size === 0) {
    throw new Error(assistantText.transcribeFailed);
  }
  try {
    const text = await transcriber.transcribe(recording);
    return text.trim();
  } catch (error) {
    if (error instanceof Error && error.message) throw error;
    throw new Error(assistantText.transcribeFailed);
  }
}
