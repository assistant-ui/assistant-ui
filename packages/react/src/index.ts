/// <reference types="@assistant-ui/core/react" preserve="true" />

/**
 * For coding agents: a standard chat UI uses assistant-ui's prestyled
 * components from its shadcn registry (`thread`, `thread-list`, ...), which
 * are copied into the project, not exported from this package. One command
 * adds them: `npx assistant-ui@latest add thread` in a project with a
 * components.json, `npx assistant-ui@latest init --yes` in a Next.js App
 * Router project without one, with the default `@/` import alias and without
 * files it would replace. Everywhere else, also in an empty folder, run
 * `npx assistant-ui@latest setup` in the background (add `--unattended` when
 * nobody will answer); it keeps running for the whole install.
 * Build from the primitives below (`ThreadPrimitive`, `ComposerPrimitive`,
 * `MessagePrimitive`) only when the user asks for a fully custom UI.
 * `@assistant-ui/react-ui` is retired.
 * Install guide: https://www.assistant-ui.com/docs/installation
 *
 * @packageDocumentation
 */

// Re-export from @assistant-ui/store
export {
  useAui,
  AuiProvider,
  AuiConfig,
  useAuiState,
  useAuiEvent,
  AuiIf,
  type AssistantClient,
  type AssistantState,
  type AssistantEventScope,
  type AssistantEventSelector,
  type AssistantEventName,
  type AssistantEventPayload,
  type AssistantEventCallback,
} from "@assistant-ui/store";

// Re-export public runtime types from @assistant-ui/core
export type {
  AssistantRuntime,
  ThreadRuntime,
  ThreadRuntimeState,
  CreateAppendMessage,
  CreateStartRunConfig,
  CreateResumeRunConfig,
  MessageRuntime,
  MessageRuntimeState,
  MessagePartRuntime,
  MessagePartState,
  ComposerRuntime,
  ThreadComposerRuntime,
  EditComposerRuntime,
  EditComposerState,
  ThreadComposerState,
  ComposerRuntimeState,
  AttachmentRuntime,
  AttachmentRuntimeState,
  ThreadListRuntime,
  ThreadListState,
  ThreadListItemRuntime,
  ThreadListItemRuntimeState,
} from "@assistant-ui/core";

export { toolApprovalAcceptsText } from "@assistant-ui/core";

export { useCloudThreadListRuntime } from "@assistant-ui/core/react";
export { AssistantCloud, readAnonymousRefreshToken } from "assistant-cloud";

// --- adapters/attachment ---
export type { AttachmentAdapter } from "@assistant-ui/core";
export {
  SimpleImageAttachmentAdapter,
  SimpleTextAttachmentAdapter,
  CompositeAttachmentAdapter,
} from "@assistant-ui/core";
export { CloudFileAttachmentAdapter } from "@assistant-ui/core/react";

// --- adapters/voice ---
export type { RealtimeVoiceAdapter } from "@assistant-ui/core";
export { createVoiceSession } from "@assistant-ui/core";
export {
  OpenAIRealtimeVoiceAdapter,
  type OpenAIRealtimeVoiceAdapterOptions,
} from "./adapters/OpenAIRealtimeVoiceAdapter";
export {
  GeminiLiveVoiceAdapter,
  type GeminiLiveVoiceAdapterOptions,
} from "./adapters/GeminiLiveVoiceAdapter";
export type {
  VoiceSessionControls,
  VoiceSessionHelpers,
  VoiceSessionState,
} from "@assistant-ui/core";
export {
  useVoiceState,
  useVoiceVolume,
  useVoiceControls,
} from "@assistant-ui/core/react";

// --- adapters/feedback ---
export type { FeedbackAdapter } from "@assistant-ui/core";

// --- adapters/speech ---
export type {
  SpeechSynthesisAdapter,
  DictationAdapter,
} from "@assistant-ui/core";
export {
  WebSpeechSynthesisAdapter,
  WebSpeechDictationAdapter,
} from "@assistant-ui/core";

// --- adapters/suggestion ---
export type {
  SuggestionAdapter,
  SuggestionAdapterGenerateOptions,
  CreateSuggestionAdapterOptions,
} from "@assistant-ui/core";
export { createSuggestionAdapter } from "@assistant-ui/core";

// --- adapters/RuntimeAdapterProvider ---
export {
  RuntimeAdapterProvider,
  useRuntimeAdapters,
  type RuntimeAdapters,
} from "@assistant-ui/core/react";

