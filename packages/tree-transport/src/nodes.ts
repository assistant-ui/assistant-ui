import type { Literal, Node, Parent } from "unist";

/**
 * The thread tree: one run of a chat as a small unist tree, streamed as
 * statepatch. A run's `thread` holds the messages it writes (usually one
 * assistant message), each message its parts in order. Text grows by appends
 * at the end of a `value`, a part arrives as an append at the end of
 * `children`, and a tool's result is a `result` child of its `call`, as in
 * the trajectory tree.
 */

/** A run: the messages it writes, its status, and an agent's shared state. */
export interface ThreadNode extends Parent {
  type: "thread";
  /** The run's id, where the protocol has one (AG-UI's runId). */
  runId?: string;
  /** The thread's id, where the protocol has one (AG-UI's threadId, the AI SDK's chat id). */
  threadId?: string;
  status: RunStatus;
  /** What ended the run: the model's finish reason, or the error. */
  finishReason?: string;
  error?: string;
  /** An agent's shared state (AG-UI): STATE_DELTA patches it in place. */
  state?: unknown;
  children: MessageNode[];
}

export type RunStatus = "running" | "done" | "error" | "aborted";

export interface MessageNode extends Parent {
  type: "message";
  id: string;
  role: "user" | "assistant" | "system";
  metadata?: unknown;
  children: PartNode[];
}

export type PartNode =
  | TextNode
  | ReasoningNode
  | StepNode
  | CallNode
  | SourceNode
  | FileNode
  | DataNode;

export type PartState = "streaming" | "done";

/** Text as written (markdown); its `value` grows by appends while `state` is streaming. */
export interface TextNode extends Literal {
  type: "text";
  value: string;
  /** The stream's own id for it (an AG-UI messageId, an AI SDK text id), when it has one. */
  id?: string;
  state?: PartState;
  providerMetadata?: unknown;
}

export interface ReasoningNode extends Literal {
  type: "reasoning";
  value: string;
  id?: string;
  state?: PartState;
  providerMetadata?: unknown;
}

/** Where a model step starts. */
export interface StepNode extends Node {
  type: "step";
  /** AG-UI's stepName. */
  name?: string;
}

export type CallState =
  | "input-streaming"
  | "input-available"
  | "approval-requested"
  | "approval-responded"
  | "output-available"
  | "output-error"
  | "output-denied";

/** A tool call: its input as JSON text (it grows by appends while streaming), and its result once it has one. */
export interface CallNode extends Parent {
  type: "call";
  id: string;
  tool: string;
  input: string;
  state: CallState;
  /** A tool the client does not know the type of (AI SDK `dynamic-tool`). */
  dynamic?: true;
  providerExecuted?: true;
  title?: string;
  approval?: { id: string; approved?: boolean; reason?: string };
  providerMetadata?: unknown;
  children: [] | [ResultNode];
}

export interface ResultNode extends Node {
  type: "result";
  /** The stream's own id for it (AG-UI's tool message id), when it has one. */
  id?: string;
  value?: unknown;
  error?: string;
  preliminary?: true;
}

export type SourceNode = Node &
  (
    | {
        type: "source";
        sourceType: "url";
        id: string;
        url: string;
        title?: string;
      }
    | {
        type: "source";
        sourceType: "document";
        id: string;
        title: string;
        mediaType: string;
        filename?: string;
      }
  ) & { providerMetadata?: unknown };

export interface FileNode extends Node {
  type: "file";
  url: string;
  mediaType: string;
  filename?: string;
  reasoning?: true;
  providerMetadata?: unknown;
}

/** App data (an AI SDK `data-*` part); a part with an `id` is updated in place. */
export interface DataNode extends Node {
  type: "data";
  name: string;
  id?: string;
  value: unknown;
}

export const emptyThread = (
  fields: Partial<Omit<ThreadNode, "type" | "children">> = {},
): ThreadNode => ({
  type: "thread",
  status: "running",
  ...fields,
  children: [],
});
