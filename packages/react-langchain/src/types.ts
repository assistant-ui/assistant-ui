import type {
  AttachmentAdapter,
  DictationAdapter,
  ExternalStoreSharedOptions,
  FeedbackAdapter,
  MessageStatus,
  RealtimeVoiceAdapter,
  RemoteThreadListAdapter,
  SpeechSynthesisAdapter,
} from "@assistant-ui/core";
import type { AssistantCloud } from "assistant-cloud";
import type {
  UseStreamOptions,
  AssembledToolCall,
  AnyStream,
  SubagentDiscoverySnapshot,
  SubgraphDiscoverySnapshot,
} from "@langchain/react";

export type { LangChainContentBlock } from "./converter";

export type LangChainToolCall = {
  id: string;
  name: string;
  args: Record<string, unknown>;
};

export type { UIMessage, RemoveUIMessage } from "./uiMessages";

/**
 * Minimal duck-typed interface for BaseMessage class instances returned by
 * `useStream`. Used internally by the message converter.
 *
 * Uses `unknown` for `content` to remain compatible with
 * `@langchain/core`'s `MessageContent` union.
 */
export type LangChainBaseMessage = {
  _getType: () => string;
  content: unknown;
  id?: string | undefined;
  name?: string | undefined;
  additional_kwargs?: Record<string, unknown> | undefined;
  /** Present on AIMessage */
  tool_calls?: readonly LangChainToolCall[] | undefined;
  /** Present on ToolMessage */
  tool_call_id?: string | undefined;
  /** Completion status (AIMessage) or outcome status (ToolMessage) */
  status?: MessageStatus | "success" | "error" | undefined;
  /** Present on ToolMessage */
  artifact?: unknown;
};

export type LangChainRuntimeExtras = {
  interrupt: { value?: unknown } | undefined;
  interrupts: readonly { id?: string; value?: unknown }[];
  toolCalls: readonly AssembledToolCall[];
  subagents: ReadonlyMap<string, SubagentDiscoverySnapshot>;
  subgraphs: ReadonlyMap<string, SubgraphDiscoverySnapshot>;
  stream: AnyStream;
  error: unknown;
  submit: (
    values: Record<string, unknown> | null | undefined,
    options?: Record<string, unknown>,
  ) => Promise<void>;
  respond: (
    response: unknown,
    options?: Record<string, unknown>,
  ) => Promise<void>;
  respondAll: (
    responsesById: Record<string, unknown>,
    options?: Record<string, unknown>,
  ) => Promise<void>;
  values: Record<string, unknown>;
  messagesKey: string;
};

export type LangChainRuntimeExtraOptions = ExternalStoreSharedOptions & {
  /**
   * Called whenever the active thread's canonical (remote) ID changes, so the
   * value can be treated as a managed/controlled variable (e.g. synced to a URL
   * query param). Only the settled remote ID is emitted: while a freshly created
   * thread is still optimistic the value is `undefined`, and the real ID is
   * emitted once the thread is initialized; the transient local ID is never
   * surfaced.
   */
  onThreadIdChange?: ((threadId: string | undefined) => void) | undefined;
  cloud?: AssistantCloud | undefined;
  /**
   * Stable identity for the account or workspace owning Cloud runtime state.
   * Provide it from the first render and change it when that scope changes.
   */
  scopeId?: string | undefined;
  adapters?:
    | {
        attachments?: AttachmentAdapter | undefined;
        speech?: SpeechSynthesisAdapter | undefined;
        dictation?: DictationAdapter | undefined;
        voice?: RealtimeVoiceAdapter | undefined;
        feedback?: FeedbackAdapter | undefined;
      }
    | undefined;
  /**
   * When the user sends a new message while previous tool calls are
   * still pending, automatically submit `tool` messages that cancel
   * them so the agent's tool-call accounting stays consistent.
   * Defaults to `true`.
   */
  autoCancelPendingToolCalls?: boolean | undefined;
  /**
   * Keep every visited thread mounted and running in the background.
   * Defaults to `true`. Pass `false` when each mounted thread opens
   * connections that count against the browser's per-origin limit (e.g. one
   * or more SSE streams per thread): switching away unmounts the previous
   * thread and stops its runtime. Fixed at mount.
   */
  backgroundThreads?: boolean | undefined;
  /**
   * Routes the Cancel button's click to `useStream().stop()`. On by
   * default. Pass `false` to disable the Cancel button.
   *
   * @deprecated Experimental since 2025-01-03. Not scheduled for removal; the API may change in any release.
   */
  unstable_allowCancellation?: boolean | undefined;
  /**
   * Custom `RemoteThreadListAdapter`. When provided, replaces the
   * cloud-backed thread list adapter.
   *
   * @deprecated Experimental since 2026-04-16. Not scheduled for removal; the API may change in any release.
   */
  unstable_threadListAdapter?: RemoteThreadListAdapter | undefined;
  /** Custom thread-creation hook, forwarded to the cloud adapter. */
  create?: (() => Promise<{ externalId: string | undefined }>) | undefined;
  /** Custom thread-deletion hook, forwarded to the cloud adapter. */
  delete?: ((threadId: string) => Promise<void>) | undefined;
  /**
   * State key the graph accumulates generative `UIMessage`s under. Each UI
   * is attached to the assistant message identified by its `metadata.message_id`
   * (Python SDK) or `metadata.id` (JS SDK) and emitted as a `data` part.
   * Defaults to `"ui"`.
   */
  uiStateKey?: string | undefined;
};

// Distribute the intersection through the union arms of `UseStreamOptions`
// (`AgentServerOptions | CustomTransportOptions`). Writing `UseStreamOptions & X`
// directly collapses arm tracking, so `Omit<…, "cloud">` and the like would
// produce a flattened structural type that no longer matches either arm.
export type UseStreamRuntimeOptions = UseStreamOptions extends infer O
  ? O extends UseStreamOptions
    ? O & LangChainRuntimeExtraOptions
    : never
  : never;
