/**
 * Voice input via `MediaRecorder` → `/api/assistant/transcribe` → text.
 *
 * The Web Speech API is not reliable inside Tauri's webview (`docs/IDEA.md` §11), so the app
 * records audio and lets the core call Groq Whisper. Everything degrades to a clear Spanish
 * message when the browser has no microphone or the person denies permission (L8.1).
 */

import { assistantText } from "./messages.ts";

/** The one method the transcription needs from the API client. */
export interface Transcriber {
  transcribe(audio: Blob): Promise<string>;
}

/** Finished recording, ready to send. */
export interface VoiceRecorder {
  stop(): Promise<Blob>;
  cancel(): void;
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
  } catch {
    throw new Error(assistantText.micDenied);
  }

  const mimeType = pickMimeType();
  const recorder = mimeType ? new MediaRecorder(stream, { mimeType }) : new MediaRecorder(stream);
  const chunks: BlobPart[] = [];
  recorder.ondataavailable = (event) => {
    if (event.data.size > 0) chunks.push(event.data);
  };

  const releaseMicrophone = () => {
    for (const track of stream.getTracks()) track.stop();
  };

  let finished: Promise<Blob> | null = null;

  const stop = (): Promise<Blob> => {
    if (finished) return finished;
    finished = new Promise<Blob>((resolve, reject) => {
      recorder.onstop = () => {
        releaseMicrophone();
        resolve(new Blob(chunks, { type: recorder.mimeType || "audio/webm" }));
      };
      recorder.onerror = () => {
        releaseMicrophone();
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
    releaseMicrophone();
  };

  recorder.start();
  return { stop, cancel };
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
