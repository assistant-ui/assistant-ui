import { BaseEvent } from "@ag-ui/core";

import { UIMessageChunk } from "ai";

import { Element, ElementContent } from "hast";

import { ComponentType, ReactNode } from "react";

import { Node, Parent } from "unist";

type ChatTreeNode = ConversationNode | MessageNode | ContentNode | ToolResultNode;

declare function ChatTreeRenderer(_param0: ChatTreeRendererProps): import("react").JSX.Element;

type ChatTreeRendererProps = Omit<TreeRendererProps, "nameOf" | "propsOf">;

declare function CodeTokens(_param1: {
  node: Element;
  children?: ReactNode;
} & Record<string, unknown>): import("react").JSX.Element;

type ContentNode = ProseNode | ReasoningNode | ToolCallNode;

declare class Conversation {
  #private;
  readonly builder: ConversationBuilder;
  constructor(id: string, options?: ConversationOptions);
  get tree(): ConversationNode;
  get running(): boolean;
  changed(): Promise<void> | undefined;
  flush(): Promise<void>;
  run(message: {
    id: string;
    text: string;
  }, source: (builder: ConversationBuilder, changed: () => Promise<void> | undefined) => Promise<void>): Response;
  follow(): ReadableStream<Uint8Array>;
  response(init?: ResponseInit): Response;
}

declare class ConversationBuilder {
  #private;
  tree: ConversationNode;
  constructor(tree: ConversationNode, _param2?: {
    parser?: (id: string) => ProseParser;
  });
  setStatus(status: ConversationNode["status"], error?: string): void;
  addUserMessage(text: string, id?: string): void;
  startAssistant(id?: string): void;
  appendText(kind: "prose" | "reasoning", key: string, delta: string): void;
  endText(kind: "prose" | "reasoning", key: string): void;
  endTexts(): void;
  parse(): Promise<void>;
  startToolCall(id: string, name: string): void;
  appendToolArgs(id: string, delta: string): void;
  setToolArgs(id: string, name: string, args?: unknown): void;
  requestToolApproval(id: string): void;
  setToolResult(id: string, result: {
    value: unknown;
    preliminary?: boolean;
  } | {
    error: string;
  }): void;
}

interface ConversationNode extends Parent {
  type: "conversation";
  id: string;
  status: ConversationStatus;
  error?: string;
  children: MessageNode[];
}

interface ConversationOptions {
  flushMs?: number;
  onError?: (error: unknown) => void;
}

type ConversationStatus = "error" | "idle" | "running";

declare class ConversationStore {
  #private;
  constructor(options?: ConversationOptions);
  get(id: string): Conversation;
}

interface DiffOptions {
  key?: (node: Json) => unknown;
}

type Json = Record<string, unknown>;

type Listener = () => void;

interface MessageNode extends Parent {
  type: "message";
  id: string;
  role: "assistant" | "user";
  children: ContentNode[];
}

type MountOp = {
  op: "mount";
  value: unknown;
};

interface ProseNode extends Parent {
  type: "prose";
  children: ElementContent[];
}

type ProseParser = (markdown: string, final: boolean) => Promise<ProseNode["children"]>;

interface ReasoningNode extends Parent {
  type: "reasoning";
  children: ElementContent[];
}

type StatepatchOp = MountOp | {
  op: "add";
  path: StatepatchPath;
  value: unknown;
} | {
  op: "replace";
  path: StatepatchPath;
  value: unknown;
} | {
  op: "remove";
  path: StatepatchPath;
};

type StatepatchPath = readonly (string | number)[];

declare const TREE_STREAM_HEADERS: {
  readonly "content-type": "text/event-stream";
  readonly "cache-control": "no-cache";
  readonly connection: "keep-alive";
};

interface ToolCallNode extends Parent {
  type: "tool-call";
  id: string;
  name: string;
  args: unknown;
  status: ToolCallStatus;
  children: [
  ] | [
    ToolResultNode
  ];
}

type ToolCallStatus = "approval-requested" | "connection-lost" | "done" | "failed" | "running" | "streaming";

type ToolResultNode = Node & {
  type: "tool-result";
} & ({
  value: unknown;
  error?: never;
} | {
  error: string;
  value?: never;
});

interface TreeChat {
  tree: TreeStore<ConversationNode>;
  status: ConversationStatus | "connecting";
  send: (text: string) => Promise<void>;
}

type TreeComponentProps<N extends Node = Node> = {
  node: N;
  children?: ReactNode;
} & Record<string, unknown>;

type TreeComponents = Partial<Record<string, ComponentType<TreeComponentProps<any>>>>;

interface TreeRendererProps {
  tree: TreeStore | Node;
  components?: TreeComponents;
  deep?: readonly string[];
  nameOf?: (node: Node) => string;
  propsOf?: (node: Node) => Record<string, unknown> | undefined;
  path?: string;
}

declare class TreeStore<T extends Node = Node> {
  #private;
  constructor(tree?: T, _param3?: TreeStoreOptions);
  get(): T | undefined;
  nodeAt(indexes: readonly number[]): Node | undefined;
  subscribe(indexes: readonly number[], listener: Listener, deep?: boolean): () => void;
  apply(ops: readonly StatepatchOp[]): void;
  set(tree: T): void;
}

interface TreeStoreOptions {
  key?: DiffOptions["key"];
}

declare function decodeFrames(body: ReadableStream<Uint8Array>): ReadableStream<StatepatchOp[]>;

declare const diffOptions: {
  readonly key: (node: {
    id?: unknown;
  }) => unknown;
};

declare const emptyConversation: (id: string) => ConversationNode;

declare const encodeFrame: (ops: readonly StatepatchOp[]) => Uint8Array;

declare const fromAgUiEvents: (events: AsyncIterable<BaseEvent>) => (builder: ConversationBuilder, changed: () => void | Promise<void>) => Promise<void>;

declare const fromUIMessageStream: (stream: ReadableStream<UIMessageChunk>) => (builder: ConversationBuilder, changed: () => void | Promise<void>) => Promise<void>;

declare namespace entry_root_exports {
  export { ChatTreeNode, ContentNode, ConversationNode, ConversationStatus, MessageNode, ProseNode, ReasoningNode, StatepatchOp, TREE_STREAM_HEADERS, ToolCallNode, ToolCallStatus, ToolResultNode, decodeFrames, diffOptions, encodeFrame };
}

declare namespace entry_react_exports {
  export { ChatTreeRenderer, ChatTreeRendererProps, CodeTokens, TreeChat, useTreeChat };
}

declare namespace entry_server_exports {
  export { Conversation, ConversationBuilder, ConversationOptions, ConversationStore, emptyConversation, fromAgUiEvents, fromUIMessageStream };
}

declare function useTreeChat(_param4: {
  api: string;
  id: string;
}): TreeChat;

export { entry_react_exports as entry_react, entry_root_exports as entry_root, entry_server_exports as entry_server };
