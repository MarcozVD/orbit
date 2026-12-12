/**
 * Voice input pieces that can run without a browser (T25): the recorder state machine, the
 * Spanish error mapping, the silence rule and the transcript request. The MediaRecorder itself is
 * exercised by hand in the app; audio never leaves memory.
 */
import assert from "node:assert/strict";
import { test } from "node:test";

import { assistantText } from "./messages.ts";
import { encodeWav, mergeSamples, startLiveVoice } from "./voiceLive.ts";
import {
  isVoiceSupported,
  levelPercent,
  mapVoiceError,
  nextVoiceState,
  shouldStopForSilence,
  transcribeRecording,
  voiceDelivery,
} from "./voice.ts";

test("the recorder only moves through its three states", () => {
  assert.equal(nextVoiceState("idle", "start"), "recording");
  assert.equal(nextVoiceState("recording", "stop"), "transcribing");
  assert.equal(nextVoiceState("transcribing", "done"), "idle");
  assert.equal(nextVoiceState("transcribing", "fail"), "idle");
  assert.equal(nextVoiceState("recording", "cancel"), "idle");
  assert.equal(nextVoiceState("idle", "stop"), "idle", "stopping twice does nothing");
  assert.equal(nextVoiceState("idle", "done"), "idle");
});

test("dictation and conversation never step on each other (T41)", () => {
  assert.equal(voiceDelivery("dictate", "partial"), "fill");
  assert.equal(voiceDelivery("dictate", "final"), "fill", "dictation never sends by itself");
  assert.equal(voiceDelivery("talk", "partial"), "ignore", "the composer stays empty while talking");
  assert.equal(voiceDelivery("talk", "final"), "send");
});

test("microphone failures get a clear Spanish message", () => {
  assert.equal(mapVoiceError({ name: "NotAllowedError" }), assistantText.micDenied);
  assert.equal(mapVoiceError({ name: "PermissionDeniedError" }), assistantText.micDenied);
  assert.equal(mapVoiceError({ name: "NotFoundError" }), assistantText.micMissing);
  assert.equal(mapVoiceError({ name: "TrackStartError" }), assistantText.micBusy);
  assert.equal(mapVoiceError(new Error("sin red")), "sin red");
  assert.equal(mapVoiceError(undefined), assistantText.transcribeFailed);
});

test("silence only stops after the person spoke", () => {
  assert.equal(shouldStopForSilence(false, 5000, 1600), false);
  assert.equal(shouldStopForSilence(true, 1000, 1600), false);
  assert.equal(shouldStopForSilence(true, 1600, 1600), true);
});

test("the level meter stays inside 0–100", () => {
  assert.equal(levelPercent(0), 0);
  assert.equal(levelPercent(0.5), 50);
  assert.equal(levelPercent(-2), 0);
  assert.equal(levelPercent(4), 100);
  assert.equal(levelPercent(Number.NaN), 0);
});

test("a transcript is trimmed and empty audio is rejected", async () => {
  const transcriber = { transcribe: async () => "  crea una entrega de Cálculo para el viernes  " };
  assert.equal(
    await transcribeRecording(transcriber, new Blob(["audio"], { type: "audio/webm" })),
    "crea una entrega de Cálculo para el viernes",
  );
  await assert.rejects(() => transcribeRecording(transcriber, new Blob([])), /transcribir/);
});

test("no microphone in this runtime is reported as unsupported", () => {
  assert.equal(isVoiceSupported(), false);
});


test("live dictation sends valid WAV chunks", async () => {
  const samples = mergeSamples([new Float32Array([0, 0.5]), new Float32Array([-0.5])]);
  assert.equal(samples.length, 3);
  const blob = encodeWav(samples, 8000);
  assert.equal(blob.type, "audio/wav");
  const bytes = new Uint8Array(await blob.arrayBuffer());
  const ascii = (from, to) => String.fromCharCode(...bytes.slice(from, to));
  assert.equal(ascii(0, 4), "RIFF");
  assert.equal(ascii(8, 12), "WAVE");
  assert.equal(ascii(36, 40), "data");
  assert.equal(bytes.length, 44 + 3 * 2);
});

