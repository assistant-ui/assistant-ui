// @assistant-ui/core/internal - Internal implementation details
// Not part of the public API. Used by @assistant-ui/react and other framework bindings.

export {
  // Sentinel
  SKIP_UPDATE,
  // Base classes
  BaseSubscribable,
  BaseSubject,
  // Subject implementations
  ShallowMemoizeSubject,
  LazyMemoizeSubject,
  NestedSubscriptionSubject,
  EventSubscriptionSubject,
} from "./subscribable/subscribable";

export type {
  SKIP_UPDATE as SKIP_UPDATE_TYPE,
  // Core types
  Subscribable,
  SubscribableWithState,
  NestedSubscribable,
  EventSubscribable,
} from "./subscribable/subscribable";

// ID generation
export {
  generateId,
  generateErrorMessageId,
  isErrorMessageId,
} from "./utils/id";

export { createThreadEscapeController } from "./utils/threadEscape";
export { bindMessageHover } from "./utils/bindMessageHover";
export { measureContentInsetHeight } from "./utils/measureContentInsetHeight";
export {
  createComposerFileDragSession,
  openComposerFilePicker,
} from "./utils/composer-attachment-dom";
export { acquireScrollLock } from "./utils/acquireScrollLock";

// Message utilities
export { getThreadMessageText } from "./utils/text";
export { sanitizeTerminalText } from "./utils/sanitizeTerminalText";
export { getMessagePartKeys } from "./utils/getMessagePartKeys";
export { nextEnabledTrigger } from "./utils/nextEnabledTrigger";
export { isCompositionKey } from "./utils/isCompositionKey";
export { getAttachmentKeys } from "./utils/getAttachmentKeys";
export { hasMessageId } from "./utils/hasMessageId";
export { getSuggestionKeys } from "./utils/getSuggestionKeys";
export { toMessagePartStatus } from "./utils/normalizePartStatus";
export { notifyEventListeners } from "./utils/notify-event-listeners";
export {
  createExternalMessageMetadataKey,
  shallowArrayEqual,
  type ExternalMessageMetadataKeySelector,
} from "./runtime/utils/external-message-conversion";
export { resolveToolApprovalResponse } from "./runtime/utils/resolveToolApprovalResponse";
export {
  TOOL_INTERACTION_LIMITS,
  appendToolInteraction,
  createToolInteraction,
  mergeToolInteractionLogs,
  readToolInteractionLog,
} from "./runtime/utils/tool-interactions";
export { consumeSuggestionResult } from "./adapters/suggestion";

// Composite context provider
export { CompositeContextProvider } from "./utils/composite-context-provider";
export { nullProtoRecord } from "./utils/record";

// Shared attachment data-URL encoder, reused by framework adapters so the
// FileReader fallback lives in one place.
export {
  bytesToBase64,
  getFileDataURL,
  fileMatchesAccept,
  toReceivedFileAttachment,
} from "./adapters/attachment";
export { toError } from "./types/error";
export { isCreateAttachment } from "./types/attachment";

// Streaming-stable tool-args stringifier, reused by framework adapters so the
// key-order stabilization lives in one place.
export {
  stableStringifyToolArgs,
  trackToolArgsKeyOrder,
} from "./utils/json/stable-stringify-tool-args";

export {
  stringifyToolCallInput,
  toToolCallArgs,
} from "./utils/json/tool-call-input";

// JSON type guards, reused by framework bindings so the depth-guarded
// validation lives in one place.
export { isJSONValue, isRecord } from "./utils/json/is-json";
export { isJSONValueEqual } from "./utils/json/is-json-equal";

// Data-URL decoder and http(s) matcher, reused by framework adapters so the
// outbound part conversion lives in one place.
export {
  dataUrlMediaType,
  type FilePartSource,
  httpUrlPattern,
  isParsableUrl,
  normalizeMediaType,
  parseBase64,
  parseDataUrl,
  resolveFilePartSource,
} from "./utils/data-url";
export { invokeUserCallback } from "./utils/invoke-user-callback";
export {
  abortableIterable,
  openAbortableIterable,
} from "./utils/abortable-iterable";
export { raceWithAbortSignal } from "./utils/abortable-promise";
export {
  createThreadSwitchGuard,
  RunLeases,
  type RunLease,
} from "./utils/run-lease";
export {
  createHistoryWriteChain,
  createThreadHistoryWriter,
} from "./runtime/utils/history-write-chain";
export { detectImageMediaType } from "./utils/image-media-type";
export {
  resolveAudioWireSource,
  resolveDeclaredMediaType,
  resolveFileMediaType,
  resolveImageMediaType,
  toMediaWireUrl,
} from "./utils/wire-media";
export {
  createToolCallCancellationStub,
  matchPendingToolApproval,
  type ToolApprovalBinding,
  scanPendingToolCalls,
  takeCompleteToolResultBatch,
} from "./runtime/utils/pending-tool-calls";
export { collectStagedRunMessages } from "./runtime/utils/staged-run";
// Nested tool-call traversal, reused by framework adapters so the
// ToolCallMessagePart.messages tree is walked one way.
export {
  iterateToolCallParts,
  mapToolCallPartsDeep,
  type ToolCallTreeEntry,
  walkToolCallTree,
} from "./runtime/utils/tool-call-tree";
export {
  createAbortableThreadLoad,
  type AbortableThreadLoadPurpose,
} from "./runtime/utils/abortable-thread-load";
export { createCloudThreadListAdapterCreateFallback } from "./react/runtimes/cloud/createCloudThreadListAdapterCreateFallback";

export * from "./runtime/internal";
export * from "./runtimes/internal";

export { groupMessageParts } from "./utils/groupMessageParts";
export { getDataRenderer } from "./utils/getDataRenderer";
export { resolveToolUI, resolveToolRender } from "./utils/resolveToolRender";
export {
  bindAuiEvent,
  reportAuiDestroyError,
  resolveAuiParent,
} from "./store/provider-bindings";
