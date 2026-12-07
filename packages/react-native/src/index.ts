/// <reference types="@assistant-ui/core/react" preserve="true" />

// Re-export core types
export type {
  // Message types
  ThreadMessage,
  ThreadUserMessage,
  ThreadAssistantMessage,
  ThreadSystemMessage,
  MessageStatus,
  MessageRole,
  ThreadMessageLike,
  AppendMessage,
  RunConfig,
  // Message parts
  TextMessagePart,
  ReasoningMessagePart,
  SourceMessagePart,
  RespondToToolApprovalOptions,
  ToolApprovalDisplay,
  ToolApprovalOption,
  ToolApprovalOptionKind,
  ToolApprovalAnswer,
  ToolApprovalQuestion,
  ToolApprovalQuestionOption,
  ToolApprovalResponse,
  ToolCallMessagePart,
  ToolCallMessagePartStatus,
  MessagePartTiming,
  ToolCallTiming,
  ToolModelContentPart,
  ImageMessagePart,
  FileMessagePart,
  DataMessagePart,
  Unstable_AudioMessagePart,
  ThreadUserMessagePart,
  ThreadAssistantMessagePart,
  // Runtime types
  AssistantRuntime,
  ThreadRuntime,
  ThreadRuntimeState,
  MessageRuntime,
  MessageRuntimeState,
  ThreadComposerRuntime,
  EditComposerRuntime,
  ComposerRuntime,
  ComposerRuntimeState,
  ComposerTextOrigin,
  ThreadListRuntime,
  ThreadListItemRuntime,
  ThreadListItemRuntimeState,
  // Runtime core types
  ChatModelAdapter,
  ChatModelRunOptions,
  ChatModelRunResult,
  RuntimeCapabilities,
  // Attachment types
  Attachment,
  PendingAttachment,
  CompleteAttachment,
  CreateAttachment,
  AttachmentRuntime,
  AttachmentRuntimeState,
  // Adapter types
  AttachmentAdapter,
  ThreadHistoryAdapter,
  FeedbackAdapter,
  RealtimeVoiceAdapter,
  VoiceSessionControls,
  VoiceSessionHelpers,
  SuggestionAdapter,
  SuggestionAdapterGenerateOptions,
  CreateSuggestionAdapterOptions,
  // Other
  Unsubscribe,
} from "@assistant-ui/core";

// Re-export core remote thread list types
export type {
  RemoteThreadListAdapter,
  RemoteThreadListOptions,
  RemoteThreadListProviderComponent,
} from "@assistant-ui/core";
export { InMemoryThreadListAdapter } from "@assistant-ui/core";
export {
  createVoiceSession,
  toolApprovalAcceptsText,
} from "@assistant-ui/core";
export { fromThreadMessageLike, generateId } from "@assistant-ui/core";
export { createSuggestionAdapter } from "@assistant-ui/core";

// Attachment adapter implementations
export {
  SimpleImageAttachmentAdapter,
  SimpleTextAttachmentAdapter,
  CompositeAttachmentAdapter,
} from "@assistant-ui/core";

// Re-export store scope state types
export type {
  ThreadState,
  ThreadsState,
  MessageState,
  ComposerState,
  AttachmentState,
  ThreadListItemState,
  QueueItemState,
  TaskState,
} from "@assistant-ui/core/store";

// Store hooks and components
export {
  useAui,
  useAuiState,
  useAuiEvent,
  AuiProvider,
  AuiConfig,
  AuiIf,
  type AssistantClient,
  type AssistantState,
  type AssistantEventScope,
  type AssistantEventSelector,
  type AssistantEventName,
  type AssistantEventPayload,
  type AssistantEventCallback,
} from "@assistant-ui/store";

// Context providers and hooks
export { AssistantRuntimeProvider } from "./context/AssistantContext";
export {
  RuntimeAdapterProvider,
  useRuntimeAdapters,
  type RuntimeAdapters,
} from "@assistant-ui/core/react";

// Runtime
export {
  useLocalRuntime,
  type LocalRuntimeOptions,
} from "./runtimes/useLocalRuntime";
export { useRemoteThreadListRuntime } from "./runtimes/useRemoteThreadListRuntime";
export {
  getExternalStoreMessages,
  bindExternalStoreMessage,
  pickExternalStoreSharedOptions,
  createMessageQueue,
  MessageNotSentError,
  isMessageNotSentError,
  type ExternalStoreAdapter,
  type ExternalStoreMessageConverter,
  type ExternalStoreSharedOptions,
  type ExternalStoreThreadListAdapter,
  type ExternalStoreThreadData,
  type ExternalStoreBranchChange,
  type ExternalThreadQueueAdapter,
  type ExternalThreadBranchAdapter,
  type MessageQueueDriver,
  type MessageQueueController,
} from "@assistant-ui/core";
export {
  useExternalStoreRuntime,
  useExternalStoreSharedOptions,
  useExternalMessageConverter,
  /** @deprecated Experimental since 2025-01-26. Not scheduled for removal; the API may change in any release. */
  convertExternalMessages as unstable_convertExternalMessages,
  /** @deprecated Experimental since 2026-09-15. Not scheduled for removal; the API may change in any release. */
  createExternalMessageConversionCache as unstable_createExternalMessageConversionCache,
  /** @deprecated Experimental since 2025-02-02. Not scheduled for removal; the API may change in any release. */
  createMessageConverter as unstable_createMessageConverter,
  /** @deprecated Experimental since 2026-09-15. Not scheduled for removal; the API may change in any release. */
  type ExternalMessageConversionCache as Unstable_ExternalMessageConversionCache,
  type JoinStrategy,
} from "@assistant-ui/core/react";

