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

export type ConversationStatus = "idle" | "running" | "error";

export interface ConversationNode extends Parent {
  type: "conversation";
  id: string;
  status: ConversationStatus;
  error?: string;
  children: MessageNode[];
}

export interface MessageNode extends Parent {
  type: "message";
  id: string;
  role: "user" | "assistant";
  children: ContentNode[];
}

export type ContentNode = ProseNode | ReasoningNode | ToolCallNode;

/** What the model wrote, as hast (markdown parsed on the server). */
export interface ProseNode extends Parent {
  type: "prose";
  children: ElementContent[];
}

/** What the model thought, as hast. */
export interface ReasoningNode extends Parent {
  type: "reasoning";
  children: ElementContent[];
}

/** `streaming` while its args arrive, `running` until its result does. The trajectory tree's `done` and `failed` end it. */
export type ToolCallStatus = "streaming" | "running" | "done" | "failed";

/** A tool call: its args as parsed so far, and its result once it has one. */
export interface ToolCallNode extends Parent {
  type: "tool-call";
  id: string;
  name: string;
  args: unknown;
  status: ToolCallStatus;
  children: [] | [ToolResultNode];
}

export interface ToolResultNode extends Node {
  type: "tool-result";
  value?: unknown;
  error?: string;
}

export type ChatTreeNode =
  | ConversationNode
  | MessageNode
  | ContentNode
  | ToolResultNode;