// --- adapters/thread-history ---
export type {
  ThreadHistoryAdapter,
  GenericThreadHistoryAdapter,
  MessageFormatAdapter,
  MessageFormatItem,
  MessageFormatRepository,
  MessageStorageEntry,
} from "@assistant-ui/core";

// --- assistant-transport ---
export {
  useAssistantTransportRuntime,
  useAssistantTransportSendCommand,
  useAssistantTransportState,
} from "./assistant-transport";
export type {
  AssistantTransportConnectionMetadata,
  AssistantTransportCommand,
  AssistantTransportProtocol,
  SendCommandsRequestBody,
} from "./assistant-transport";

// --- core ---
export type {
  AddToolResultOptions,
  SubmitFeedbackOptions,
  ThreadSuggestion,
  ComposerSubmission,
  DictationEnd,
  DictationState,
} from "@assistant-ui/core";

// --- external-store ---
export type { ThreadMessageLike } from "@assistant-ui/core";
export { fromThreadMessageLike, generateId } from "@assistant-ui/core";
export {
  getExternalStoreMessages,
  bindExternalStoreMessage,
  pickExternalStoreSharedOptions,
} from "@assistant-ui/core";
export type {
  ExternalStoreAdapter,
  ExternalStoreMessageConverter,
  ExternalStoreSharedOptions,
  ExternalStoreThreadListAdapter,
  ExternalStoreThreadData,
  ExternalStoreBranchChange,
} from "@assistant-ui/core";
export { MessageNotSentError, isMessageNotSentError } from "@assistant-ui/core";
export {
  createMessageQueue,
  type MessageQueueDriver,
  type MessageQueueController,
  type ExternalThreadQueueAdapter,
  type ExternalThreadBranchAdapter,
} from "@assistant-ui/core";
export { useExternalStoreRuntime } from "@assistant-ui/core/react";
export { useExternalStoreSharedOptions } from "@assistant-ui/core/react";
export {
  useExternalMessageConverter,
  /** @deprecated Experimental since 2025-01-26. Not scheduled for removal; the API may change in any release. */
  convertExternalMessages as unstable_convertExternalMessages,
  /** @deprecated Experimental since 2026-09-15. Not scheduled for removal; the API may change in any release. */
  createExternalMessageConversionCache as unstable_createExternalMessageConversionCache,
  /** @deprecated Experimental since 2026-09-15. Not scheduled for removal; the API may change in any release. */
  type ExternalMessageConversionCache as Unstable_ExternalMessageConversionCache,
} from "@assistant-ui/core/react";
export {
  /** @deprecated Experimental since 2025-02-02. Not scheduled for removal; the API may change in any release. */
  createMessageConverter as unstable_createMessageConverter,
} from "@assistant-ui/core/react";

// --- local ---
export type {
  ChatModelAdapter,
  ChatModelRunOptions,
  ChatModelRunResult,
  ChatModelRunUpdate,
  LocalRuntimeOptionsBase,
} from "@assistant-ui/core";
export { useLocalRuntime } from "@assistant-ui/core/react";
export type { LocalRuntimeOptions } from "@assistant-ui/core/react";

// --- remote-thread-list ---
export { useRemoteThreadListRuntime } from "@assistant-ui/core/react";
export { useCloudThreadListAdapter } from "@assistant-ui/core/react";
export type {
  RemoteThreadListAdapter,
  RemoteThreadListProviderComponent,
} from "@assistant-ui/core";
export { InMemoryThreadListAdapter } from "@assistant-ui/core";

// Re-export from @assistant-ui/core (runtime-cores root)
export type { ExportedMessageRepositoryItem } from "@assistant-ui/core";
export { ExportedMessageRepository } from "@assistant-ui/core";

export * from "./context";

// Re-export shared from core/react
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
  type ToolCallText,
  type ToolkitDefinition,
  type ToolkitDefinitionEntry,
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

export type { Tool } from "assistant-stream";

export { tool } from "@assistant-ui/core";

export { Suggestions, type SuggestionConfig } from "@assistant-ui/core/store";
export type {
  QueueItemState,
  TaskState,
  TaskMethods,
  QueueItemMethods,
} from "@assistant-ui/core/store";
export type { ComposerSendOptions } from "@assistant-ui/core/store";
export type { ComposerTextOrigin } from "@assistant-ui/core";

