import type {
  ReadonlyJSONObject,
  ReadonlyJSONValue,
} from "assistant-stream/utils";
import type {
  MessagePartTiming,
  ToolCallTiming,
  ToolModelContentPart,
} from "assistant-stream";
import type { CompleteAttachment } from "./attachment";

export type { MessagePartTiming, ToolCallTiming, ToolModelContentPart };

export type PartProviderMetadata = {
  readonly [providerName: string]: ReadonlyJSONObject;
};

export type TextMessagePart = {
  readonly type: "text";
  /** A stable identity the host supplies for this part, used as its render and store key when non-empty and no other part of the same type in the message shares it; otherwise the part is keyed by its type and position. */
  readonly id?: string;
  readonly text: string;
  readonly status?: MessagePartStreamStatus;
  readonly providerMetadata?: PartProviderMetadata;
  readonly parentId?: string;
};

export type ReasoningMessagePart = {
  readonly type: "reasoning";
  /** A stable identity the host supplies for this part, used as its render and store key when non-empty and no other part of the same type in the message shares it; otherwise the part is keyed by its type and position. */
  readonly id?: string;
  readonly text: string;
  /**
   * Reasoning content is unavailable; renderers may show a marker instead.
   * @deprecated Experimental since 2026-11-19. Not scheduled for removal; the API may change in any release.
   */
  readonly unstable_redacted?: boolean;
  readonly status?: MessagePartStreamStatus;
  /** @deprecated Experimental since 2026-08-07. Not scheduled for removal; the API may change in any release. */
  readonly unstable_summary?: string;
  /** Wall-clock timing for this reasoning part, when the runtime or host tracks it. */
  readonly timing?: MessagePartTiming;
  readonly providerMetadata?: PartProviderMetadata;
  readonly parentId?: string;
};

export type SourceProviderMetadata = PartProviderMetadata;

export type SourceMessagePart =
  | {
      readonly type: "source";
      readonly sourceType: "url";
      readonly id: string;
      readonly url: string;
      readonly title?: string;
      readonly providerMetadata?: SourceProviderMetadata;
      readonly parentId?: string;
    }
  | {
      readonly type: "source";
      readonly sourceType: "document";
      readonly id: string;
      readonly url?: undefined;
      readonly title: string;
      readonly mediaType: string;
      readonly filename?: string;
      readonly providerMetadata?: SourceProviderMetadata;
      readonly parentId?: string;
    };

export type ImageMessagePart = {
  readonly type: "image";
  /** A stable identity the host supplies for this part, used as its render and store key when non-empty and no other part of the same type in the message shares it; otherwise the part is keyed by its type and position. */
  readonly id?: string;
  readonly image: string;
  readonly filename?: string;
  readonly providerMetadata?: PartProviderMetadata;
};

export type FileMessagePart = {
  readonly type: "file";
  /** A stable identity the host supplies for this part, used as its render and store key when non-empty and no other part of the same type in the message shares it; otherwise the part is keyed by its type and position. */
  readonly id?: string;
  readonly filename?: string;
  readonly data: string;
  readonly mimeType: string;
  /** How `data` goes on the wire: a url or id reference; omitted = inferred (http(s) → url, else base64). "url" is honored by the LangChain-family, A2A, AG-UI, and Google ADK runtimes; "id" by the LangChain-family, AG-UI, and Eve runtimes. */
  readonly sourceType?: "url" | "id";
  readonly providerMetadata?: PartProviderMetadata;
  readonly parentId?: string;
};

/**
 * @deprecated Use {@link FileMessagePart} with an `audio/*` mime type. `file`
 * is the carrier for every non-image binary modality: it is a member of both
 * the user and assistant unions, carries a filename, and can declare how its
 * payload goes on the wire, none of which this shape can express. The payload
 * form a `file` part needs is still adapter specific; see the Part Types
 * section of the message primitive docs. Honored everywhere it is accepted; it
 * will not gain fields.
 */