// Primitives
export * as ThreadPrimitive from "./primitives/thread";
export * as ComposerPrimitive from "./primitives/composer";
export * as QueueItemPrimitive from "./primitives/queueItem";
export * as MessagePrimitive from "./primitives/message";
export * as MessagePartPrimitive from "./primitives/messagePart";
export * as ThreadListPrimitive from "./primitives/threadList";
export * as ActionBarPrimitive from "./primitives/actionBar";
export * as BranchPickerPrimitive from "./primitives/branchPicker";
export * as AttachmentPrimitive from "./primitives/attachment";
export * as ThreadListItemPrimitive from "./primitives/threadListItem";
export * as ChainOfThoughtPrimitive from "./primitives/chainOfThought";
export * as SuggestionPrimitive from "./primitives/suggestion";
export * as ErrorPrimitive from "./primitives/error";

export {
  groupPartByType,
  type GroupByContext,
  type GroupPartType,
} from "@assistant-ui/core/react";
export {
  createThreadRowsSelector,
  type ThreadRow,
  type ThreadRowsOptions,
} from "@assistant-ui/core/react";
export { unstable_useThreadMessageIds } from "@assistant-ui/core/react";
export {
  useThreadReplyState,
  type ThreadReplyState,
} from "@assistant-ui/core/react";

// Re-export shared providers from core/react
export {
  ThreadListItemByIndexProvider,
  ThreadListItemRuntimeProvider,
  ChainOfThoughtByIndicesProvider,
  MessageByIndexProvider,
  MessageAttachmentByIndexProvider,
  ComposerAttachmentByIndexProvider,
  PartByIndexProvider,
  TextMessagePartProvider,
  ChainOfThoughtPartByIndexProvider,
  SuggestionByIndexProvider,
  ReadonlyThreadProvider,
} from "@assistant-ui/core/react";

// Model context, tools & clients (inlined from model-context)
export {
  makeAssistantTool,
  type AssistantTool,
  makeAssistantToolUI,
  type AssistantToolUI,
  makeAssistantDataUI,
  type AssistantDataUI,
  useAssistantTool,
  type AssistantToolProps,
  useAssistantToolUI,
  type AssistantToolUIProps,
  useAssistantDataUI,
  type AssistantDataUIProps,
  useAssistantInstructions,
  useAssistantContext,
  type AssistantContextConfig,
  useInlineRender,
  type Toolkit,
  type ToolDefinition,
  type ToolkitDefinition,
  type ToolkitDefinitionEntry,
  type ToolCallText,
  defineToolkit,
  stubTool,
  externalTool,
  useAuiToolOverrides,
  hitl,
  hitlTool,
  humanTool,
  providerTool,
  type ProviderToolConfig,
  defineMcpToolkit,
  type McpToolkitEntry,
  type McpToolkitDefinition,
  type McpToolkitToolConfig,
  Tools,
  DataRenderers,
  Interactables,
  useAssistantInteractable,
  type AssistantInteractableProps,
  useInteractableState,
  unstable_Interactables,
  unstable_useInteractable,
  type Unstable_InteractableConfig,
  type Unstable_InferInteractableState,
  type Unstable_InteractableVersionInfo,
  unstable_useInteractableState,
  unstable_useInteractableVersions,
  unstable_interactableTool,
  type Unstable_InteractableToolConfig,
  type Unstable_InteractableToolRenderProps,
  type Unstable_InteractableStateSchema,
  type Unstable_InteractablesState,
  type Unstable_InteractableDefinition,
  type Unstable_InteractableRegistration,
  type Unstable_InteractablesMethods,
  type Unstable_InteractablePersistedState,
  type Unstable_InteractablePersistenceAdapter,
  type Unstable_InteractablePersistenceStatus,
  type Unstable_InteractablesClientSchema,
  type Unstable_InteractablesConfig,
  useToolArgsStatus,
  type ToolArgsStatus,
} from "@assistant-ui/core/react";

export type {
  ModelContext,
  ModelContextOptions,
  ModelContextProvider,
  SystemPart,
  LanguageModelConfig,
  LanguageModelV1CallSettings,
} from "@assistant-ui/core";