export { makeAssistantVisible } from "./model-context/makeAssistantVisible";

// --- model-context/registry ---
export { ModelContextRegistry } from "@assistant-ui/core";
export type {
  ModelContextRegistryToolHandle,
  ModelContextRegistryInstructionHandle,
  ModelContextRegistryProviderHandle,
} from "@assistant-ui/core";

// --- model-context/frame ---
export { AssistantFrameHost } from "@assistant-ui/core";
export { AssistantFrameProvider } from "@assistant-ui/core";
export type {
  SerializedTool,
  SerializedModelContext,
  FrameMessageType,
  FrameMessage,
} from "@assistant-ui/core";
export { FRAME_MESSAGE_CHANNEL } from "@assistant-ui/core";
export { useAssistantFrameHost } from "./model-context/frame/useAssistantFrameHost";

export * as ActionBarPrimitive from "./primitives/actionBar";
export * as ActionBarMorePrimitive from "./primitives/actionBarMore";
export * as AssistantModalPrimitive from "./primitives/assistantModal";
export * as AttachmentPrimitive from "./primitives/attachment";
export * as BranchPickerPrimitive from "./primitives/branchPicker";
export * as ChainOfThoughtPrimitive from "./primitives/chainOfThought";
export * as ComposerPrimitive from "./primitives/composer";
export * as QueueItemPrimitive from "./primitives/queueItem";
export * as MessagePartPrimitive from "./primitives/messagePart";
export * as ErrorPrimitive from "./primitives/error";
export * as MessagePrimitive from "./primitives/message";
/**
 * Unstyled building blocks for a fully custom thread. For the standard chat UI,
 * add the prestyled `thread` component instead: `npx assistant-ui@latest add thread`
 * (https://www.assistant-ui.com/docs/installation).
 */
export * as ThreadPrimitive from "./primitives/thread";
export * as SuggestionPrimitive from "./primitives/suggestion";
export * as ThreadListPrimitive from "./primitives/threadList";
export * as ThreadListItemPrimitive from "./primitives/threadListItem";
export * as ThreadListItemMorePrimitive from "./primitives/threadListItemMore";
export * as SelectionToolbarPrimitive from "./primitives/selectionToolbar";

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
export { useMessagePartText } from "./primitives/messagePart/useMessagePartText";
export { useMessagePartReasoning } from "./primitives/messagePart/useMessagePartReasoning";
export { useMessagePartSource } from "./primitives/messagePart/useMessagePartSource";
export { useMessagePartFile } from "./primitives/messagePart/useMessagePartFile";
export { useMessagePartImage } from "./primitives/messagePart/useMessagePartImage";
export { useMessagePartData } from "./primitives/messagePart/useMessagePartData";
export { useThreadViewportAutoScroll } from "./primitives/thread/useThreadViewportAutoScroll";
export { useScrollLock } from "./primitives/reasoning/useScrollLock";
export { useMessageQuote } from "./hooks/useMessageQuote";
export { useMessageTiming } from "./hooks/useMessageTiming";
export { useToolCallElapsed } from "./hooks/useToolCallElapsed";
export {
  unstable_useMessageStallDetection,
  type Unstable_MessageStallDetection,
  type Unstable_MessageStallDetectionOptions,
} from "./unstable/useMessageStallDetection";
export { useSmooth, type SmoothOptions } from "./utils/smooth/useSmooth";

// Re-export core types from @assistant-ui/core
export type {
  Attachment,
  PendingAttachment,
  CompleteAttachment,
  AttachmentStatus,
  AppendMessage,
  TextMessagePart,
  ReasoningMessagePart,
  PartProviderMetadata,
  SourceProviderMetadata,
  SourceMessagePart,
  ImageMessagePart,
  FileMessagePart,
  DataMessagePart,
  GenerativeUIMessagePart,
  GenerativeUINode,
  GenerativeUISpec,
  Unstable_AudioMessagePart,
  RespondToToolApprovalOptions,
  ToolApprovalDisplay,
  ToolApprovalOption,
  ToolApprovalOptionKind,
  ToolApprovalAnswer,
  ToolApprovalQuestion,
  ToolApprovalQuestionOption,
  ToolApprovalResponse,
  ToolCallMessagePart,
  MessagePartTiming,
  ToolCallTiming,
  ToolModelContentPart,
  MessageStatus,
  MessagePartStatus,
  MessagePartStreamStatus,
  ToolCallMessagePartStatus,
  MessageTiming,
  MessageModality,
  ThreadUserMessagePart,
  ThreadAssistantMessagePart,
  ThreadSystemMessage,
  ThreadAssistantMessage,
  ThreadUserMessage,
  ThreadMessage,
  Unsubscribe,
  QuoteInfo,
  CreateAttachment,
} from "@assistant-ui/core";

