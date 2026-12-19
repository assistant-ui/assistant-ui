import { diffTrees } from "unist-util-statepatch";
import type { ConversationNode } from "../nodes.ts";
import { diffOptions, encodeFrame, TREE_STREAM_HEADERS } from "../wire.ts";
import { ConversationBuilder, emptyConversation } from "./builder.ts";
import { proseOf } from "./prose.ts";
import { proseSession } from "./prose-session.ts";

export interface ConversationOptions {
  /**
   * Waits this many milliseconds after a change before sending it, so the
   * changes in between go as one frame and their text is parsed once.
   * Defaults to 50; 0 parses and sends a frame per change.
   */
  flushMs?: number;
  /**
   * How a text's markdown is parsed on each frame: `full` parses all of it
   * again; `incremental` parses again only the blocks that can still change.
   * Defaults to `full`.
   */
  markdown?: "full" | "incremental";
}

/**
 * One conversation on the server: its tree, and the clients that follow it.
 * A client's stream starts with a mount of the tree as sent so far, then
 * gets every frame until the run going ends; a client that reconnects mid-run
 * (or a second tab) needs nothing replayed.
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

  constructor(id: string, options: ConversationOptions = {}) {
    this.builder = new ConversationBuilder(emptyConversation(id), {
      parser: options.markdown === "incremental" ? proseSession : () => proseOf,
    });
    this.sent = this.builder.tree;
    this.flushMs = options.flushMs ?? 50;
  }

  get tree(): ConversationNode {
    return this.builder.tree;
  }

  get running(): boolean {
    return this.tree.status === "running";
  }

  /** Sends what changed: now (the promise settles once it is sent), or after `flushMs`. */
  changed(): Promise<void> | undefined {
    if (this.flushMs === 0) return this.flush();
    this.timer ??= setTimeout(
      () => void this.flush().catch(() => {}),
      this.flushMs,
    );
    return undefined;
  }

  /** Parses the text that came since the last frame and sends what changed, after any frame still being made. */
  flush(): Promise<void> {
    if (this.timer !== undefined) clearTimeout(this.timer);
    this.timer = undefined;
    const sent = this.flushing.then(() => this.send());
    this.flushing = sent.catch(() => {});
    return sent;
  }

  private async send(): Promise<void> {
    await this.builder.parse();
    const tree = this.builder.tree;
    if (tree === this.sent) return;
    const ops = diffTrees(this.sent, tree, diffOptions);
    this.sent = tree;
    if (ops.length === 0) return;
    const frame = encodeFrame(ops);
    for (const follower of this.followers) follower.enqueue(frame);
  }

  /**
   * Runs `source` (a function that writes into the builder as its stream
   * arrives) as the conversation's next run, after the user's `text`, and
   * answers with the stream of the tree from there on.
   */
  run(
    text: string,
    source: (
      builder: ConversationBuilder,
      changed: () => Promise<void> | undefined,
    ) => Promise<void>,
  ): Response {
    if (this.running) return new Response("a run is going", { status: 409 });
    this.builder.addUserMessage(text);
    this.builder.setStatus("running");
    void this.flush().catch(() => {});
    const response = this.response();
    void (async () => {
      try {
        await source(this.builder, () => this.changed());
        this.builder.endTexts();
        this.builder.setStatus("idle");
      } catch (error) {
        this.builder.endTexts();
        this.builder.setStatus(
          "error",
          error instanceof Error ? error.message : String(error),
        );
      } finally {
        await this.flush().catch(() => {});
        for (const follower of this.followers) follower.close();
        this.followers.clear();
      }
    })();
    return response;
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
    return new Response(this.follow(), {
      ...init,
      headers: { ...TREE_STREAM_HEADERS, ...init.headers },
    });
  }
}

/** Conversations by id, in memory: one server process, nothing persisted. */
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
