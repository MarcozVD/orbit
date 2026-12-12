import { useCallback, useEffect, useMemo, useRef, useState } from "react";

import { useAssistantRun, type UseAssistantRunOptions } from "../assistant/useAssistantRun.ts";
import { useVoiceInput } from "../assistant/useVoiceInput.ts";
import type { Transcriber } from "../assistant/voice.ts";
import {
  appendTurn, clearConversation, conversationContext, mergeConversation, readConversation,
  type ConversationTurn, type TurnSource,
} from "./conversation.ts";
import { AGENT_DATA_NOTICE, type AgentRequest, type AgentResult } from "./agent-client.ts";
import {
  applyAgentActions, DEFAULT_DOCUMENT_INSTRUCTION, prepareAgentActions,
  type AgentActionOutcome, type AgentProposalEdit,
} from "./agent-proposals.ts";
import {
  classifyAssistantIntent, exceedsCharacters, INTENT_QUESTION, LARGE_DOCUMENT_TEXT, MAX_ASSISTANT_TEXT,
  readAssistantAttachment, readIntentChoice, TEXT_TOO_LONG,
  type AssistantIntentChoice, type AssistantRoutingNotice,
} from "./assistant-intent.ts";
import { useAgentRun } from "./use-agent-run.ts";
import { useAgentVoice } from "./use-agent-voice.ts";
import type { AssistantArtifacts, AssistantStep } from "../assistant/types.ts";

type PendingTurn = Omit<ConversationTurn, "answer" | "outcome">;
type PendingIntent = { text: string; source: TurnSource };