function microphone(t, resume = async () => {}) {
  const track = { stop: t.mock.fn() };
  const processor = { connect() {}, onaudioprocess: null };
  const close = t.mock.fn(async () => {});
  const globals = {
    navigator: { mediaDevices: { getUserMedia: async () => ({ getTracks: () => [track] }) } },
    window: { setInterval, clearInterval },
    AudioContext: class {
      sampleRate = 8_000;
      createMediaStreamSource() { return { connect() {} }; }
      createScriptProcessor() { return processor; }
      resume = resume;
      close = close;
    },
  };
  for (const [key, value] of Object.entries(globals)) {
    const descriptor = Object.getOwnPropertyDescriptor(globalThis, key);
    Object.defineProperty(globalThis, key, { configurable: true, value });
    t.after(() => {
      if (descriptor) Object.defineProperty(globalThis, key, descriptor);
      else delete globalThis[key];
    });
  }
  return {
    track,
    close,
    frame(samples) {
      processor.onaudioprocess({ inputBuffer: { getChannelData: () => samples } });
    },
  };
}

test("cancel releases tracks when the audio context is still starting", async (t) => {
  const startup = new AbortController();
  const resuming = Promise.withResolvers();
  const mic = microphone(t, () => {
    resuming.resolve();
    return new Promise(() => {});
  });
  const voice = startLiveVoice({
    signal: startup.signal,
    transcribe: () => assert.fail("capture never started"),
    onPartial: () => assert.fail("capture never started"),
  });
  await resuming.promise;
  startup.abort();
  await assert.rejects(voice, { name: "AbortError" });
  assert.equal(mic.track.stop.mock.callCount(), 1);
  assert.equal(mic.close.mock.callCount(), 1);
});

test("stop closes the microphone immediately and waits for the short final chunk", async (t) => {
  const mic = microphone(t);
  const response = Promise.withResolvers();
  const started = Promise.withResolvers();
  const partial = t.mock.fn();
  const voice = await startLiveVoice({
    transcribe: (audio) => { started.resolve(audio); return response.promise; },
    onPartial: partial,
  });
  mic.frame(new Float32Array(1600).fill(0.2));
  const result = voice.stop();
  assert.equal(mic.track.stop.mock.callCount(), 1);
  assert.equal(mic.close.mock.callCount(), 1);
  assert.equal((await started.promise).size, 3244);
  response.resolve("un plazo");
  assert.equal(await result, "un plazo");
  assert.equal(partial.mock.calls[0].arguments[0], "un plazo");
});

test("live capture keeps final speech and drops its trailing silence and silent-only chunks", async (t) => {
  const mic = microphone(t);
  const calls = [];
  const voice = await startLiveVoice({
    transcribe: async (audio) => { calls.push(audio); return "¿Qué tengo hoy? Gracias."; },
    onPartial: () => {},
  });
  mic.frame(new Float32Array(8_000));
  mic.frame(new Float32Array(4_000).fill(0.15));
  mic.frame(new Float32Array(8_000));
  const text = await voice.stop();
  assert.equal(calls.length, 1);
  assert.equal(calls[0].size, 44 + (4_000 + 2 * 1_280) * 2);
  assert.equal(text, "¿Qué tengo hoy? Gracias.");

  const silent = await startLiveVoice({
    transcribe: () => assert.fail("silence was sent to Whisper"),
    onPartial: () => assert.fail("silence became a transcript"),
  });
  mic.frame(new Float32Array(12_800).fill(0.002));
  assert.equal(await silent.stop(), "");
});

test("cancel aborts the active transcription and discards a late response", async (t) => {
  const mic = microphone(t);
  const response = Promise.withResolvers();
  const started = Promise.withResolvers();
  const partial = t.mock.fn();
  const voice = await startLiveVoice({
    transcribe: (_audio, signal) => { started.resolve(signal); return response.promise; },
    onPartial: partial,
  });
  mic.frame(new Float32Array(800).fill(0.2));
  const result = voice.stop();
  const signal = await started.promise;
  voice.cancel();
  assert.equal(signal.aborted, true);
  response.resolve("texto cancelado");
  assert.equal(await result, "");
  assert.equal(partial.mock.callCount(), 0);
  assert.equal(mic.track.stop.mock.callCount(), 1);
});

test("provider errors survive transcription and close the take", async (t) => {
  const mic = microphone(t);
  const exhausted = new Error("Se acabó el cupo de hoy.");
  const onError = t.mock.fn();
  const voice = await startLiveVoice({
    transcribe: async () => { throw exhausted; },
    onPartial: () => assert.fail("failed audio must never be delivered"),
    onError,
  });
  mic.frame(new Float32Array(1600).fill(0.2));
  await assert.rejects(voice.stop(), exhausted);
  assert.equal(onError.mock.calls[0].arguments[0], exhausted);
  assert.equal(mic.track.stop.mock.callCount(), 1);
});