export type Unstable_AudioMessagePart = {
  readonly type: "audio";
  readonly audio: {
    readonly data: string;
    readonly format: "mp3" | "wav";
  };
};

export type DataMessagePart<T = any> = {
  readonly type: "data";
  /** A stable identity the host supplies for this part, used as its render and store key when non-empty and no other part of the same type in the message shares it; otherwise the part is keyed by its type and position. */
  readonly id?: string;
  readonly name: string;
  readonly data: T;
};

/**
 * A JSON spec describing a tree of UI components to render.
 *
 * The agent emits a {@link GenerativeUIMessagePart} containing this spec, and
 * the consumer-provided component allowlist is used to resolve `component`
 * names. Any component referenced that is not present in the allowlist is
 * rejected with a typed error — the allowlist is the security boundary in the
 * default same-realm rendering path.
 */
export type GenerativeUINode =
  | string
  | number
  | readonly GenerativeUINode[]
  | {
      /** Allowlisted component name (resolved against the consumer registry). */
      readonly component: string;
      /** Props passed to the resolved component (must be JSON-serializable). */
      readonly props?: Record<string, unknown>;
      /** Optional child nodes — strings and numbers render as text; nested arrays and objects recurse. */
      readonly children?: readonly GenerativeUINode[];
      /** Optional stable key for React reconciliation. */
      readonly key?: string;
    };

/**
 * The root spec for a generative UI tree.
 */
export type GenerativeUISpec = {
  /** Root node(s) to render. */
  readonly root: GenerativeUINode | readonly GenerativeUINode[];
};

/**
 * A message part that carries a JSON spec describing UI to render.
 *
 * Render with `<MessagePrimitive.GenerativeUI components={...} />`. The
 * primitive resolves component names against the consumer-provided allowlist
 * — any unknown name throws a typed error rather than rendering. Stream-
 * friendly: a partially-streamed spec renders progressively.
 */
export type GenerativeUIMessagePart = {
  readonly type: "generative-ui";
  /** The JSON spec describing the UI tree. */
  readonly spec: GenerativeUISpec;
  /** A stable identity the host supplies for this part, used as its render and store key when non-empty and no other part of the same type in the message shares it; otherwise the part is keyed by its type and position. */
  readonly id?: string;
  readonly parentId?: string;
};

export type McpAppMetadata = {
  readonly resourceUri: string;
  readonly mimeType?: string;
  readonly visibility?: readonly ("model" | "app")[];
  /** Routable server identity emitted by the agent stack when multiple MCP servers back one agent; for @ag-ui/mcp-apps-middleware this is the configured serverId, falling back to its serverHash. */
  readonly serverId?: string;
};

export const MCP_APP_URI_SCHEME = "ui://";

export const isMcpAppUri = (uri: string | undefined): boolean =>
  typeof uri === "string" && uri.startsWith(MCP_APP_URI_SCHEME);

export type ToolCallMessagePartMcpMetadata = {
  readonly app?: McpAppMetadata;
};

export type ToolApprovalOptionKind =
  | "allow-once"
  | "allow-always"
  | "reject-once"
  | "reject-always";

export type ToolApprovalOption = {
  /** Opaque, host-defined identifier, unique within the request; a response names its option by it. Scope semantics (session vs project vs global) belong to the option supplier. */
  readonly id: string;
  /**
   * Decision class. Drives approved-resolution and default rendering.
   * Open union: `_`-prefixed custom kinds are never auto-resolved; they must
   * be answered with an explicit `approved` value (optionally alongside the
   * `optionId`), which is what the default kit sends when one is chosen.
   */
  readonly kind: ToolApprovalOptionKind | (string & {});
  /** Human label. Renderers supply defaults per kind when omitted. */
  readonly label?: string;
  readonly description?: string;
  /** Patterns or rules this option would persist, shown before the user commits. Supplied by the host; never derived by the library. */
  readonly grants?: readonly string[];
  /** Opt-in confirmation step before this option resolves. */
  readonly confirm?: boolean | { title?: string; description?: string };
};

