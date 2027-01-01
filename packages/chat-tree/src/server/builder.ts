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
import { proseSession } from "./prose-session.ts";

/** Markdown to hast for one prose or reasoning node, called with its whole text so far each time (line endings as `\n`), and `final` once the text has ended. */
type ProseParser = (
  markdown: string,
  final: boolean,
) => Promise<ProseNode["children"]>;

interface Text {
  message: number;
  index: number;
  markdown: string;
  parse: ProseParser;
  ended: boolean;
}

/** `value` as the client will read it; what JSON cannot hold throws here, in the run, not while its frame is made. */
const asJson = (value: unknown): unknown =>
  JSON.parse(JSON.stringify(value) ?? "null");

/** `id` as part of an HTML id, different for every `id`: a lone surrogate, which `encodeURIComponent` throws on, becomes `%u` and its code. */
const encodeId = (id: string): string =>
  id
    .split(/(\p{Surrogate})/u)
    .map((part, i) =>
      i % 2 === 1
        ? `%u${part.charCodeAt(0).toString(16)}`
        : encodeURIComponent(part),
    )
    .join("");

let generated = 0;
const nextId = (prefix: string) =>
  `${prefix}-${Date.now().toString(36)}-${(generated++).toString(36)}`;

/**
 * Builds a conversation's tree from what a model streams, without changing a
 * tree it gave out: each change copies only the path to it, so the trees
 * before and after share every other node and diffing them costs about the
 * change. Text arrives as markdown and is kept here; the tree holds it as
 * hast once `parse` runs, which a conversation calls once per frame, so the
 * deltas of a frame are parsed together.
 *
 * Experimental: any release can change it.
 */
export class ConversationBuilder {
  tree: ConversationNode;
  /** Content by the stream's key for it (a text id, a tool call id), in the last message. */
  private readonly content = new Map<string, number>();
  private readonly texts = new Map<string, Text>();
  private readonly argsText = new Map<string, string>();
  /** Texts appended to or ended since the last parse. */
  private pending = new Set<Text>();
  /** Calls whose args grew since the last parse. */
  private readonly pendingArgs = new Set<string>();
  /** A parser for the text at `id`, its conversation and path in the tree (`id:message-index`), which scopes its footnote ids. */
  private readonly parser: (id: string) => ProseParser;

  constructor(
    tree: ConversationNode,
    { parser = proseSession }: { parser?: (id: string) => ProseParser } = {},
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
    this.endTexts();
    this.parseArgs();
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

  /**
   * Appends markdown to the prose or reasoning `key`, starting it if new. The
   * tree shows it after the next `parse`. A key whose text has ended starts a
   * new one: providers number texts per step, so ids repeat after a tool call.
   */
  appendText(kind: "prose" | "reasoning", key: string, delta: string): void {
    const id = `${kind}:${key}`;
    let text = this.texts.get(id);
    if (!text || text.ended) {
      this.add(id, { type: kind, children: [] });
      const message = this.tree.children.length - 1;
      const index = this.content.get(id)!;
      this.texts.set(
        id,
        (text = {
          message,
          index,
          markdown: "",
          parse: this.parser(`${encodeId(this.tree.id)}:${message}-${index}`),
          ended: false,
        }),
      );
    }
    if (delta === "") return;
    text.markdown += delta;
    this.pending.add(text);
  }

  /** The prose or reasoning `key` is complete: the next `parse` no longer closes syntax left open at its end. */
  endText(kind: "prose" | "reasoning", key: string): void {
    const text = this.texts.get(`${kind}:${key}`);
    if (!text || text.ended) return;
    text.ended = true;
    this.pending.add(text);
  }

  /** Ends every text of the last message, as when its stream ends without saying so. */
  endTexts(): void {
    for (const text of this.texts.values()) {
      if (text.ended) continue;
      text.ended = true;
      this.pending.add(text);
    }
  }

  private parseArgs(): void {
    for (const id of this.pendingArgs) {
      const args = parsePartialJson(this.argsText.get(id)!);
      if (args !== undefined)
        this.update<ToolCallNode>(`call:${id}`, (call) => ({ ...call, args }));
    }
    this.pendingArgs.clear();
  }

  /** Parses what grew or ended since the last call: texts into their prose and reasoning nodes, and tool calls' args. */
  async parse(): Promise<void> {
    this.parseArgs();
    const pending = this.pending;
    this.pending = new Set();
    for (const { message, index, markdown, parse, ended } of pending) {
      const children = await parse(
        markdown.includes("\r") ? markdown.replace(/\r\n?/g, "\n") : markdown,
        ended,
      );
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

  /** Appends JSON text to a call's args, which hold what parses so far after the next `parse`. */
  appendToolArgs(id: string, delta: string): void {
    this.argsText.set(id, (this.argsText.get(id) ?? "") + delta);
    this.pendingArgs.add(id);
  }

  /** The call's args are complete: it runs until its result comes. */
  setToolArgs(id: string, name: string, args?: unknown): void {
    this.startToolCall(id, name);
    if (args === undefined) this.parseArgs();
    else this.pendingArgs.delete(id);
    this.update<ToolCallNode>(`call:${id}`, (call) => ({
      ...call,
      ...(args !== undefined && { args: asJson(args) }),
      status: "running",
    }));
  }

  /** The call waits for someone to allow it, and has not run. */
  requestToolApproval(id: string): void {
    this.update<ToolCallNode>(`call:${id}`, (call) => ({
      ...call,
      status: "approval-requested",
    }));
  }

  /** Sets a call's result, which ends it unless `preliminary`: then it runs on until the next one. */
  setToolResult(
    id: string,
    result: { value: unknown; preliminary?: boolean } | { error: string },
  ): void {
    const node: ToolResultNode =
      "error" in result
        ? { type: "tool-result", error: result.error }
        : { type: "tool-result", value: asJson(result.value) };
    this.update<ToolCallNode>(`call:${id}`, (call) => ({
      ...call,
      status:
        "error" in result ? "failed" : result.preliminary ? "running" : "done",
      children: [node],
    }));
  }
}

/** Experimental: any release can change it. */
export const emptyConversation = (id: string): ConversationNode => ({
  type: "conversation",
  id,
  status: "idle",
  children: [],
});
