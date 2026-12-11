/**
 * Public surface of the assistant module for the app.
 *
 * Builder-app imports from here: the hook for the UI, the API client, the provider, the voice
 * helpers and the text. The agent loop and its validation are internal but exported for tests.
 */

export { OrbitApiClient, AssistantApiError } from "./api.ts";
export type {
  AssistantApi,
  CreateItemPayload,
  UpdateItemPayload,
  ListItemsParams,
  ProjectSummary,
  ItemSummary,
  OrbitApiClientOptions,
} from "./api.ts";

export { OrbitChatProvider } from "./provider.ts";
export type { ChatTransport } from "./provider.ts";

export { runAssistant, summarize } from "./loop.ts";
export type { RunAssistantOptions } from "./loop.ts";

export { useAssistantRun } from "./useAssistantRun.ts";
export type {
  AssistantStatus,
  AssistantRunState,
  UseAssistantRunOptions,
} from "./useAssistantRun.ts";

export {
  ASSISTANT_TOOLS,
  findTool,
  selectTools,
  toolDefinitions,
  formatLocalDate,
} from "./tools.ts";
export type { AssistantTool, ToolContext, ToolSelectionOptions } from "./tools.ts";
export {
  estimateTokens,
  messagesTokens,
  requestTokens,
  toolsTokens,
  MAX_STEP3_RUN_TOKENS,
  MAX_STEP3_TURN_TOKENS,
} from "./budget.ts";

export { WorkflowsModule } from "./WorkflowsModule.tsx";
export { createWorkflowStore, workflowsKey } from "./workflows/store.ts";
export type { WorkflowStore } from "./workflows/store.ts";
export { executeWorkflow } from "./workflows/execute.ts";
export { planWorkflow, createIntent } from "./workflows/plan.ts";
export {
  fillVariables,
  missingVariables,
  parseDraft,
  savedSteps,
  toWorkflow,
  variablesIn,
  validateSteps,
  workflowDraftSchema,
  workflowSchema,
} from "./workflows/model.ts";
export type { Workflow, WorkflowDraft, WorkflowStep } from "./workflows/model.ts";

export { buildSystemPrompt } from "./prompts.ts";
export { assistantText } from "./messages.ts";

export {
  isVoiceSupported,
  startRecording,
  transcribeRecording,
  voiceDelivery,
} from "./voice.ts";
export type {
  VoiceDelivery,
  VoiceEvent,
  VoiceMode,
  VoiceRecorder,
  Transcriber,
  VoiceState,
} from "./voice.ts";
export { useVoiceInput } from "./useVoiceInput.ts";
export type { VoiceInput, VoiceTranscript } from "./useVoiceInput.ts";

export { resolveLocalNavigation } from "./localNavigation.ts";
export type { LocalNavigation, LocalNavigationContext } from "./localNavigation.ts";
export {
  createRateLimitedProvider,
  freshTokens,
  isRetryable,
  retryDelayMs,
  GROQ_FREE_LIMITS,
} from "./rateLimit.ts";
export type { RateLimitInfo, RateLimitOptions, WaitReason } from "./rateLimit.ts";

export { lastNavigation, requestNavigation, subscribeNavigation } from "./navigation.ts";
export type { AssistantNavigation } from "./navigation.ts";
export { allowedWindows, dayKey, localDay, nextChunk, planWork } from "./planning.ts";
export type { BusyInterval, PlanCommitment, PlanInput, PlanResult, PlannedBlock, QuietHours, UnscheduledCommitment } from "./planning.ts";
export { encodeWav, mergeSamples, startLiveVoice } from "./voiceLive.ts";
export type { LiveVoice, LiveVoiceOptions } from "./voiceLive.ts";

export type {
  AssistantArtifacts,
  AssistantRunResult,
  AssistantStep,
  ChatMessage,
  ChatProvider,
  StepStatus,
  ToolDefinition,
} from "./types.ts";
