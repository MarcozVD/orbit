/**
 * Voice input pieces that can run without a browser (T25): the recorder state machine, the
 * Spanish error mapping, the silence rule and the transcript request. The MediaRecorder itself is
 * exercised by hand in the app; audio never leaves memory.
 */
import assert from "node:assert/strict";
import { test } from "node:test";

import { assistantText } from "./messages.ts";
import { encodeWav, mergeSamples } from "./voiceLive.ts";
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

