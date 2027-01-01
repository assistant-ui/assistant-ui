import { diffTrees } from "unist-util-statepatch";
import type { ConversationNode } from "../nodes.ts";
import { diffOptions, encodeFrame, TREE_STREAM_HEADERS } from "../wire.ts";
import { ConversationBuilder, emptyConversation } from "./builder.ts";

/** Experimental: any release can change it. */
export interface ConversationOptions {
  /**
   * Waits this many milliseconds after a change before sending it, so the
   * changes in between go as one frame and their text is parsed once.
   * Defaults to 50; 0 parses and sends a frame per change. A frame that took
   * long to make (a long code block is highlighted whole each time) makes the
   * next one wait up to a second longer.
   */
  flushMs?: number;
  /** Called with what a failed run or frame threw; the browser only learns that the run failed. Defaults to `console.error`. */
  onError?: (error: unknown) => void;
}

/** What a conversation's `error` says: the thrown message can hold what a user should not read. */
const RUN_FAILED = "Something went wrong.";

/** The result of a call that was unfinished when its run failed. */
const TOOL_INTERRUPTED = "The run failed before this tool finished.";

const MESSAGE_ID = /^[\w-]{1,64}$/;

/** Frames a follower may leave unread before it is dropped; it can come back to a mount of the tree. */
const MAX_UNREAD_FRAMES = 1000;

/**
 * One conversation on the server: its tree, and the clients that follow it.
 * A client's stream starts with a mount of the tree as sent so far, then
 * gets every frame until the run going ends; a client that reconnects mid-run
 * (or a second tab) needs nothing replayed.
 *
 * Experimental: any release can change it.
 */
export class Conversation {
  readonly builder: ConversationBuilder;
  private sent: ConversationNode;
  private readonly followers = new Set<
    ReadableStreamDefaultController<Uint8Array>
  >();
  private timer: ReturnType<typeof setTimeout> | undefined;
  private flushing: Promise<void> = Promise.resolve();
  private readonly flushMs: number;
  private readonly onError: (error: unknown) => void;
  /** A change waits for the next frame: its timer runs, or starts once the frame being made is sent. */
  private waiting = false;
  /** How long the last frame took to make, in milliseconds. */
  private cost = 0;
  /** From a run's start until its last frame is sent and its followers are closed, which is after its status leaves `running`. */
  private active = false;

  constructor(id: string, options: ConversationOptions = {}) {
    this.builder = new ConversationBuilder(emptyConversation(id));
    this.sent = this.builder.tree;
    this.flushMs = options.flushMs ?? 50;
    this.onError = options.onError ?? ((error) => console.error(error));
  }

  get tree(): ConversationNode {
    return this.builder.tree;
  }

  get running(): boolean {
    return this.active;
  }

  /** Sends what changed: now (the promise settles once it is sent), or after `flushMs` and any frame still being made. */
  changed(): Promise<void> | undefined {
    if (this.flushMs === 0) return this.flush();
    if (this.waiting) return undefined;
    this.waiting = true;
    void this.flushing.then(() => {
      if (!this.waiting) return;
      this.timer ??= setTimeout(
        () => void this.flush().catch(() => {}),
        // Twice the last frame's cost keeps making frames under a third of the time.
        Math.max(this.flushMs, Math.min(this.cost * 2, 1000)),
      );
    });
    return undefined;
  }

  /** Parses the text that came since the last frame and sends what changed, after any frame still being made. */
  flush(): Promise<void> {
    if (this.timer !== undefined) clearTimeout(this.timer);
    this.timer = undefined;
    this.waiting = false;
    const sent = this.flushing.then(() => this.send());
    this.flushing = sent.catch((error) => this.onError(error)).catch(() => {});
    return sent;
  }

  private async send(): Promise<void> {
    const start = performance.now();
    await this.builder.parse();
    const tree = this.builder.tree;
    if (tree === this.sent) return;
    const ops = diffTrees(this.sent, tree, diffOptions);
    this.sent = tree;
    this.cost = performance.now() - start;
    if (ops.length === 0) return;
    const frame = encodeFrame(ops);
    for (const follower of this.followers) {
      if ((follower.desiredSize ?? 0) > -MAX_UNREAD_FRAMES) {
        follower.enqueue(frame);
        continue;
      }
      this.followers.delete(follower);
      follower.error(new Error("chat-tree: the client reads too slowly"));
    }
  }

  /**
   * Runs `source` (a function that writes into the builder as its stream
   * arrives) as the conversation's next run, after the user's `message`, and
   * answers with the stream of the tree from there on. The page picks the
   * message's `id`: letters, digits, `-` and `_`, 64 at most, and none the
   * conversation has already; any other is refused.
   */
  run(
    message: { id: string; text: string },
    source: (
      builder: ConversationBuilder,
      changed: () => Promise<void> | undefined,
    ) => Promise<void>,
  ): Response {
    if (this.running) return new Response("a run is going", { status: 409 });
    const { id, text } = message;
    if (typeof id !== "string" || !MESSAGE_ID.test(id))
      return new Response("the message's id is not valid", { status: 400 });
    if (this.tree.children.some((existing) => existing.id === id))
      return new Response("the conversation has this message", { status: 409 });
    this.active = true;
    this.builder.addUserMessage(text, id);
    this.builder.setStatus("running");
    // Nobody follows between runs, so the first mount holds the message and says `running`.
    this.sent = this.tree;
    const response = this.response();
    void (async () => {
      try {
        await source(this.builder, () => this.changed());
        this.builder.endTexts();
        this.builder.setStatus("idle");
      } catch (error) {
        this.builder.endTexts();
        this.failUnfinishedCalls();
        this.builder.setStatus("error", RUN_FAILED);
        this.onError(error);
      } finally {
        await this.flush().catch(() => {});
        for (const follower of this.followers) follower.close();
        this.followers.clear();
        this.active = false;
      }
    })();
    return response;
  }

  private failUnfinishedCalls(): void {
    for (const node of this.tree.children.at(-1)?.children ?? [])
      if (
        node.type === "tool-call" &&
        node.status !== "done" &&
        node.status !== "failed"
      )
        this.builder.setToolResult(node.id, { error: TOOL_INTERRUPTED });
  }

  /** A follower's stream: a mount of the tree as sent so far, then every frame until the run going ends. */
  follow(): ReadableStream<Uint8Array> {
    let self: ReadableStreamDefaultController<Uint8Array>;
    return new ReadableStream<Uint8Array>({
      start: (controller) => {
        self = controller;
        controller.enqueue(encodeFrame([{ op: "mount", value: this.sent }]));
        if (this.running) this.followers.add(controller);
        else controller.close();
      },
      cancel: () => {
        this.followers.delete(self);
      },
    });
  }

  response(init: ResponseInit = {}): Response {
    const headers = new Headers(TREE_STREAM_HEADERS);
    new Headers(init.headers).forEach((value, name) => {
      headers.set(name, value);
    });
    return new Response(this.follow(), { ...init, headers });
  }
}

/**
 * Conversations by id, in memory: one server process, nothing persisted.
 *
 * Experimental: any release can change it.
 */
export class ConversationStore {
  private readonly conversations = new Map<string, Conversation>();
  private readonly options: ConversationOptions;

  constructor(options: ConversationOptions = {}) {
    this.options = options;
  }

  get(id: string): Conversation {
    let conversation = this.conversations.get(id);
    if (!conversation) {
      conversation = new Conversation(id, this.options);
      this.conversations.set(id, conversation);
    }
    return conversation;
  }
}
