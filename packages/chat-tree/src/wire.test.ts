import { describe, expect, it } from "vitest";
import { decodeFrames, type StatepatchOp } from "./wire.ts";

describe("decodeFrames", () => {
  it.each([
    ["LF", "\n"],
    ["CRLF", "\r\n"],
    ["bare CR", "\r"],
  ])("reads events whose lines end in %s", async (_, end) => {
    const lines = [
      ": hello",
      'data: [{"op":"remove",',
      'data: "path":["a"]}]',
      "",
      'data:[{"op":"remove","path":["é"]}]',
      "",
      "",
    ];
    const bytes = new TextEncoder().encode(lines.join(end));
    const expected = [
      [{ op: "remove", path: ["a"] }],
      [{ op: "remove", path: ["é"] }],
    ];
    // Whole, and a byte at a time, which splits each CRLF and the é.
    for (const size of [bytes.length, 1]) {
      const body = new ReadableStream<Uint8Array>({
        start(controller) {
          for (let i = 0; i < bytes.length; i += size)
            controller.enqueue(bytes.slice(i, i + size));
          controller.close();
        },
      });
      const frames: StatepatchOp[][] = [];
      await decodeFrames(body).pipeTo(
        new WritableStream({
          write(ops) {
            frames.push(ops);
          },
        }),
      );
      expect(frames).toEqual(expected);
    }
  });

  it("gives a frame that ends in a bare CR without waiting for the next one", async () => {
    let source!: ReadableStreamDefaultController<Uint8Array>;
    const body = new ReadableStream<Uint8Array>({
      start(controller) {
        source = controller;
      },
    });
    const reader = decodeFrames(body).getReader();
    source.enqueue(new TextEncoder().encode("data: []\r\r"));
    const waited = new Promise((resolve) => setTimeout(resolve, 50, "waited"));
    expect(await Promise.race([reader.read(), waited])).toEqual({
      done: false,
      value: [],
    });
    source.close();
    expect((await reader.read()).done).toBe(true);
  });
});
