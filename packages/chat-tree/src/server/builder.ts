import type {
  ContentNode,
  ConversationNode,
  MessageNode,
  ProseNode,
  ReasoningNode,
  ToolCallNode,
  ToolResultNode,
} from "../nodes.ts";
import { parsePartialJson } from "./partial-json.ts";
import { proseOf } from "./prose.ts";

/** Markdown to hast for one prose or reasoning node, called with its whole text so far each time. */
type ProseParser = (markdown: string) => Promise<ProseNode["children"]>;

interface Text {
  markdown: string;
  parse: ProseParser;
}

interface Pending {
  message: number;
  index: number;
  markdown: string;
  parse: ProseParser;
}

let generated = 0;
export const nextId = (prefix: string) =>
  `${prefix}-${Date.now().toString(36)}-${(generated++).toString(36)}`;

/**
 * Builds a conversation's tree from what a model streams, without changing a
 * tree it gave out: each change copies only the path to it, so the trees
 * before and after share every other node and diffing them costs about the
 * change. Text arrives as markdown and is kept here; the tree holds it as
 * hast once `parse` runs, which a conversation calls once per frame, so the
 * deltas of a frame are parsed together.
 */
export class ConversationBuilder {
  tree: ConversationNode;
  /** Content by the stream's key for it (a text id, a tool call id), in the last message. */
  private readonly content = new Map<string, number>();
  private readonly texts = new Map<string, Text>();
  private readonly argsText = new Map<string, string>();
  /** Texts appended to since the last parse. */
  private pending = new Map<string, Pending>();
  private readonly parser: () => ProseParser;

  constructor(
    tree: ConversationNode,
    { parser = () => proseOf }: { parser?: () => ProseParser } = {},
  ) {
    this.tree = tree;
    this.parser = parser;
  }

  private get message(): MessageNode | undefined {
    return this.tree.children.at(-1);
  }

  setStatus(status: ConversationNode["status"], error?: string): void {
    const { error: _, ...rest } = this.tree;
    this.tree = {
      ...rest,
      status,
      ...(error !== undefined && { error }),
    };
  }

  private addMessage(message: MessageNode): void {
    this.content.clear();
    this.texts.clear();
    this.argsText.clear();
    this.tree = { ...this.tree, children: [...this.tree.children, message] };
  }

  /** Text as written: drawn as it is, not as markdown. */
  addUserMessage(text: string, id = nextId("user")): void {
    this.addMessage({
      type: "message",
      id,
      role: "user",
      children: [{ type: "prose", children: [{ type: "text", value: text }] }],
    });
  }

  /** Starts the assistant's message, unless the last message is the assistant's already. */
  startAssistant(id = nextId("assistant")): void {
    if (this.message?.role === "assistant") return;
    this.addMessage({ type: "message", id, role: "assistant", children: [] });
  }

  private setMessage(message: MessageNode): void {
    const children = this.tree.children.slice();
    children[children.length - 1] = message;
    this.tree = { ...this.tree, children };
  }

  private add(key: string, node: ContentNode): void {
    this.startAssistant();
    const message = this.message!;
    this.content.set(key, message.children.length);
    this.setMessage({ ...message, children: [...message.children, node] });
  }

  private update<T extends ContentNode>(
    key: string,
    change: (node: T) => T,
  ): void {
    const index = this.content.get(key);
    if (index !== undefined)
      this.updateAt(this.tree.children.length - 1, index, change);
  }

  private updateAt<T extends ContentNode>(
    at: number,
    index: number,
    change: (node: T) => T,
  ): void {
    const message = this.tree.children[at];
    if (message === undefined) return;
    const children = message.children.slice();
    children[index] = change(children[index] as T);
    const messages = this.tree.children.slice();
    messages[at] = { ...message, children };
    this.tree = { ...this.tree, children: messages };
  }

  /** Appends markdown to the prose or reasoning `key`, starting it if new. The tree shows it after the next `parse`. */
  appendText(kind: "prose" | "reasoning", key: string, delta: string): void {
    const id = `${kind}:${key}`;
    if (!this.content.has(id)) this.add(id, { type: kind, children: [] });
    let text = this.texts.get(id);
    if (!text)
      this.texts.set(id, (text = { markdown: "", parse: this.parser() }));
    if (delta === "") return;
    text.markdown += delta;
    this.pending.set(id, {
      message: this.tree.children.length - 1,
      index: this.content.get(id)!,
      markdown: text.markdown,
      parse: text.parse,
    });
  }

  /** Parses the text appended since the last call into its prose and reasoning nodes. */
  async parse(): Promise<void> {
    const pending = this.pending;
    this.pending = new Map();
    for (const { message, index, markdown, parse } of pending.values()) {
      const children = await parse(markdown);
      this.updateAt<ProseNode | ReasoningNode>(message, index, (node) => ({
        ...node,
        children,
      }));
    }
  }

  startToolCall(id: string, name: string): void {
    if (this.content.has(`call:${id}`)) return;
    this.add(`call:${id}`, {
      type: "tool-call",
      id,
      name,
      args: {},
      status: "streaming",
      children: [],
    });
  }

  /** Appends JSON text to a call's args, which hold what parses so far. */
  appendToolArgs(id: string, delta: string): void {
    const text = (this.argsText.get(id) ?? "") + delta;
    this.argsText.set(id, text);
    const args = parsePartialJson(text);
    if (args !== undefined)
      this.update<ToolCallNode>(`call:${id}`, (call) => ({ ...call, args }));
  }

  /** The call's args are complete: it runs until its result comes. */
  setToolArgs(id: string, name: string, args?: unknown): void {
    this.startToolCall(id, name);
    this.update<ToolCallNode>(`call:${id}`, (call) => ({
      ...call,
      ...(args !== undefined && { args }),
      status: "running",
    }));
  }

  setToolResult(id: string, result: { value: unknown } | { error: string }) {
    const node: ToolResultNode =
      "error" in result
        ? { type: "tool-result", error: result.error }
        : { type: "tool-result", value: result.value };
    this.update<ToolCallNode>(`call:${id}`, (call) => ({
      ...call,
      status: "error" in result ? "failed" : "done",
      children: [node],
    }));
  }
}

export const emptyConversation = (id: string): ConversationNode => ({
  type: "conversation",
  id,
  status: "idle",
  children: [],
});
