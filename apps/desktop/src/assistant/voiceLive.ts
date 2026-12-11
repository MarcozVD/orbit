/**
 * Live dictation (T34): record continuously, cut ~1.5 s chunks and transcribe each one, so the
 * text appears while the person speaks. Groq Whisper has no streaming, so this is the honest
 * path that also works inside WebView2 (no Web Speech API).
 *
 * Audio stays in memory: each chunk becomes a WAV Blob, is sent once and is never written to
 * disk or logged. `stop()` waits for the pending chunks and returns the final text.
 */

import { assistantText } from "./messages.ts";

export interface LiveVoiceOptions {
  transcribe: (audio: Blob) => Promise<string>;
  /** Accumulated text after each chunk, for the live preview. */
  onPartial: (text: string) => void;
  /** A chunk could not be transcribed; the dictation continues but the person must know. */
  onChunkError?: () => void;
  intervalMs?: number;
  minChunkMs?: number;
}

export interface LiveVoice {
  /** Sends the last chunk, waits for all, releases the microphone and returns the final text. */
  stop(): Promise<string>;
  cancel(): void;
  /** 0–1 RMS of the last frame. */
  level(): number;
  /** Wall-clock milliseconds since recording started. */
  elapsedMs(): number;
}

export function mergeSamples(chunks: Float32Array[]): Float32Array {
  const total = chunks.reduce((sum, chunk) => sum + chunk.length, 0);
  const merged = new Float32Array(total);
  let offset = 0;
  for (const chunk of chunks) {
    merged.set(chunk, offset);
    offset += chunk.length;
  }
  return merged;
}

/** Mono 16-bit PCM WAV; Whisper accepts it without ffmpeg. */
export function encodeWav(samples: Float32Array, sampleRate: number): Blob {
  const buffer = new ArrayBuffer(44 + samples.length * 2);
  const view = new DataView(buffer);
  const write = (offset: number, text: string) => {
    for (let index = 0; index < text.length; index += 1) {
      view.setUint8(offset + index, text.charCodeAt(index));
    }
  };
  write(0, "RIFF");
  view.setUint32(4, 36 + samples.length * 2, true);
  write(8, "WAVE");
  write(12, "fmt ");
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true);
  view.setUint16(22, 1, true);
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, sampleRate * 2, true);
  view.setUint16(32, 2, true);
  view.setUint16(34, 16, true);
  write(36, "data");
  view.setUint32(40, samples.length * 2, true);
  let offset = 44;
  for (const sample of samples) {
    const clamped = Math.max(-1, Math.min(1, sample));
    view.setInt16(offset, clamped < 0 ? clamped * 0x8000 : clamped * 0x7fff, true);
    offset += 2;
  }
  return new Blob([view], { type: "audio/wav" });
}

export async function startLiveVoice(options: LiveVoiceOptions): Promise<LiveVoice> {
  if (
    typeof navigator === "undefined" ||
    typeof navigator.mediaDevices?.getUserMedia !== "function" ||
    typeof AudioContext === "undefined"
  ) {
    throw new Error(assistantText.voiceUnsupported);
  }

  const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
  const context = new AudioContext();
  const source = context.createMediaStreamSource(stream);
  const processor = context.createScriptProcessor(4096, 1, 1);
  const sampleRate = context.sampleRate;
  void context.resume().catch(() => undefined);
  const startedAt = Date.now();
  let buffered: Float32Array[] = [];
  let text = "";
  let levelValue = 0;
  let released = false;
  let queue: Promise<void> = Promise.resolve();

  processor.onaudioprocess = (event) => {
    const frame = event.inputBuffer.getChannelData(0);
    const copy = new Float32Array(frame.length);
    copy.set(frame);
    buffered.push(copy);
    let sum = 0;
    for (const value of frame) sum += value * value;
    levelValue = Math.sqrt(sum / frame.length);
  };
  source.connect(processor);
  processor.connect(context.destination);

  const transcribeChunk = async (blob: Blob) => {
    try {
      const partial = (await options.transcribe(blob)).trim();
      if (partial && !released) {
        text = `${text} ${partial}`.trim();
        options.onPartial(text);
      }
    } catch {
      // Keep recording, but never lose a chunk silently: the view shows what happened.
      options.onChunkError?.();
    }
  };

  const flush = () => {
    if (released || buffered.length === 0) return queue;
    const samples = mergeSamples(buffered);
    buffered = [];
    const milliseconds = (samples.length / sampleRate) * 1000;
    if (milliseconds < (options.minChunkMs ?? 600)) return queue;
    const blob = encodeWav(samples, sampleRate);
    queue = queue.then(() => transcribeChunk(blob));
    return queue;
  };

  const timer = window.setInterval(() => void flush(), options.intervalMs ?? 1_500);

  const release = () => {
    if (released) return;
    released = true;
    window.clearInterval(timer);
    try {
      processor.disconnect();
      source.disconnect();
    } catch {
      // Already detached; nothing to undo.
    }
    for (const track of stream.getTracks()) track.stop();
    void context.close().catch(() => undefined);
  };

  return {
    async stop() {
      await flush();
      await queue;
      release();
      return text.trim();
    },
    cancel() {
      release();
    },
    level() {
      return levelValue;
    },
    elapsedMs() {
      return Date.now() - startedAt;
    },
  };
}
