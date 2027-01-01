import type { ElementContent } from "hast";
import type { Node, Parent } from "unist";

/**
 * The chat tree: a conversation as a small unist tree of semantic nodes
 * (conversation, message, prose, reasoning, tool-call, tool-result), with
 * everything people read inside prose and reasoning as hast. The server
 * parses and highlights; the client only picks a component for each node.
 *
 * Code is a hast `code` element with a `language-xx` class and its colors in
 * `data.tokens` (`[gap, length, class]` triples), as in the trajectory tree.
 */

/** Experimental: any release can change it. */
export type ConversationStatus = "idle" | "running" | "error";

/** Experimental: any release can change it. */
export interface ConversationNode extends Parent {
  type: "conversation";
  id: string;
  status: ConversationStatus;
  error?: string;
  children: MessageNode[];
}

/** Experimental: any release can change it. */
export interface MessageNode extends Parent {
  type: "message";
  id: string;
  role: "user" | "assistant";
  children: ContentNode[];
}

/** Experimental: any release can change it. */
export type ContentNode = ProseNode | ReasoningNode | ToolCallNode;

/**
 * What the model wrote, as hast (markdown parsed on the server).
 *
 * Experimental: any release can change it.
 */
export interface ProseNode extends Parent {
  type: "prose";
  children: ElementContent[];
}

/**
 * What the model thought, as hast.
 *
 * Experimental: any release can change it.
 */
export interface ReasoningNode extends Parent {
  type: "reasoning";
  children: ElementContent[];
}

/**
 * `streaming` while its args arrive, `running` until its result does, or `approval-requested` while it waits for someone to allow it. `connection-lost` is the client's own: `useTreeChat` lost the stream of an unfinished call, which may still be going. The trajectory tree's `done` and `failed` end it.
 *
 * Experimental: any release can change it.
 */
export type ToolCallStatus =
  | "streaming"
  | "running"
  | "approval-requested"
  | "connection-lost"
  | "done"
  | "failed";

/**
 * A tool call: its args as parsed so far, and its result once it has one.
 *
 * Experimental: any release can change it.
 */
export interface ToolCallNode extends Parent {
  type: "tool-call";
  id: string;
  name: string;
  args: unknown;
  status: ToolCallStatus;
  children: [] | [ToolResultNode];
}

/**
 * What a tool call gave: its `value`, or the `error` that failed it.
 *
 * Experimental: any release can change it.
 */
export type ToolResultNode = Node & { type: "tool-result" } & (
    | { value: unknown; error?: never }
    | { error: string; value?: never }
  );

/** Experimental: any release can change it. */
export type ChatTreeNode =
  | ConversationNode
  | MessageNode
  | ContentNode
  | ToolResultNode;
