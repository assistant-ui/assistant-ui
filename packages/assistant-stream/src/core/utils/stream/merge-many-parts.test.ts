import { describe, expect, it, vi } from "vitest";
import {
  createAssistantStream,
  createAssistantStreamController,
} from "../../modules/assistant-stream";
import type { AssistantStreamChunk } from "../../AssistantStreamChunk";
import { DataStreamDecoder } from "../../serialization/data-stream/DataStream";
import { AssistantMessageAccumulator } from "../../accumulators/assistant-message-accumulator";

const collect = async (stream: ReadableStream<AssistantStreamChunk>) => {
  const chunks: AssistantStreamChunk[] = [];
  await stream.pipeTo(
    new WritableStream({
      write(chunk) {
        chunks.push(chunk);
      },
    }),
  );
  return chunks;
};

describe("merge stream with many open parts", () => {
  it("keeps a write from an idle part behind a part-start that waits on a busy part", async () => {
    const [stream, controller] = createAssistantStreamController();
    const reader = stream.getReader();
    const seen: string[] = [];
    const read = async (limit = Infinity) => {
      for (let i = 0; i < limit; i++) {
        const { done, value } = await reader.read();
        if (done) return;
        seen.push(
          value.type === "part-start"
            ? "start"
            : value.type === "text-delta"
              ? `${value.path.join(".")}:${value.textDelta}`
              : `${value.type}:${value.path.join(".")}`,
        );
      }
    };

    const busy = controller.addTextPart();
    const idle = controller.addTextPart();
    idle.append("i0");
    await read(3);
    busy.append("a1");
    busy.append("a2");
    busy.append("a3");
    const third = controller.addTextPart();
    idle.append("late");
    third.append("c");
    busy.close();
    idle.close();
    third.close();
    controller.close();
    await read();

    const starts = seen.flatMap((item, index) =>
      item === "start" ? [index] : [],
    );
    expect(starts).toHaveLength(3);
    expect(seen.slice(0, starts[2])).toContain("0:a3");
    expect(seen.indexOf("1:late")).toBeGreaterThan(starts[2]!);
  });

  it("keeps a write behind the part-starts enqueued since its part was last held", async () => {
    const [stream, controller] = createAssistantStreamController();
    const reader = stream.getReader();
    const seen: string[] = [];
    const read = async (limit = Infinity) => {
      for (let i = 0; i < limit; i++) {
        const { done, value } = await reader.read();
        if (done) return;
        seen.push(
          value.type === "part-start"
            ? "start"
            : value.type === "text-delta"
              ? `${value.path.join(".")}:${value.textDelta}`
              : `${value.type}:${value.path.join(".")}`,
        );
      }
    };

    const first = controller.addTextPart();
    await read(1);
    first.append("a1");
    const second = controller.addTextPart();
    second.append("b1");
    second.append("b2");
    // Takes a hold on the second part only; the first wrote nothing new since
    // the second part-start held it.
    const third = controller.addTextPart();
    // With nobody reading, a1 gets delivered but b2 stays queued, so the third
    // part-start is still pending when the first part writes again.
    await new Promise((resolve) => setTimeout(resolve, 0));
    first.append("late");
    first.close();
    second.close();
    third.close();
    controller.close();
    await read();

    const starts = seen.flatMap((item, index) =>
      item === "start" ? [index] : [],
    );
    expect(starts).toHaveLength(3);
    expect(seen.slice(0, starts[2])).toContain("1:b2");
    expect(seen.indexOf("0:late")).toBeGreaterThan(starts[2]!);
  });

  it("holds only the parts written since the previous part-start", async () => {
    const count = 500;
    // Every hold a part-start takes is awaited through a single Promise.all.
    const all = vi.spyOn(Promise, "all");
    const chunks = await collect(
      createAssistantStream((controller) => {
        for (let i = 0; i < count; i++) {
          const call = controller.addToolCallPart({
            toolCallId: `t${i}`,
            toolName: "x",
          });
          call.argsText.append("{}");
          call.close();
        }
      }),
    );
    const holds = all.mock.calls.reduce(
      (sum, [promises]) => sum + [...promises].length,
      0,
    );
    all.mockRestore();

    // A part-start holds just the part opened right before it. Older parts
    // are covered because each part-start also waits for the previous one.
    expect(holds).toBe(count - 1);
    const starts = chunks.flatMap((chunk, index) =>
      chunk.type === "part-start" ? [index] : [],
    );
    expect(starts).toHaveLength(count);
    for (let i = 1; i < count; i++) {
      expect(chunks[starts[i]! - 1]).toEqual({
        type: "part-finish",
        path: [i - 1],
      });
    }
  });

  it("delivers every chunk of many open tool calls in order per part", async () => {
    const count = 500;
    const chunks = await collect(
      createAssistantStream((controller) => {
        const calls = Array.from({ length: count }, (_, i) =>
          controller.addToolCallPart({ toolCallId: `t${i}`, toolName: "x" }),
        );
        for (const call of calls) call.argsText.append("{}");
        for (const call of calls) call.argsText.close();
        for (const call of calls) call.close();
      }),
    );

    const starts = chunks.filter((chunk) => chunk.type === "part-start");
    expect(starts).toHaveLength(count);
    for (let i = 0; i < count; i++) {
      const own = chunks.filter((chunk) => chunk.path[0] === i);
      const types = own.map((chunk) => chunk.type);
      expect(types[0]).toBe("text-delta");
      expect(types.at(-1)).toBe("part-finish");
      expect(types.indexOf("tool-call-args-text-finish")).toBeGreaterThan(0);
    }
  });

  it("decodes many tool-call starts into one part each", async () => {
    const count = 500;
    let body = "";
    for (let i = 0; i < count; i++) {
      body += `b:${JSON.stringify({ toolCallId: `t${i}`, toolName: "x" })}\n`;
    }
    const bytes = new TextEncoder().encode(body);

    let parts = 0;
    await new ReadableStream<Uint8Array>({
      start(controller) {
        controller.enqueue(bytes);
        controller.close();
      },
    })
      .pipeThrough(new DataStreamDecoder())
      .pipeThrough(new AssistantMessageAccumulator())
      .pipeTo(
        new WritableStream({
          write(message) {
            parts = message.parts.length;
          },
        }),
      );

    expect(parts).toBe(count);
  });
});