/**
 * How an approval request should be presented, and which answers it accepts.
 * Absent: `"decision"`.
 *
 * The approval seam carries a host-owned request addressed by its own id and
 * resolved once; a request wanting an answer these modes cannot express stays
 * on the `interrupt` seam, which hands the tool an arbitrary payload instead.
 * Unlike {@link ToolApprovalOptionKind} the set is closed, because a renderer
 * that cannot cover every mode exhaustively is back to guessing the affordance.
 */
export type ToolApprovalDisplay = "decision" | "select" | "text" | "questions";

/** A choice offered by one question of a `display: "questions"` request. */
export type ToolApprovalQuestionOption = {
  /** Host-defined identifier, unique within its question; answers record it. */
  readonly id: string;
  readonly label: string;
  readonly description?: string;
};

/**
 * One question of a `display: "questions"` request. With options it is a
 * single choice, or several when `multiple` is set; without options it takes
 * a typed answer.
 */
export type ToolApprovalQuestion = {
  /** Host-defined identifier, unique within the request; answers are keyed by it. */
  readonly id: string;
  /** The question put to the user. */
  readonly prompt: string;
  /** A short label for the question, such as a chip or tab title. */
  readonly header?: string;
  readonly options?: readonly ToolApprovalQuestionOption[];
  /** Whether more than one option may be chosen. */
  readonly multiple?: boolean;
  /** Whether a typed answer is accepted alongside the options. */
  readonly allowFreeform?: boolean;
};

/** The answer to one question: the chosen option ids, a typed answer, or both. */
export type ToolApprovalAnswer = {
  readonly optionIds?: readonly string[];
  readonly text?: string;
};

/**
 * Whether the request asks for a free-form answer, on its own or alongside its
 * options. Renderers read this to decide whether to offer a text affordance,
 * and the runtime reads it to reject a `text` response the host cannot record.
 * A `display: "questions"` request takes its answers per question instead.
 */
export const toolApprovalAcceptsText = (approval: {
  readonly display?: ToolApprovalDisplay;
  readonly allowFreeform?: boolean;
}): boolean =>
  approval.display === "text" ||
  (approval.display !== "questions" && approval.allowFreeform === true);

export type ToolApprovalResponse =
  | {
      readonly approved: boolean;
      readonly text?: string;
      readonly reason?: string;
    }
  | {
      readonly optionId: string;
      readonly text?: string;
      readonly reason?: string;
    }
  | {
      readonly approved: boolean;
      readonly optionId: string;
      readonly text?: string;
      readonly reason?: string;
    }
  | {
      /** Answer to a request that asks a question rather than for a decision. */
      readonly text: string;
      readonly reason?: string;
    }
  | {
      /** Answers to a `display: "questions"` request, keyed by question id. */
      readonly answers: Readonly<Record<string, ToolApprovalAnswer>>;
      readonly reason?: string;
    };

/**
 * One thing a user did in a tool call's rendered UI, stored with the call.
 *
 * @deprecated Experimental since 2026-09-23. Not scheduled for removal; the API may change in any release.
 */
export type Unstable_ToolInteraction =
  | {
      /** A generative UI action the user fired, with the user's input under `$input`. */
      readonly type: "action";
      /** When the user acted, in epoch milliseconds. */
      readonly occurredAt: number;
      readonly payload: ReadonlyJSONObject;
    }
  | {
      /** The answer the user gave to the tool's request for human input. */
      readonly type: "human-response";
      /** When the user answered, in epoch milliseconds. */
      readonly occurredAt: number;
      readonly payload: ReadonlyJSONValue;
    };

/**
 * The interactions recorded on a tool call, oldest first. `omitted` counts
 * earlier entries dropped to keep the log within its size limit.
 *
 * @deprecated Experimental since 2026-09-23. Not scheduled for removal; the API may change in any release.
 */
export type Unstable_ToolInteractionLog = {
  readonly entries: readonly Unstable_ToolInteraction[];
  readonly omitted?: number;
};

/**
 * An interaction to record; the runtime validates the payload and stamps the time.
 *
 * @deprecated Experimental since 2026-09-23. Not scheduled for removal; the API may change in any release.
 */
