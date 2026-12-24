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

/**
 * Messages and tool calls are matched by their `id` beside their type, so one inserted shifts its siblings instead of rewriting them.
 *
 * Experimental: any release can change it.
 */
export const diffOptions = {
  key: (node: { id?: unknown }) => node.id,
} as const;
