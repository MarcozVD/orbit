import { useCallback, useEffect, useMemo, useRef, useState } from "react";

import { useAssistantRun, type UseAssistantRunOptions } from "../assistant/useAssistantRun.ts";
import { useVoiceInput } from "../assistant/useVoiceInput.ts";
import type { Transcriber } from "../assistant/voice.ts";
import {
  appendTurn, clearConversation, conversationContext, mergeConversation, readConversation,
  type ConversationTurn, type TurnSource,
} from "./conversation.ts";
import { speakLocally, spokenReply } from "./speech.ts";

type PendingTurn = Omit<ConversationTurn, "answer" | "outcome">;
type ConversationOptions = UseAssistantRunOptions & {
  transcriber: Transcriber;
  voiceEnabled: boolean;
};

/** One owner for model history, live dictation, voice turns and playback across chat surfaces. */
export function useAssistantConversation(options: ConversationOptions) {
  const profileId = options.profileId ?? "";
  const storage = options.storage ?? window.localStorage;
  const [turns, setTurns] = useState(() => readConversation(storage, profileId));
  const history = useRef(turns);
  const [persistenceError, setPersistenceError] = useState(false);
  const [active, setActive] = useState<PendingTurn | null>(null);
  const turn = useRef<PendingTurn | null>(null);
  const [settled, setSettled] = useState<string | null>(null);
  const [speechError, setSpeechError] = useState<string | null>(null);
  const [speaking, setSpeaking] = useState(false);
  const playback = useRef<AbortController | null>(null);
  const handledTranscript = useRef(0);
  const previousProfile = useRef(profileId);
  const captureProfile = useRef<string | null>(null);

  const baseProvider = options.provider;
  const provider = useMemo<UseAssistantRunOptions["provider"]>(() => ({
    chat(input, signal) {
      signal?.throwIfAborted();
      const current = turn.current;
      const [system, request] = input.messages;
      if (!current || system?.role !== "system" || request?.role !== "user" || request.content !== current.prompt) {
        return baseProvider.chat(input, signal);
      }
      return baseProvider.chat({
        ...input,
        messages: [system, ...conversationContext(history.current, current.profileId), ...input.messages.slice(1)],
      }, signal);
    },
  }), [baseProvider]);
  const run = useAssistantRun({ ...options, provider });
  const voice = useVoiceInput({ transcriber: options.transcriber, enabled: options.voiceEnabled });

  const finish = useCallback((current: PendingTurn, outcome: ConversationTurn["outcome"], answer: string) => {
    if (turn.current !== current) return false;
    turn.current = null;
    const saved = appendTurn(storage, history.current, { ...current, outcome, answer });
    history.current = saved.turns;
    setTurns(saved.turns);
    setPersistenceError(!saved.saved);
    setActive(null);
    setSettled(null);
    return true;
  }, [storage]);

  const stopSpeech = useCallback(() => {
    playback.current?.abort();
    playback.current = null;
    setSpeaking(false);
  }, []);

  const submit = useCallback(async (prompt: string, source: TurnSource = "text"): Promise<boolean> => {
    const text = prompt.trim();
    if (!text || !profileId || previousProfile.current !== profileId || turn.current || playback.current
      || (source === "text" && voice.mode)) return false;
    const current = { id: crypto.randomUUID(), profileId, source, prompt: text };
    turn.current = current;
    setActive(current);
    try {
      await run.run(text);
      if (turn.current === current) setSettled(current.id);
    } catch {
      finish(current, "failed", "No pude completar la solicitud.");
    }
    return true;
  }, [finish, profileId, run.run, voice.mode]);

  useEffect(() => {
    if (!active || active.profileId !== profileId || settled !== active.id
      || (run.status !== "done" && run.status !== "error")) return;
    const outcome = run.status === "done" ? "answered" : "failed";
    const answer = outcome === "answered" ? run.answer : "No pude completar la solicitud.";
    if (!finish(active, outcome, answer) || active.source !== "talk") return;
    const controller = new AbortController();
    playback.current = controller;
    setSpeechError(null);
    setSpeaking(true);
    void speakLocally(spokenReply(outcome, run.artifacts), controller.signal)
      .catch((error: unknown) => {
        if (!controller.signal.aborted) {
          setSpeechError(error instanceof Error ? error.message : "No se pudo reproducir la voz del asistente.");
        }
      })
      .finally(() => {
        if (playback.current !== controller) return;
        playback.current = null;
        setSpeaking(false);
      });
  }, [active, finish, profileId, run.answer, run.artifacts, run.status, settled]);

  const cancel = useCallback(() => {
    captureProfile.current = null;
    voice.cancel();
    stopSpeech();
    run.cancel();
    const current = turn.current;
    if (current) finish(current, "interrupted", "Solicitud interrumpida.");
  }, [finish, run.cancel, stopSpeech, voice.cancel]);

  useEffect(() => {
    if (previousProfile.current === profileId) return;
    previousProfile.current = profileId;
    cancel();
    run.reset();
    history.current = mergeConversation(readConversation(storage, profileId), history.current);
    setTurns(history.current);
  }, [cancel, profileId, run.reset, storage]);

  useEffect(() => {
    const transcript = voice.transcript;
    if (transcript?.mode !== "talk" || transcript.nonce <= handledTranscript.current) return;
    handledTranscript.current = transcript.nonce;
    if (voice.mode === "talk" && captureProfile.current === profileId) void submit(transcript.text, "talk");
  }, [profileId, submit, voice.mode, voice.transcript]);

  useEffect(() => () => {
    playback.current?.abort();
    run.cancel();
    turn.current = null;
  }, [run.cancel]);

  const start = useCallback((mode: "dictate" | "talk") => {
    if (!profileId || previousProfile.current !== profileId || turn.current || playback.current) return;
    captureProfile.current = profileId;
    setSpeechError(null);
    voice.start(mode);
  }, [profileId, voice.start]);

  const clearHistory = useCallback((): boolean => {
    if (!profileId) return false;
    cancel();
    run.reset();
    try {
      clearConversation(storage, profileId);
    } catch {
      setPersistenceError(true);
      return false;
    }
    history.current = history.current.filter((entry) => entry.profileId !== profileId);
    setTurns(history.current);
    setPersistenceError(false);
    return true;
  }, [cancel, profileId, run.reset, storage]);

  return {
    status: run.status,
    steps: run.steps,
    answer: run.answer,
    error: run.error,
    artifacts: run.artifacts,
    waiting: run.waiting,
    turns,
    active,
    submit,
    cancel,
    clearHistory,
    speaking,
    speechError,
    persistenceError,
    voice: { ...voice, start, cancel, transcript: voice.transcript?.mode === "dictate" ? voice.transcript : null },
  };
}