export type Unstable_ToolInteractionInput = {
  readonly type: Unstable_ToolInteraction["type"];
  readonly payload: unknown;
};

export type ToolCallMessagePart<
  TArgs = ReadonlyJSONObject,
  TResult = unknown,
> = {
  /** Identifies this part as a tool call. */
  readonly type: "tool-call";
  /** Stable identifier for this invocation of the tool. */
  readonly toolCallId: string;
  /** Name of the tool requested by the model. */
  readonly toolName: string;
  /**
   * Arguments supplied by the model. During streaming this is a partial parse:
   * fields may be missing or incomplete. From a tool-call renderer, use
   * `useToolArgsStatus` to detect which fields are still arriving.
   */
  readonly args: TArgs;
  /** Result returned by the tool. Final once it has completed; an interim value while `isPreliminary` is set. */
  readonly result?: TResult | undefined;
  /** The runtime holds this call's response locally and has not sent it yet. */
  readonly responseDeliveryStatus?: "queued" | undefined;
  /** Whether the result represents a tool execution error. */
  readonly isError?: boolean | undefined;
  /** Whether `result` is an interim value from a tool that is still running, so the call is not settled yet. */
  readonly isPreliminary?: boolean | undefined;
  /** Raw JSON argument text streamed by the model. */
  readonly argsText: string;
  /** UI-only artifact associated with the tool result. */
  readonly artifact?: unknown;
  /** Wall-clock timing for this call, when the runtime or host tracks it. */
  readonly timing?: ToolCallTiming;
  /** MCP app metadata associated with this tool call, when present. */
  readonly mcp?: ToolCallMessagePartMcpMetadata;
  /** Provider metadata associated with this tool call, when present. */
  readonly providerMetadata?: PartProviderMetadata;
  /** Content returned to the model for this tool result. */
  readonly modelContent?: readonly ToolModelContentPart[] | undefined;
  /** Human-input request that must be resolved before the run can continue. */
  readonly interrupt?: { type: "human"; payload: unknown };
  /**
   * The call is answered outside the frontend, such as by a provider-executed
   * tool, so a frontend tool of the same name never executes it, whether or
   * not a result arrives.
   */
  readonly providerExecuted?: boolean | undefined;
  /** Server-side approval gate. `respondToApproval` may only be called while `approved` is undefined and no `resolution` is recorded. */
  readonly approval?: {
    readonly id: string;
    /**
     * The question put to the user. A request that asks for something other
     * than permission carries it here, so a renderer can show the question
     * rather than inferring a decision from the tool name.
     */
    readonly prompt?: string;
    /** How the request should be presented. Absent: a plain decision. */
    readonly display?: ToolApprovalDisplay;
    /** Whether a free-form answer is accepted alongside the options. */
    readonly allowFreeform?: boolean;
    /**
     * Whether the request accepts a dismissal: `approved: false` with no
     * answer. A decision is always refusable; a question is only when its host
     * records a dismissal, so a renderer offers one only when this is set.
     */
    readonly dismissible?: boolean;
    readonly approved?: boolean;
    readonly reason?: string;
    readonly isAutomatic?: boolean;
    /** Available decisions for this call. Absent: a plain allow / deny pair. */
    readonly options?: readonly ToolApprovalOption[];
    /** The option chosen at resolution, when options were present. */
    readonly optionId?: string;
    /** The free-form answer recorded at resolution, when one was given. */
    readonly text?: string;
    /** The questions of a `display: "questions"` request, answered together. */
    readonly questions?: readonly ToolApprovalQuestion[];
    /** The answers recorded at resolution of a `display: "questions"` request, keyed by question id. */
    readonly answers?: Readonly<Record<string, ToolApprovalAnswer>>;
    /** Terminal non-decision state: the request was cancelled or expired without a user decision. Set by the host, or by `LocalRuntime` once a later turn follows the message. */
    readonly resolution?: "cancelled" | "expired";
  };
  /** Parent message-part ID when this part belongs to a nested structure. */
  readonly parentId?: string;
  /**
   * Nested thread messages produced by this tool call, for example a sub-agent
   * conversation.
   */
  readonly messages?: readonly ThreadMessage[];
  /**
   * What the user did in this call's rendered UI, recorded so a stored
   * conversation shows the answer beside the question.
   *
   * @deprecated Experimental since 2026-09-23. Not scheduled for removal; the API may change in any release.
   */
  readonly unstable_interactions?: Unstable_ToolInteractionLog;
};

