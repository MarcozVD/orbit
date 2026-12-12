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
  transcribe: (audio: Blob, signal: AbortSignal) => Promise<string>;
  /** Accumulated text after each chunk, for the live preview. */
  onPartial: (text: string) => void;
  /** Ends the take if a chunk fails, so an incomplete command cannot be sent. */
  onError?: (error: unknown) => void;
  signal?: AbortSignal;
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

/** Keep quiet consonants near speech but drop silent tails and silent-only chunks. */
export function trimSpeechSilence(samples: Float32Array, sampleRate: number): Float32Array {
  const frameSize = Math.max(1, Math.round(sampleRate * 0.02));
  const padding = Math.round(sampleRate * 0.16);
  const speechRms = 0.007;
  let first = -1;
  let last = 0;
  for (let start = 0; start < samples.length; start += frameSize) {
    const end = Math.min(start + frameSize, samples.length);
    let energy = 0;
    for (let index = start; index < end; index += 1) energy += samples[index] ** 2;
    if (energy < (end - start) * speechRms ** 2) continue;
    if (first < 0) first = start;
    last = end;
  }
  return first < 0 ? samples.subarray(0, 0) : samples.subarray(Math.max(0, first - padding), last + padding);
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

  options.signal?.throwIfAborted();
  const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
  const stopTracks = () => {
    for (const track of stream.getTracks()) track.stop();
  };
  let context: AudioContext;
  try {
    options.signal?.throwIfAborted();
    context = new AudioContext();
  } catch (error) {
    stopTracks();
    throw error;
  }
  const closeCapture = () => {
    stopTracks();
    void context.close().catch(() => undefined);
  };
  let processor: ScriptProcessorNode;
  try {
    const source = context.createMediaStreamSource(stream);
    processor = context.createScriptProcessor(4096, 1, 1);
    source.connect(processor);
    processor.connect(context.destination);
    await resumeCapture(context, options.signal);
  } catch (error) {
    closeCapture();
    throw error;
  }
  const sampleRate = context.sampleRate;
  const startedAt = Date.now();
  const controller = new AbortController();
  let buffered: Float32Array[] = [];
  let text = "";
  let levelValue = 0;
  let released = false;
  let failure: { error: unknown } | undefined;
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
  const transcribeChunk = async (blob: Blob) => {
    if (controller.signal.aborted) return;
    try {
      const partial = (await options.transcribe(blob, controller.signal)).trim();
      if (partial && !controller.signal.aborted) {
        text = `${text} ${partial}`.trim();
        options.onPartial(text);
      }
    } catch (error) {
      if (controller.signal.aborted) return;
      failure = { error };
      release();
      controller.abort();
      options.onError?.(error);
    }
  };

  const flush = (final = false) => {
    if (released || buffered.length === 0) return queue;
    const samples = mergeSamples(buffered);
    const milliseconds = (samples.length / sampleRate) * 1000;
    if (!final && milliseconds < (options.minChunkMs ?? 600)) return queue;
    buffered = [];
    const speech = trimSpeechSilence(samples, sampleRate);
    if (speech.length === 0) return queue;
    const blob = encodeWav(speech, sampleRate);
    queue = queue.then(() => transcribeChunk(blob));
    return queue;
  };

  const timer = window.setInterval(() => void flush(), options.intervalMs ?? 1_500);

  const release = () => {
    if (released) return;
    released = true;
    window.clearInterval(timer);
    processor.onaudioprocess = null;
    buffered = [];
    closeCapture();
  };

  return {
    async stop() {
      flush(true);
      release();
      await queue;
      if (failure) throw failure.error;
      return controller.signal.aborted ? "" : text.trim();
    },
    cancel() {
      release();
      controller.abort();
    },
    level() {
      return levelValue;
    },
    elapsedMs() {
      return Date.now() - startedAt;
    },
  };
}

async function resumeCapture(context: AudioContext, signal?: AbortSignal): Promise<void> {
  signal?.throwIfAborted();
  let timeout: ReturnType<typeof setTimeout> | undefined;
  let onAbort: (() => void) | undefined;
  try {
    await Promise.race([
      context.resume(),
      new Promise<never>((_, reject) => {
        onAbort = () => reject(signal?.reason);
        signal?.addEventListener("abort", onAbort, { once: true });
        timeout = setTimeout(() => reject(new Error(assistantText.micStartFailed)), 5_000);
      }),
    ]);
  } finally {
    clearTimeout(timeout);
    if (onAbort) signal?.removeEventListener("abort", onAbort);
  }
}
