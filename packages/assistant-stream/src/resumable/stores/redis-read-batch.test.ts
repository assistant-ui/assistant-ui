import { describe, expect, it } from "vitest";
import { createRedisResumableStreamStore, type NodeRedisLike } from "./redis";
import { createIoredisResumableStreamStore, type IoRedisLike } from "./ioredis";
import type { ResumableStreamStore } from "../types";

const meta = JSON.stringify({ status: "streaming", ttlSec: 60 });

function fakeNodeRedis(commands: Array<ReadonlyArray<string | Buffer>>) {
  return {
    get: async () => meta,
    sendCommand: async (args: ReadonlyArray<string | Buffer>) => {
      commands.push(args);
      return [["1-0", ["fin", "done"]]];
    },
  } as unknown as NodeRedisLike;
}

function fakeIoRedis(calls: unknown[][]) {
  return {
    get: async () => meta,
    xrangeBuffer: async (...args: unknown[]) => {
      calls.push(args);
      return [[Buffer.from("1-0"), [Buffer.from("fin"), Buffer.from("done")]]];
    },
  } as unknown as IoRedisLike;
}

async function drain(store: ResumableStreamStore) {
  for await (const _entry of store.read(
    "s",
    "",
    new AbortController().signal,
  )) {
    // consume
  }
}

describe("Redis adapters readBatchSize", () => {
  it("passes COUNT to node-redis XRANGE when readBatchSize is set", async () => {
    const commands: Array<ReadonlyArray<string | Buffer>> = [];
    const store = createRedisResumableStreamStore(fakeNodeRedis(commands), {
      readBatchSize: 16,
    });

    await drain(store);

    expect(commands).toEqual([
      ["XRANGE", "aui:resumable:{s}:data", "-", "+", "COUNT", "16"],
    ]);
  });

  it("omits COUNT from node-redis XRANGE by default", async () => {
    const commands: Array<ReadonlyArray<string | Buffer>> = [];
    const store = createRedisResumableStreamStore(fakeNodeRedis(commands));

    await drain(store);

    expect(commands).toEqual([["XRANGE", "aui:resumable:{s}:data", "-", "+"]]);
  });

  it("passes COUNT to ioredis xrangeBuffer when readBatchSize is set", async () => {
    const calls: unknown[][] = [];
    const store = createIoredisResumableStreamStore(fakeIoRedis(calls), {
      readBatchSize: 16,
    });

    await drain(store);

    expect(calls).toEqual([
      ["aui:resumable:{s}:data", "-", "+", "COUNT", "16"],
    ]);
  });

  it("omits COUNT from ioredis xrangeBuffer by default", async () => {
    const calls: unknown[][] = [];
    const store = createIoredisResumableStreamStore(fakeIoRedis(calls));

    await drain(store);

    expect(calls).toEqual([["aui:resumable:{s}:data", "-", "+"]]);
  });
});