export type ThreadUserMessagePart =
  | TextMessagePart
  | ImageMessagePart
  | FileMessagePart
  | DataMessagePart
  | Unstable_AudioMessagePart;

export type ThreadAssistantMessagePart =
  | TextMessagePart
  | ReasoningMessagePart
  | ToolCallMessagePart
  | SourceMessagePart
  | FileMessagePart
  | ImageMessagePart
  | DataMessagePart
  | GenerativeUIMessagePart;

export type MessagePartStatus =
  | {
      readonly type: "running";
    }
  | {
      readonly type: "complete";
    }
  | {
      readonly type: "incomplete";
      readonly reason:
        | "cancelled"
        | "length"
        | "content-filter"
        | "other"
        | "error";
      readonly error?: unknown;
    };

export type MessagePartStreamStatus =
  | {
      readonly type: "running";
    }
  | {
      readonly type: "complete";
    }
  | {
      readonly type: "incomplete";
      readonly reason:
        | "cancelled"
        | "length"
        | "content-filter"
        | "other"
        | "error";
    };

export type ToolCallMessagePartStatus =
  | {
      /** The tool call is waiting for UI or human input before continuing. */
      readonly type: "requires-action";
      /** Reason the tool call requires action. */
      readonly reason: "tool-calls" | "interrupt";
    }
  | {
      readonly type: "incomplete";
      readonly reason: "tool-calls";
      readonly error?: ReadonlyJSONValue;
    }
  | MessagePartStatus;

export type MessageStatus =
  | {
      readonly type: "running";
    }
  | {
      readonly type: "requires-action";
      readonly reason: "tool-calls" | "interrupt";
    }
  | {
      readonly type: "complete";
      readonly reason: "stop" | "unknown";
    }
  | {
      readonly type: "incomplete";
      readonly reason:
        | "cancelled"
        | "tool-calls"
        | "length"
        | "content-filter"
        | "other"
        | "error";
      readonly error?: ReadonlyJSONValue;
    };

export type MessageTiming = {
  readonly streamStartTime: number;
  readonly firstTokenTime?: number;
  readonly totalStreamTime?: number;
  readonly tokenCount?: number;
  readonly tokensPerSecond?: number;
  readonly totalChunks: number;
  readonly toolCallCount: number;
};

export type MessageModality = "voice";

export type ThreadStep = {
  readonly messageId?: string;
  readonly usage?:
    | {
        readonly inputTokens: number;
        readonly outputTokens: number;
      }
    | undefined;
};

type MessageCommonProps = {
  readonly id: string;
  readonly createdAt: Date;
};

export type ThreadSystemMessage = MessageCommonProps & {
  readonly role: "system";
  readonly content: readonly [TextMessagePart];
  readonly metadata: {
    /** @deprecated Experimental since 2025-05-20. Not scheduled for removal; the API may change in any release. */
    readonly unstable_state?: undefined;
    /** @deprecated Experimental since 2025-01-27. Not scheduled for removal; the API may change in any release. */
    readonly unstable_annotations?: undefined;
    /** @deprecated Experimental since 2025-01-04. Not scheduled for removal; the API may change in any release. */
    readonly unstable_data?: undefined;
    readonly steps?: undefined;
    readonly submittedFeedback?: undefined;
    readonly timing?: undefined;
    readonly modality?: undefined;
    readonly custom: Record<string, unknown>;
  };
};