const DOCUMENT_PROGRESS = {
  conversador: "Estoy revisando tu pedido…",
  lector: "Estoy leyendo el texto…",
  sintetizador: "Estoy reuniendo lo más importante…",
  clasificador: "Estoy organizando lo que encontré…",
  planificador: "Estoy preparando sugerencias…",
};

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
  const playback = useAgentVoice();
  const handledTranscript = useRef(0);
  const previousProfile = useRef(profileId);
  const captureProfile = useRef<string | null>(null);
  const agent = useAgentRun();
  const [agentSelected, setAgentSelected] = useState(false);
  const [documentRun, setDocumentRun] = useState<{ profileId: string; words: number; discarded: boolean } | null>(null);
  const failedDocument = useRef<Extract<AgentRequest, { kind: "document" }> | null>(null);
  const [routing, setRouting] = useState<AssistantRoutingNotice | null>(null);
  const pendingIntent = useRef<PendingIntent | null>(null);
  const attachment = useRef<symbol | null>(null);
  const [proposal, setProposal] = useState<AgentResult | null>(null);
  const pendingProposal = useRef<{ profileId: string; result: AgentResult } | null>(null);
  const appliedIndexes = useRef<number[]>([]);
  const application = useRef<AbortController | null>(null);
  const [applying, setApplying] = useState(false);
  const [actionOutcomes, setActionOutcomes] = useState<AgentActionOutcome[]>([]);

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

  const discard = useCallback(() => {
    pendingProposal.current = null;
    setProposal(null);
  }, []);

  const clearRouting = useCallback(() => {
    pendingIntent.current = null;
    setRouting(null);
  }, []);

  const documentNoticeText = useRef(AGENT_DATA_NOTICE);
  const notice = useCallback((message: string) => {
    pendingIntent.current = null;
    setRouting({ kind: "notice", message });
    return true;
  }, []);

  const canSubmit = useCallback((source: TurnSource) => Boolean(profileId)
    && previousProfile.current === profileId && !turn.current && !application.current && !attachment.current
    && !playback.isPlaying() && (source !== "text" || !voice.mode),
  [playback.isPlaying, profileId, voice.mode]);

  const submitTurn = useCallback(async (
    prompt: string,
    source: TurnSource,
    request?: AgentRequest,
  ): Promise<boolean> => {
    const text = prompt.trim();
    if (!text || !canSubmit(source)) return false;
    if (!request && pendingProposal.current && /^(?:s[ií]|ok|confirmar?|hazlo|aplicar?|aceptar?)[!. ]*$/i.test(text)) {
      return false;
    }
    discard();
    setActionOutcomes([]);
    clearRouting();
    setAgentSelected(Boolean(request));
    const current: PendingTurn = {
      id: crypto.randomUUID(), profileId, source, prompt: text,
      ...(request?.kind === "document" ? { document: true } : {}),
    };
    turn.current = current;
    setActive(current);
    failedDocument.current = null;
    if (request?.kind === "document") {
      setDocumentRun({ profileId, words: request.document.split(/\s+/).length, discarded: false });
    } else {
      setDocumentRun(null);
    }
    try {
      if (request) {
        const result = await agent.run(request);
        if (turn.current === current && !result && request.kind === "document") failedDocument.current = request;
        if (turn.current === current && result && result.actions.length > 0) {
          appliedIndexes.current = [];
          pendingProposal.current = { profileId, result };
          setProposal(result);
        }
      } else {
        await run.run(text);
      }
      if (turn.current === current) setSettled(current.id);
    } catch {
      finish(current, "failed", "No pude completar la solicitud.");
    }
    return true;
  }, [agent.run, canSubmit, clearRouting, discard, finish, profileId, run.run]);

  const runDocument = useCallback((
    document: string,
    instruction?: string,
    source: TurnSource = "text",
  ): Promise<boolean> => {
    if (!canSubmit(source)) return Promise.resolve(false);
    const text = document.trim();
    const task = instruction?.trim() || undefined;
    if (!text) return Promise.resolve(notice("Pega el texto que quieres que lea."));
    if (exceedsCharacters(text, MAX_ASSISTANT_TEXT)) return Promise.resolve(notice(TEXT_TOO_LONG));
    if (task && exceedsCharacters(task, 500)) return Promise.resolve(notice("Acorta el pedido a 500 caracteres."));
    // T78: no browser dialog. The privacy note (and the "long text" hint) is a quiet line in the
    // chat while this document turn runs (`agent.documentNotice`).
    documentNoticeText.current = exceedsCharacters(text, LARGE_DOCUMENT_TEXT)
      ? `El texto es largo y revisarlo puede tardar más. ${AGENT_DATA_NOTICE}`
      : AGENT_DATA_NOTICE;
    return submitTurn(task ?? DEFAULT_DOCUMENT_INSTRUCTION, source, {
      kind: "document", profile: options.profileKind ?? "personal", document: text,
      ...(task ? { instruction: task } : {}),
    });
  }, [canSubmit, notice, options.profileKind, submitTurn]);

  const retryDocument = useCallback(() => {
    const request = failedDocument.current;
    return request ? runDocument(request.document, request.instruction) : Promise.resolve(false);
  }, [runDocument]);

  const discardDocument = useCallback(() => {
    discard();
    setDocumentRun((current) => current?.profileId === profileId ? { ...current, discarded: true } : current);
  }, [discard, profileId]);

  const resetDocument = useCallback(() => {
    if (turn.current?.document || application.current) return;
    discard();
    failedDocument.current = null;
    setDocumentRun(null);
    agent.reset();
  }, [agent.reset, discard]);

  const chatAgent = useCallback((message: string, source: TurnSource = "text") =>
    submitTurn(message, source, { kind: "chat", profile: options.profileKind ?? "personal", message }),
  [options.profileKind, submitTurn]);

  const resolveIntent = useCallback(async (choice: AssistantIntentChoice, source?: TurnSource): Promise<boolean> => {
    const pending = pendingIntent.current;
    if (!pending) return false;
    const turnSource = source ?? pending.source;
    if (!canSubmit(turnSource)) return false;
    return choice === "document" ? runDocument(pending.text, undefined, turnSource) : submitTurn(pending.text, turnSource);
  }, [canSubmit, runDocument, submitTurn]);

  const submit = useCallback(async (prompt: string, source: TurnSource = "text", pasted = false): Promise<boolean> => {
    if (!canSubmit(source) || !prompt.trim()) return false;
    const choice = pendingIntent.current && readIntentChoice(prompt);
    if (choice) return resolveIntent(choice, source);
    const intent = classifyAssistantIntent(prompt, source === "talk" ? "talk" : pasted ? "paste" : "text");
    switch (intent.kind) {
      case "chat": return submitTurn(prompt, source);
      case "document": return runDocument(intent.document, intent.instruction, source);
      case "too-long": return notice(TEXT_TOO_LONG);
      case "missing-document": return notice("Pega el documento después del pedido, separado por dos puntos o un salto de línea.");
      case "clarification":
        pendingIntent.current = { text: prompt, source };
        setRouting({ kind: "clarification", message: INTENT_QUESTION });
        return true;
    }
  }, [canSubmit, notice, resolveIntent, runDocument, submitTurn]);

  const submitAttachment = useCallback(async (file: File, instruction?: string): Promise<boolean> => {
    if (!canSubmit("text")) return false;
    const reading = Symbol();
    attachment.current = reading;
    const content = await readAssistantAttachment(file).catch((error: unknown) =>
      error instanceof Error ? error : new Error("No pude leer el archivo."));
    if (attachment.current !== reading) return false;
    attachment.current = null;
    if (previousProfile.current !== profileId) return false;
    if (content instanceof Error) return notice(content.message);
    return runDocument(content, instruction);
  }, [canSubmit, notice, profileId, runDocument]);

  const confirmAgentActions = useCallback(async (
    requestId: string,
    selection: readonly AgentProposalEdit[],
  ): Promise<AgentActionOutcome[]> => {
    const pending = pendingProposal.current;
    if (!pending || pending.profileId !== profileId || pending.result.request_id !== requestId
      || previousProfile.current !== profileId || application.current || turn.current || attachment.current) {
      throw new Error("La propuesta ya no está disponible.");
    }
    // What was already created for this proposal is never sent again (T56: retry only what failed).
    const applied = new Set(appliedIndexes.current);
    const fresh = selection.filter((edit) => !applied.has(edit.index));
    if (fresh.length === 0) throw new Error("Eso ya se creó.");
    const actions = prepareAgentActions(pending.result.actions, fresh, {
      spaces: options.spaces ?? [], projects: options.projects ?? [], ruleIds: options.ruleIds ?? [],
    });
    const controller = new AbortController();
    application.current = controller;
    setApplying(true);
    try {
      const outcomes = await applyAgentActions(actions, options.api, options.now ?? (() => new Date()), controller.signal);
      for (const outcome of outcomes) if (outcome.status === "applied") appliedIndexes.current.push(outcome.index);
      if (previousProfile.current === profileId) {
        setActionOutcomes((previous) => [...previous.filter((old) => !outcomes.some((o) => o.index === old.index)), ...outcomes]);
      }
      // Everything chosen went through: the proposal is settled. Otherwise it stays open so the
      // person can retry only what failed, without duplicating what was created.
      if (outcomes.every((outcome) => outcome.status === "applied")) discard();
      return outcomes;
    } finally {
      application.current = null;
      setApplying(false);
    }
  }, [discard, options.api, options.now, options.projects, options.ruleIds, options.spaces, profileId]);

  const status = agentSelected ? (agent.status === "cancelled" ? "idle" : agent.status) : run.status;
  const answer = routing?.message ?? (agentSelected ? agent.result?.result.respuesta ?? "" : run.answer);
  const error = agentSelected ? agent.error : run.error;
  const agentSteps = useMemo<AssistantStep[]>(() => agent.steps.map((step) => ({
    id: `agent-${step.step}`,
    label: `${step.agent[0]?.toUpperCase() ?? ""}${step.agent.slice(1)}`,
    tool: null,
    input: null,
    result: step.summary,
    status: step.status === "done" ? "ok" : step.status,
  })), [agent.steps]);
  const emptyArtifacts = useMemo<AssistantArtifacts>(() => ({}), []);
  const artifacts = agentSelected ? emptyArtifacts : run.artifacts;
  const currentDocumentStep = agent.steps.at(-1);
  const documentNotice = active?.document ? documentNoticeText.current : null;
  const documentProgress = active?.document && agent.status === "running"
    ? DOCUMENT_PROGRESS[currentDocumentStep?.agent ?? "lector"]
    : null;

  useEffect(() => {
    if (!active || active.profileId !== profileId || settled !== active.id
      || (status !== "done" && status !== "error")) return;
    const outcome = status === "done" ? "answered" : "failed";
    const reply = outcome === "answered" ? answer : "No pude completar la solicitud.";
    if (!finish(active, outcome, reply) || active.source !== "talk") return;
    // D98: the voice reads the real answer; for a document, the summary the assistant wrote.
    const spoken = outcome === "answered" ? answer : (error ?? "");
    playback.speak(outcome, spoken, artifacts, agentSelected ? agent.result?.actions.length : undefined);
  }, [active, agent.result, agentSelected, answer, artifacts, error, finish, playback.speak, profileId, settled, status]);

  const cancel = useCallback(() => {
    captureProfile.current = null;
    attachment.current = null;
    failedDocument.current = null;
    clearRouting();
    voice.cancel();
    playback.cancel();
    run.cancel();
    agent.cancel();
    discard();
    application.current?.abort();
    const current = turn.current;
    if (current) finish(current, "interrupted", "Solicitud interrumpida.");
  }, [agent.cancel, clearRouting, discard, finish, playback.cancel, run.cancel, voice.cancel]);

  useEffect(() => {
    if (previousProfile.current === profileId) return;
    previousProfile.current = profileId;
    cancel();
    run.reset();
    agent.reset();
    setDocumentRun(null);
    setAgentSelected(false);
    setActionOutcomes([]);
    history.current = mergeConversation(readConversation(storage, profileId), history.current);
    setTurns(history.current);
  }, [agent.reset, cancel, profileId, run.reset, storage]);

  useEffect(() => {
    const transcript = voice.transcript;
    if (transcript?.mode !== "talk" || transcript.nonce <= handledTranscript.current) return;
    handledTranscript.current = transcript.nonce;
    if (voice.mode === "talk" && captureProfile.current === profileId) void submit(transcript.text, "talk");
  }, [profileId, submit, voice.mode, voice.transcript]);

  useEffect(() => () => {
    attachment.current = null;
    application.current?.abort();
    run.cancel();
    turn.current = null;
  }, [run.cancel]);

  const start = useCallback((mode: "dictate" | "talk") => {
    if (!profileId || previousProfile.current !== profileId || turn.current || attachment.current || playback.isPlaying()) return;
    captureProfile.current = profileId;
    playback.clearError();
    voice.start(mode);
  }, [playback.clearError, playback.isPlaying, profileId, voice.start]);

  const clearHistory = useCallback((): boolean => {
    if (!profileId) return false;
    cancel();
    run.reset();
    agent.reset();
    setDocumentRun(null);
    setAgentSelected(false);
    setActionOutcomes([]);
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
  }, [agent.reset, cancel, profileId, run.reset, storage]);

  // The existing thread renders assistant text only for an active turn. Show local routing
  // prompts there without starting a model turn or adding the supplied text to history.
  const routingTurn: PendingTurn | null = routing && previousProfile.current === profileId
    ? { id: `routing-${profileId}`, profileId, prompt: "Texto enviado", source: "text" }
    : null;

  return {
    status: routingTurn ? "idle" as const : status,
    steps: routingTurn ? [] : agentSelected ? agentSteps : run.steps,
    answer,
    error: routingTurn ? null : error,
    artifacts,
    waiting: routingTurn || agentSelected ? null : run.waiting,
    turns,
    active: active ?? routingTurn,
    submit,
    submitAttachment,
    routing,
    resolveIntent,
    dismissRouting: clearRouting,
    cancel,
    clearHistory,
    speaking: playback.speaking,
    speechError: playback.error,
    persistenceError,
    agent: {
      ...agent, runDocument, chatAgent, documentProgress, documentNotice, proposal, confirm: confirmAgentActions, discard, applying, actionOutcomes,
      documentRun: documentRun?.profileId === profileId ? documentRun : null,
      retryDocument, discardDocument, resetDocument,
    },
    voice: { ...voice, start, cancel, transcript: voice.transcript?.mode === "dictate" ? voice.transcript : null },
  };
}
