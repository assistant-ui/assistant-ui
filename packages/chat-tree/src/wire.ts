import type { StatepatchOp } from "unist-util-statepatch";

export type { StatepatchOp };

/**
 * The wire: server-sent events, each one frame, a JSON array of statepatch operations. A stream starts with a mount.
 *
 * Experimental: any release can change it.
 */
export const TREE_STREAM_HEADERS = {
  "content-type": "text/event-stream",
  "cache-control": "no-cache",
  connection: "keep-alive",
} as const;

const encoder = new TextEncoder();

/** Experimental: any release can change it. */
export const encodeFrame = (ops: readonly StatepatchOp[]): Uint8Array =>
  encoder.encode(`data: ${JSON.stringify(ops)}\n\n`);

/**
 * Reads a tree stream's frames: each event's `data` lines, parsed as a list of operations.
 *
 * Experimental: any release can change it.
 */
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
    const ops: unknown = JSON.parse(data.join("\n"));
    data = [];
    if (!Array.isArray(ops))
      throw new Error("chat-tree: a frame is not a list of operations");
    controller.enqueue(ops as StatepatchOp[]);
  };
  const readLine = (
    line: string,
    controller: TransformStreamDefaultController<StatepatchOp[]>,
  ) => {
    if (line === "") flushEvent(controller);
    else if (line.startsWith("data:"))
      data.push(line.slice(line.startsWith("data: ") ? 6 : 5));
  };
  /** The text so far ends in a CR, which ended its line: an LF that comes next belongs to it. */
  let afterCr = false;
  const read = (
    text: string,
    controller: TransformStreamDefaultController<StatepatchOp[]>,
  ) => {
    if (text === "") return;
    const lines = (
      buffer + (afterCr && text.startsWith("\n") ? text.slice(1) : text)
    ).split(/\r\n|\r|\n/);
    afterCr = text.endsWith("\r");
    buffer = lines.pop()!;
    for (const line of lines) readLine(line, controller);
  };
  return body.pipeThrough(
    new TransformStream<Uint8Array, StatepatchOp[]>({
      transform(chunk, controller) {
        read(decoder.decode(chunk, { stream: true }), controller);
      },
      flush(controller) {
        read(decoder.decode(), controller);
        if (buffer !== "") readLine(buffer, controller);
        flushEvent(controller);
      },
    }),
  );
}

/**
 * Messages and tool calls are matched by their `id` beside their type, so one inserted shifts its siblings instead of rewriting them.
 *
 * Experimental: any release can change it.
 */
export const diffOptions = {
  key: (node: { id?: unknown }) => node.id,
} as const;