export type ThreadUserMessage = MessageCommonProps & {
  readonly role: "user";
  readonly content: readonly ThreadUserMessagePart[];
  readonly attachments: readonly CompleteAttachment[];
  readonly metadata: {
    /** @deprecated Experimental since 2025-05-20. Not scheduled for removal; the API may change in any release. */
    readonly unstable_state?: undefined;
    /** @deprecated Experimental since 2025-01-27. Not scheduled for removal; the API may change in any release. */
    readonly unstable_annotations?: undefined;
    /** @deprecated Experimental since 2025-01-04. Not scheduled for removal; the API may change in any release. */
    readonly unstable_data?: undefined;
    readonly steps?: undefined;
    readonly submittedFeedback?: undefined;
    readonly timing?: undefined;
    readonly isOptimistic?: boolean;
    /** Set when the message was produced by a voice session rather than typed. */
    readonly modality?: MessageModality;
    readonly custom: Record<string, unknown>;
  };
};

export type ThreadAssistantMessage = MessageCommonProps & {
  readonly role: "assistant";
  readonly content: readonly ThreadAssistantMessagePart[];
  readonly status: MessageStatus;
  readonly metadata: {
    /** The run that produced this message, matching the external store adapter's `activeRunId` for that run. */
    readonly runId?: string | undefined;
    /** @deprecated Experimental since 2025-05-20. Not scheduled for removal; the API may change in any release. */
    readonly unstable_state: ReadonlyJSONValue;
    /** @deprecated Experimental since 2025-01-27. Not scheduled for removal; the API may change in any release. */
    readonly unstable_annotations: readonly ReadonlyJSONValue[];
    /** @deprecated Experimental since 2025-01-04. Not scheduled for removal; the API may change in any release. */
    readonly unstable_data: readonly ReadonlyJSONValue[];
    readonly steps: readonly ThreadStep[];
    readonly submittedFeedback?: {
      readonly type: "positive" | "negative";
      readonly comment?: string;
    };
    readonly timing?: MessageTiming;
    /**
     * Marks a client-side optimistic placeholder. Such messages are evicted
     * once off the head branch and are never persisted.
     */
    readonly isOptimistic?: boolean;
    /** Set when the message was produced by a voice session rather than typed. */
    readonly modality?: MessageModality;
    readonly custom: Record<string, unknown>;
  };
};

type BaseThreadMessage = {
  readonly status?: ThreadAssistantMessage["status"];
  readonly metadata: {
    /** @deprecated Experimental since 2025-05-20. Not scheduled for removal; the API may change in any release. */
    readonly unstable_state?: ReadonlyJSONValue | undefined;
    /** @deprecated Experimental since 2025-01-27. Not scheduled for removal; the API may change in any release. */
    readonly unstable_annotations?: readonly ReadonlyJSONValue[] | undefined;
    /** @deprecated Experimental since 2025-01-04. Not scheduled for removal; the API may change in any release. */
    readonly unstable_data?: readonly ReadonlyJSONValue[] | undefined;
    readonly steps?: readonly ThreadStep[] | undefined;
    readonly submittedFeedback?:
      | {
          readonly type: "positive" | "negative";
          readonly comment?: string;
        }
      | undefined;
    readonly timing?: MessageTiming | undefined;
    readonly isOptimistic?: boolean;
    readonly modality?: MessageModality | undefined;
    readonly custom: Record<string, unknown>;
  };
  readonly attachments?: ThreadUserMessage["attachments"];
};

export type ThreadMessage = BaseThreadMessage &
  (ThreadSystemMessage | ThreadUserMessage | ThreadAssistantMessage);

export type MessageRole = ThreadMessage["role"];

export type RunConfig = {
  readonly custom?: Record<string, unknown>;
};

export type AppendMessage = Omit<ThreadMessage, "id"> & {
  parentId: string | null;

  /** The ID of the message that was edited or undefined. */
  sourceId: string | null;
  runConfig: RunConfig | undefined;
  startRun?: boolean | undefined;
  /** Process this message next; only meaningful for queue-capable runtimes. */
  steer?: boolean | undefined;
};
