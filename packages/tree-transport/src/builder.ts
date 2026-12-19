import type { CallNode, MessageNode, PartNode, ThreadNode } from "./nodes.ts";

/**
 * Builds a run's tree from a protocol's events without changing a tree it
 * gave out: each change copies only the path to it, so the tree before and
 * after share every other node and diffing them costs about the change.
 * Parts are found by the stream's ids for them (`key`): a text's id, a call's
 * toolCallId.
 */
export class ThreadBuilder {
  thread: ThreadNode;
  private readonly parts = new Map<string, number>();

  constructor(thread: ThreadNode) {
    this.thread = thread;
    const last = this.message;
    if (last !== undefined) this.indexParts(last);
  }

  get message(): MessageNode | undefined {
    return this.thread.children[this.thread.children.length - 1];
  }

  setThread(fields: Partial<Omit<ThreadNode, "type" | "children">>): void {
    this.thread = { ...this.thread, ...fields };
  }

  /** Starts a message, unless the last one has this id; then it continues that one. */
  startMessage(
    id: string,
    role: MessageNode["role"] = "assistant",
    metadata?: unknown,
  ): MessageNode {
    const last = this.message;
    if (last?.id === id) {
      if (metadata !== undefined) this.setMessage({ ...last, metadata });
      return this.message!;
    }
    this.parts.clear();
    const message: MessageNode = {
      type: "message",
      id,
      role,
      ...(metadata !== undefined && { metadata }),
      children: [],
    };
    this.thread = {
      ...this.thread,
      children: [...this.thread.children, message],
    };
    return message;
  }

  setMessage(message: MessageNode): void {
    const children = this.thread.children.slice();
    children[children.length - 1] = message;
    this.thread = { ...this.thread, children };
  }

  /** The message parts go into: the last one, or a new assistant message named `fallbackId`. */
  ensureMessage(fallbackId: () => string): MessageNode {
    return this.message?.role === "assistant"
      ? this.message
      : this.startMessage(fallbackId());
  }

  addPart(part: PartNode, key?: string): number {
    const message = this.message;
    if (message === undefined)
      throw new Error("tree-transport: a part before any message");
    const index = message.children.length;
    this.setMessage({ ...message, children: [...message.children, part] });
    if (key !== undefined) this.parts.set(key, index);
    return index;
  }

  indexOf(key: string): number | undefined {
    return this.parts.get(key);
  }

  part<T extends PartNode = PartNode>(key: string): T | undefined {
    const index = this.parts.get(key);
    return index === undefined
      ? undefined
      : (this.message?.children[index] as T | undefined);
  }

  /** Replaces the part named `key` with what `change` returns. */
  updatePart<T extends PartNode>(key: string, change: (part: T) => T): boolean {
    const index = this.parts.get(key);
    const message = this.message;
    if (index === undefined || message === undefined) return false;
    const children = message.children.slice();
    children[index] = change(children[index] as T);
    this.setMessage({ ...message, children });
    return true;
  }

  /** Drops the parts after the last step boundary (a step the model started over). */
  resetStep(): void {
    const message = this.message;
    if (message === undefined) return;
    let at = message.children.length;
    while (at > 0 && message.children[at - 1]!.type !== "step") at--;
    this.setMessage({ ...message, children: message.children.slice(0, at) });
    this.indexParts(this.message!);
  }

  private indexParts(message: MessageNode): void {
    this.parts.clear();
    message.children.forEach((part, index) => {
      if (part.type === "call") this.parts.set(callKey(part.id), index);
      else if ("id" in part && typeof part.id === "string")
        this.parts.set(`${part.type}:${part.id}`, index);
    });
  }
}

export const callKey = (id: string) => `call:${id}`;

export const setResult = (
  call: CallNode,
  result: CallNode["children"][0] & object,
  state: CallNode["state"],
): CallNode => ({ ...call, state, children: [result] });
