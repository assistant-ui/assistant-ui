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

let generated = 0;
export const nextId = (prefix: string) =>
  `${prefix}-${Date.now().toString(36)}-${(generated++).toString(36)}`;

/**
 * Builds a conversation's tree from what a model streams, without changing a
 * tree it gave out: each change copies only the path to it, so the trees
 * before and after share every other node and diffing them costs about the
 * change. Text arrives as markdown and is kept here; the tree holds it as
 * hast, parsed again on each delta.
 */
export class ConversationBuilder {
  tree: ConversationNode;
  /** Content by the stream's key for it (a text id, a tool call id), in the last message. */
  private readonly content = new Map<string, number>();
  private readonly markdown = new Map<string, string>();
  private readonly argsText = new Map<string, string>();

  constructor(tree: ConversationNode) {
    this.tree = tree;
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
    this.markdown.clear();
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
  ): boolean {
    const index = this.content.get(key);
    const message = this.message;
    if (index === undefined || message === undefined) return false;
    const children = message.children.slice();
    children[index] = change(children[index] as T);
    this.setMessage({ ...message, children });
    return true;
  }

  /** Appends markdown to the prose or reasoning `key`, starting it if new. */
  async appendText(
    kind: "prose" | "reasoning",
    key: string,
    delta: string,
  ): Promise<void> {
    const id = `${kind}:${key}`;
    if (!this.content.has(id)) this.add(id, { type: kind, children: [] });
    const markdown = (this.markdown.get(id) ?? "") + delta;
    this.markdown.set(id, markdown);
    if (delta === "") return;
    const children = await proseOf(markdown);
    this.update<ProseNode | ReasoningNode>(id, (node) => ({
      ...node,
      children,
    }));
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