// React component types (from core/react)
export type {
  EmptyMessagePartComponent,
  EmptyMessagePartProps,
  TextMessagePartComponent,
  TextMessagePartProps,
  ReasoningMessagePartComponent,
  ReasoningMessagePartProps,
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
  ReasoningGroupProps,
  ReasoningGroupComponent,
  QuoteMessagePartComponent,
  QuoteMessagePartProps,
  GenerativeUIComponentRegistry,
  GenerativeUIMessagePartComponent,
  GenerativeUIMessagePartProps,
  GenerativeUIRenderProps,
  EnrichedPartState,
  PartState,
} from "@assistant-ui/core/react";

// Generative UI runtime error + headless renderer (re-exported from core)
export {
  GenerativeUIRender,
  GenerativeUIRenderError,
} from "@assistant-ui/core/react";

// Thread list item types
export type { ThreadListItemStatus } from "@assistant-ui/core";

export { DevToolsHooks, DevToolsProviderApi } from "./devtools/DevToolsHooks";

export { ModelContext as ModelContextClient } from "@assistant-ui/core/store";
export { ChainOfThoughtClient } from "@assistant-ui/core/store";
export {
  ExternalThread,
  type ExternalThreadProps,
  type ExternalThreadMessage,
} from "@assistant-ui/core/store";
export {
  InMemoryThreadList,
  type InMemoryThreadListProps,
} from "@assistant-ui/core/store";
export {
  RemoteThreadList,
  type RemoteThreadListProps,
} from "@assistant-ui/core/store";
export { SingleThreadList } from "@assistant-ui/core/store";

export * as INTERNAL from "./internal";

// Unstable - mention adapter helper (tools + custom items + categories)
export {
  unstable_useMentionAdapter,
  type Unstable_IconComponent,
  type Unstable_Mention,
  type Unstable_MentionCategory,
  type Unstable_MentionDirective,
  type Unstable_ModelContextToolsOptions,
  type Unstable_UseMentionAdapterOptions,
} from "./unstable/useMentionAdapter";

// Unstable - slash command adapter helper
export {
  unstable_useSlashCommandAdapter,
  type Unstable_SlashCommand,
  type Unstable_SlashCommandAction,
  type Unstable_UseSlashCommandAdapterOptions,
} from "./unstable/useSlashCommandAdapter";

// Unstable - live (async) completion adapter helper
export {
  unstable_useLiveCompletionAdapter,
  type Unstable_UseLiveCompletionAdapterOptions,
} from "./unstable/useLiveCompletionAdapter";

export type { ToolExecutionStatus } from "./internal";

// Unstable - trigger popover (unified root for @ mentions, / slash commands, etc.)
export {
  /** @deprecated Experimental since 2026-04-15. Not scheduled for removal; the API may change in any release. */
  useTriggerPopoverRootContext as unstable_useTriggerPopoverRootContext,
  /** @deprecated Experimental since 2026-04-15. Not scheduled for removal; the API may change in any release. */
  useTriggerPopoverRootContextOptional as unstable_useTriggerPopoverRootContextOptional,
  /** @deprecated Experimental since 2026-04-15. Not scheduled for removal; the API may change in any release. */
  useTriggerPopoverScopeContext as unstable_useTriggerPopoverScopeContext,
  /** @deprecated Experimental since 2026-04-15. Not scheduled for removal; the API may change in any release. */
  useTriggerPopoverScopeContextOptional as unstable_useTriggerPopoverScopeContextOptional,
  /** @deprecated Experimental since 2026-04-15. Not scheduled for removal; the API may change in any release. */
  useTriggerPopoverTriggers as unstable_useTriggerPopoverTriggers,
  /** @deprecated Experimental since 2026-04-15. Not scheduled for removal; the API may change in any release. */
  useTriggerPopoverTriggersOptional as unstable_useTriggerPopoverTriggersOptional,
  /** @deprecated Experimental since 2026-04-15. Not scheduled for removal; the API may change in any release. */
  type RegisteredTrigger as Unstable_RegisteredTrigger,
  type TriggerMatch,
  type TriggerMatcher,
  /** @deprecated Experimental since 2026-04-15. Not scheduled for removal; the API may change in any release. */
  type TriggerBehavior as Unstable_TriggerBehavior,
} from "./primitives/composer/trigger";
import type {
  TriggerMatch,
  TriggerMatcher,
} from "./primitives/composer/trigger";
/** @deprecated Use `TriggerMatch` instead. */
export type Unstable_TriggerMatch = TriggerMatch;
/** @deprecated Use `TriggerMatcher` instead. */
export type Unstable_TriggerMatcher = TriggerMatcher;
export type {
  DirectiveFormatter,
  DirectiveSegment,
  TriggerAdapter,
  TriggerCategory,
  TriggerItem,
  Unstable_DirectiveFormatter,
  Unstable_DirectiveSegment,
  Unstable_TriggerItem,
} from "@assistant-ui/core";
export {
  defaultDirectiveFormatter,
  unstable_defaultDirectiveFormatter,
} from "@assistant-ui/core";