export { mergeModelContexts } from "@assistant-ui/core";

export {
  unstable_getInteractableSnapshots,
  unstable_formatInteractableSnapshot,
  unstable_getInteractableVersions,
  type Unstable_InteractableSnapshotEntry,
  type Unstable_InteractableVersion,
} from "@assistant-ui/core";

export type { ExportedMessageRepositoryItem } from "@assistant-ui/core";
export { ExportedMessageRepository } from "@assistant-ui/core";

export type { Tool } from "assistant-stream";

export { tool } from "@assistant-ui/core";

export { Suggestions, type SuggestionConfig } from "@assistant-ui/core/store";

export { ModelContextRegistry } from "@assistant-ui/core";
export type {
  ModelContextRegistryToolHandle,
  ModelContextRegistryInstructionHandle,
  ModelContextRegistryProviderHandle,
} from "@assistant-ui/core";

// Client (inlined from client)
export { ModelContext as ModelContextClient } from "@assistant-ui/core/store";
export { ChainOfThoughtClient } from "@assistant-ui/core/store";

// Component types (inlined from types)
export type {
  EmptyMessagePartComponent,
  EmptyMessagePartProps,
  TextMessagePartComponent,
  TextMessagePartProps,
  ReasoningMessagePartComponent,
  ReasoningMessagePartProps,
  ReasoningGroupProps,
  ReasoningGroupComponent,
  SourceMessagePartComponent,
  SourceMessagePartProps,
  ImageMessagePartComponent,
  ImageMessagePartProps,
  FileMessagePartComponent,
  FileMessagePartProps,
  Unstable_AudioMessagePartComponent,
  Unstable_AudioMessagePartProps,
  DataMessagePartComponent,
  DataMessagePartProps,
  ToolCallMessagePartComponent,
  ToolCallMessagePartProps,
} from "@assistant-ui/core/react";

export {
  useVoiceState,
  useVoiceVolume,
  useVoiceControls,
} from "@assistant-ui/core/react";

// Shared surface carried by every distribution (scripts/check-distribution-barrels.mjs)
export type {
  AssistantTransportProtocol,
  EnrichedPartState,
  GenerativeUIComponentRegistry,
  GenerativeUIMessagePartComponent,
  GenerativeUIMessagePartProps,
  GenerativeUIRenderProps,
  McpAppResourceOutput,
  PartState,
  QuoteMessagePartComponent,
  QuoteMessagePartProps,
  TitleGenerationAdapter,
} from "@assistant-ui/core/react";
export {
  CloudFileAttachmentAdapter,
  createSimpleTitleAdapter,
  GenerativeUIRender,
  GenerativeUIRenderError,
  useCloudThreadListAdapter,
  useCloudThreadListRuntime,
} from "@assistant-ui/core/react";
export type {
  ComposerSendOptions,
  ExternalThreadMessage,
  ExternalThreadProps,
  InMemoryThreadListProps,
  QueueItemMethods,
  RemoteThreadListProps,
  TaskMethods,
} from "@assistant-ui/core/store";
export {
  ExternalThread,
  InMemoryThreadList,
  RemoteThreadList,
  SingleThreadList,
} from "@assistant-ui/core/store";
export type {
  AddToolResultOptions,
  AttachmentStatus,
  ChatModelRunUpdate,
  CreateAppendMessage,
  CreateResumeRunConfig,
  CreateStartRunConfig,
  ComposerSubmission,
  DictationAdapter,
  DictationEnd,
  DictationState,
  EditComposerState,
  GenerativeUIMessagePart,
  GenerativeUINode,
  GenerativeUISpec,
  GenericThreadHistoryAdapter,
  LocalRuntimeOptionsBase,
  McpAppMetadata,
  MessageFormatAdapter,
  MessageFormatItem,
  MessageFormatRepository,
  MessageModality,
  MessagePartRuntime,
  MessagePartState,
  MessagePartStatus,
  MessagePartStreamStatus,
  MessageStorageEntry,
  MessageTiming,
  PartProviderMetadata,
  QuoteInfo,
  SourceProviderMetadata,
  SpeechSynthesisAdapter,
  SubmitFeedbackOptions,
  ThreadComposerState,
  ThreadListItemStatus,
  ThreadListState,
  ThreadSuggestion,
  ToolCallMessagePartMcpMetadata,
  ToolExecutionStatus,
  DirectiveFormatter,
  DirectiveSegment,
  TriggerAdapter,
  TriggerCategory,
  TriggerItem,
  Unstable_DirectiveFormatter,
  Unstable_DirectiveSegment,
  Unstable_TriggerItem,
  VoiceSessionState,
} from "@assistant-ui/core";
export {
  defaultDirectiveFormatter,
  unstable_defaultDirectiveFormatter,
} from "@assistant-ui/core";
