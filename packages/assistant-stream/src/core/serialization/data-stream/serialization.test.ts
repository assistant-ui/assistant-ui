import { afterEach, describe, expect, it, vi } from "vitest";
import { LineDecoderStream } from "../../utils/stream/LineDecoderStream";
import {
  DataStreamChunkDecoder,
  DataStreamChunkEncoder,
} from "./serialization";
import { type DataStreamChunk, DataStreamStreamChunkType } from "./chunk-types";

async function collectChunks<T>(stream: ReadableStream<T>): Promise<T[]> {
  const reader = stream.getReader();
  const chunks: T[] = [];
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      chunks.push(value);
    }
  } finally {
    reader.releaseLock();
  }
  return chunks;
}

function createLineStream(lines: string[]): ReadableStream<string> {
  return new ReadableStream<string>({
    start(controller) {
      for (const line of lines) controller.enqueue(line);
      controller.close();
    },
  });
}

describe("DataStreamChunkDecoder", () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("decodes text-delta chunks", async () => {
    const chunks = await collectChunks(
      createLineStream(['0:"hello"', '0:" world"']).pipeThrough(
        new DataStreamChunkDecoder(),
      ),
    );
    expect(chunks).toEqual([
      { type: DataStreamStreamChunkType.TextDelta, value: "hello" },
      { type: DataStreamStreamChunkType.TextDelta, value: " world" },
    ]);
  });

  it("round-trips through DataStreamChunkEncoder", async () => {
    const values: DataStreamChunk[] = [
      { type: DataStreamStreamChunkType.TextDelta, value: "hello" },
      { type: DataStreamStreamChunkType.Error, value: { error: "boom" } },
    ];
    const source = new ReadableStream<DataStreamChunk>({
      start(controller) {
        for (const v of values) controller.enqueue(v);
        controller.close();
      },
    });
    const decoded = await collectChunks(
      source
        .pipeThrough(new DataStreamChunkEncoder())
        .pipeThrough(new LineDecoderStream())
        .pipeThrough(new DataStreamChunkDecoder()),
    );
    expect(decoded).toEqual(values);
  });

  it("keeps a chunk carrying prototype-pollution keys and removes the keys", async () => {
    const chunks = await collectChunks(
      createLineStream([
        '2:[{"a":1,"__proto__":{"polluted":true}}]',
        '2:[{"b":{"c":2,"constructor":{"prototype":{"polluted":true}}}}]',
      ]).pipeThrough(new DataStreamChunkDecoder()),
    );
    expect(chunks).toEqual([
      { type: DataStreamStreamChunkType.Data, value: [{ a: 1 }] },
      { type: DataStreamStreamChunkType.Data, value: [{ b: { c: 2 } }] },
    ]);
    expect(Object.keys((chunks[0]!.value as object[])[0]!)).toEqual(["a"]);
    expect(Object.prototype).not.toHaveProperty("polluted");
  });

  it("fails on a chunk nested past the depth limit", async () => {
    const result = (depth: number) =>
      `a:{"toolCallId":"call_1","result":${"[".repeat(depth)}${"]".repeat(depth)}}`;
    await expect(
      collectChunks(
        createLineStream([result(500)]).pipeThrough(
          new DataStreamChunkDecoder(),
        ),
      ),
    ).resolves.toHaveLength(1);
    await expect(
      collectChunks(
        createLineStream([result(10_000)]).pipeThrough(
          new DataStreamChunkDecoder(),
        ),
      ),
    ).rejects.toThrow("exceeds the maximum JSON nesting depth");
  });

  it("drops chunks that are not valid JSON", async () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    const invalid = ["0:{not json", "0:not json"];
    const chunks = await collectChunks(
      createLineStream([...invalid, '0:"ok"']).pipeThrough(
        new DataStreamChunkDecoder(),
      ),
    );
    expect(warn.mock.calls.map((c) => c[0])).toEqual(
      invalid.map((l) => `Dropped invalid data-stream chunk: ${l}`),
    );
    expect(chunks).toEqual([
      { type: DataStreamStreamChunkType.TextDelta, value: "ok" },
    ]);
  });

  it("shortens invalid frame previews only when the limit splits a pair", async () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    const prefix = "x".repeat(199);
    const full = "0:" + "x".repeat(196) + "😀";
    await collectChunks(
      createLineStream([
        `${prefix}😀`,
        `${full}tail`,
        `${prefix}\ud83dx`,
      ]).pipeThrough(new DataStreamChunkDecoder()),
    );
    expect(warn.mock.calls.map(([message]) => message)).toEqual([
      `Dropped invalid data-stream chunk: ${prefix}`,
      `Dropped invalid data-stream chunk: ${full}`,
      `Dropped invalid data-stream chunk: ${prefix}\ud83d`,
    ]);
  });

  it("skips blank and whitespace-only lines silently", async () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    const chunks = await collectChunks(
      createLineStream([
        "",
        '0:"hello"',
        "   ",
        "\t",
        '0:" world"',
      ]).pipeThrough(new DataStreamChunkDecoder()),
    );
    expect(warn).not.toHaveBeenCalled();
    expect(chunks).toEqual([
      { type: DataStreamStreamChunkType.TextDelta, value: "hello" },
      { type: DataStreamStreamChunkType.TextDelta, value: " world" },
    ]);
  });

  it("drops a chunk without a colon separator with a warning", async () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    const chunks = await collectChunks(
      createLineStream(["garbage", '0:"ok"']).pipeThrough(
        new DataStreamChunkDecoder(),
      ),
    );
    expect(warn).toHaveBeenCalledWith(
      "Dropped invalid data-stream chunk: garbage",
    );
    expect(chunks).toEqual([
      { type: DataStreamStreamChunkType.TextDelta, value: "ok" },
    ]);
  });
});
