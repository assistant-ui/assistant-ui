import {
  applyStatepatch,
  diffTrees,
  type StatepatchOp,
} from "unist-util-statepatch";
import type { ThreadNode } from "./nodes.ts";

export type { StatepatchOp };

/** The wire: server-sent events, each one frame, a JSON array of statepatch operations. A stream starts with a mount. */
export const TREE_STREAM_HEADERS = {
  "content-type": "text/event-stream",
  "cache-control": "no-cache",
  connection: "keep-alive",
  "x-tree-stream": "statepatch",
} as const;

const encoder = new TextEncoder();

export const encodeFrame = (ops: readonly StatepatchOp[]): Uint8Array =>
  encoder.encode(`data: ${JSON.stringify(ops)}\n\n`);

/** Reads a tree stream's frames: each event's `data` lines, parsed as a list of operations. */
export function decodeFrames(
  body: ReadableStream<Uint8Array>,
): ReadableStream<StatepatchOp[]> {
  const decoder = new TextDecoder();
  let buffer = "";
  let data: string[] = [];
  const flushEvent = (
    controller: TransformStreamDefaultController<StatepatchOp[]>,
  ) => {
    if (data.length === 0) return;
    const text = data.join("\n");
    data = [];
    const ops: unknown = JSON.parse(text);
    if (!Array.isArray(ops))
      throw new Error("tree-transport: a frame is not a list of operations");
    controller.enqueue(ops as StatepatchOp[]);
  };
  const readLines = (
    controller: TransformStreamDefaultController<StatepatchOp[]>,
    final: boolean,
  ) => {
    let at: number;
    while ((at = buffer.indexOf("\n")) !== -1) {
      const line = buffer.slice(0, at).replace(/\r$/, "");
      buffer = buffer.slice(at + 1);
      if (line === "") flushEvent(controller);
      else if (line.startsWith("data:"))
        data.push(line.slice(line.startsWith("data: ") ? 6 : 5));
    }
    if (final) flushEvent(controller);
  };
  return body.pipeThrough(
    new TransformStream<Uint8Array, StatepatchOp[]>({
      transform(chunk, controller) {
        buffer += decoder.decode(chunk, { stream: true });
        readLines(controller, false);
      },
      flush(controller) {
        buffer += decoder.decode();
        if (buffer !== "") buffer += "\n";
        readLines(controller, true);
      },
    }),
  );
}

/** Keys list items by their `id` beside their type: messages, calls, sources. */
export const diffOptions = {
  key: (node: { id?: unknown }) => node.id,
} as const;

export interface TreeRunOptions {
  /**
   * Waits this many milliseconds after a change before sending it, so the
   * changes in between go as one frame (one append for the text they add).
   * 0, the default, sends a frame per change.
   */
  flushMs?: number;
}

/**
 * A run's tree on the server, as it grows, and the clients that follow it.
 * Each client's stream starts with a mount of the tree as sent so far, then
 * gets every frame after it, so a client that reconnects mid-run (or a second
 * tab) needs nothing replayed.
 */
export class TreeRun {
  private current: ThreadNode;
  private sent: ThreadNode;
  private readonly followers = new Set<
    ReadableStreamDefaultController<Uint8Array>
  >();
  private timer: ReturnType<typeof setTimeout> | undefined;
  private ended = false;
  private readonly flushMs: number;

  constructor(tree: ThreadNode, options: TreeRunOptions = {}) {
    this.current = tree;
    this.sent = tree;
    this.flushMs = options.flushMs ?? 0;
  }

  /** The tree as built so far. */
  get tree(): ThreadNode {
    return this.current;
  }

  get done(): boolean {
    return this.ended;
  }

  /** Sets the tree; its changes go to the followers now, or after `flushMs`. */
  update(tree: ThreadNode): void {
    if (this.ended) throw new Error("tree-transport: the run has ended");
    this.current = tree;
    if (this.flushMs === 0) this.flush();
    else this.timer ??= setTimeout(() => this.flush(), this.flushMs);
  }

  /** Sends what changed since the last frame. */
  flush(): void {
    if (this.timer !== undefined) clearTimeout(this.timer);
    this.timer = undefined;
    if (this.current === this.sent) return;
    const ops = diffTrees(this.sent, this.current, diffOptions);
    this.sent = this.current;
    if (ops.length === 0) return;
    const frame = encodeFrame(ops);
    for (const follower of this.followers) follower.enqueue(frame);
  }

  /** Sends the last changes and closes every follower's stream. */
  end(): void {
    if (this.ended) return;
    this.flush();
    this.ended = true;
    for (const follower of this.followers) follower.close();
    this.followers.clear();
  }

  /** A follower's stream: a mount of the tree as sent so far, then every frame until the run ends. */
  follow(): ReadableStream<Uint8Array> {
    let self: ReadableStreamDefaultController<Uint8Array>;
    return new ReadableStream<Uint8Array>({
      start: (controller) => {
        self = controller;
        controller.enqueue(encodeFrame([{ op: "mount", value: this.sent }]));
        if (this.ended) controller.close();
        else this.followers.add(controller);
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

/**
 * Runs by id, for reconnecting: `resume(id)` answers a client that lost its
 * stream with the tree so far and the rest of the run, or 204 when no run is
 * going. In memory, so one server process; a shared store would keep the
 * last tree (one value per run) instead of every chunk.
 */
export class TreeRunStore {
  private readonly runs = new Map<string, TreeRun>();

  set(id: string, run: TreeRun): void {
    this.runs.set(id, run);
  }

  get(id: string): TreeRun | undefined {
    return this.runs.get(id);
  }

  resume(id: string): Response {
    const run = this.runs.get(id);
    if (run === undefined || run.done)
      return new Response(null, { status: 204 });
    return run.response();
  }
}

/** Applies frames to a tree in order; a frame that starts with a mount starts it over. */
export function applyFrame(
  tree: ThreadNode | undefined,
  ops: readonly StatepatchOp[],
): ThreadNode {
  const first = ops[0];
  if (tree === undefined && first?.op !== "mount")
    throw new Error("tree-transport: a stream must start with a mount");
  return applyStatepatch(tree as ThreadNode, ops);
}