// Unstable - composer input history (terminal-style ArrowUp/ArrowDown recall)
export {
  unstable_useComposerInputHistory,
  type Unstable_ComposerInputHistory,
} from "./unstable/useComposerInputHistory";

// Unstable - headless composer input bridge (value/send without ComposerPrimitive.Input)
export {
  unstable_useComposerInput,
  unstable_useTriggerPopoverAriaProps,
  type Unstable_UseComposerInputOptions,
  type Unstable_ComposerInput,
  type Unstable_TriggerPopoverAriaProps,
} from "./unstable/useComposerInput";

// Unstable - the run-start focus decision shared by composer implementations
export {
  unstable_useComposerRunStartFocusGuard,
  type Unstable_ComposerRunStartFocusGuard,
} from "./unstable/useComposerRunStartFocusGuard";

export type { Assistant } from "./augmentations";

// --- mcp-apps ---
export {
  CloudRendererHost,
  type CloudRendererHostProps,
} from "./cloud-renderer/CloudRendererHost";

export {
  McpAppRenderer,
  McpAppView,
  McpAppsRemoteHost,
  getMcpAppFromToolPart,
} from "./mcp-apps";
export type {
  McpAppPartOptions,
  McpAppRendererOptions,
  McpAppViewProps,
  McpAppMetadata,
  McpAppResource,
  McpAppResourceMeta,
  McpAppResourceCSP,
  McpAppSandboxConfig,
  McpAppHostInfo,
  McpAppHostContext,
  McpAppDisplayMode,
  McpAppsHost,
  McpAppsRemoteHostOptions,
  McpAppToolCallParams,
  McpAppInitializeParams,
  McpAppBridgeHandlers,
  ToolCallMessagePartMcpMetadata,
} from "./mcp-apps";
export type { McpAppResourceOutput } from "@assistant-ui/core/react";
export type { ShimLoadError, ShimLoadErrorCode } from "safe-content-frame";

// Unstable - WebMCP provider (exposes frontend tools to a WebMCP-capable browser)
export {
  unstable_useWebMcpProvider,
  type Unstable_WebMcpProviderOptions,
  type Unstable_WebMcpProviderResult,
} from "./unstable/webmcp/useWebMcpProvider";
export {
  /** @deprecated Experimental since 2026-08-29. Not scheduled for removal; the API may change in any release. */
  defaultWebMcpFilter as unstable_defaultWebMcpFilter,
} from "./unstable/webmcp/convertTools";

// Shared surface carried by every distribution (scripts/check-distribution-barrels.mjs)
export type {
  JoinStrategy,
  TitleGenerationAdapter,
} from "@assistant-ui/core/react";
export {
  ChainOfThoughtPartByIndexProvider,
  createSimpleTitleAdapter,
} from "@assistant-ui/core/react";
export type {
  ThreadState,
  ThreadsState,
  MessageState,
  ComposerState,
  AttachmentState,
  ThreadListItemState,
} from "@assistant-ui/core/store";
export type {
  MessageRole,
  RemoteThreadListOptions,
  RunConfig,
  RuntimeCapabilities,
} from "@assistant-ui/core";
