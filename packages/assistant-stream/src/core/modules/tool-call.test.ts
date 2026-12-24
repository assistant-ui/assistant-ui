import { afterEach, describe, expect, expectTypeOf, it, vi } from "vitest";
import {
  createAssistantStream,
  createAssistantStreamController,
} from "./assistant-stream";
import type { TextStreamController } from "./text";
import type { ToolCallStreamController } from "./tool-call";
import { ToolResponse } from "../tool/ToolResponse";
import { toolResultStream } from "../tool/toolResultStream";
import type { ToolCallReader } from "../tool/tool-types";
import type { AssistantStream } from "../AssistantStream";
import type { AssistantStreamChunk } from "../AssistantStreamChunk";

type Reader = ToolCallReader<Record<string, unknown>, unknown>;

const collectChunks = async (
  stream: AssistantStream,
): Promise<AssistantStreamChunk[]> => {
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

describe("ToolCallStreamController argsText strict flag", () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("throws when appending args after close by default", async () => {
    const [stream, controller] = createAssistantStreamController();
    const toolCall = controller.addToolCallPart("lookup");
    toolCall.argsText.close();
    expect(() => toolCall.argsText.append("late")).toThrow(TypeError);
    toolCall.close();
    controller.close();
    await collectChunks(stream);
  });

  it("drops args appended after close with strict: false", async () => {
    const error = vi.spyOn(console, "error").mockImplementation(() => {});
    const [stream, controller] = createAssistantStreamController({
      strict: false,
    });
    const toolCall = controller.addToolCallPart("lookup");
    toolCall.argsText.close();
    expect(() => toolCall.argsText.append("late")).not.toThrow();
    toolCall.argsText.append("later");
    toolCall.close();
    controller.close();

    const chunks = await collectChunks(stream);
    expect(chunks.filter((c) => c.type === "text-delta")).toEqual([
      { type: "text-delta", path: [0], textDelta: "{}" },
    ]);
    expect(error).toHaveBeenCalledOnce();
  });
});

describe("ToolCallStreamController", () => {
  it("does not require internal truncation on the public interface", () => {
    expectTypeOf<TextStreamController>().toExtend<
      ToolCallStreamController["argsText"]
    >();
    expectTypeOf<
      Pick<
        ToolCallStreamController,
        "argsText" | "setResponse" | "setApproval" | "close"
      >
    >().toExtend<ToolCallStreamController>();
  });

  it("delivers a backend response before an args parse failure", async () => {
    const [stream, controller] = createAssistantStreamController();
    let resolveToolReader!: (reader: Reader) => void;
    const toolReaderPromise = new Promise<Reader>((resolve) => {
      resolveToolReader = resolve;
    });
    const streamCall = vi.fn((reader: Reader) => {
      resolveToolReader(reader);
    });
    const execute = vi.fn();
    const output = stream.pipeThrough(
      toolResultStream(
        {
          weatherSearch: {
            parameters: { type: "object", properties: {} },
            execute,
            streamCall,
          },
        },
        new AbortController().signal,
        async () => undefined,
      ),
    );
    const chunks: AssistantStreamChunk[] = [];
    const drain = output.pipeTo(
      new WritableStream({
        write(chunk) {
          chunks.push(chunk);
        },
      }),
    );

    const toolCall = controller.addToolCallPart({
      toolCallId: "tool-1",
      toolName: "weatherSearch",
    });
    toolCall.argsText.append('{"query":"London","longitude":0');
    const reader = await toolReaderPromise;
    expect(await reader.args.get("query")).toBe("London");

    toolCall.setResponse(
      new ToolResponse({
        result: { source: "backend" },
        messages: [{ role: "assistant", content: [] }],
      }),
    );
    toolCall.close();
    controller.close();

    const response = await reader.response.get();
    expect(response.result).toEqual({ source: "backend" });
    expect(response.isError).toBe(false);
    expect(response.messages).toEqual([{ role: "assistant", content: [] }]);
    expect(execute).not.toHaveBeenCalled();
    await drain;
    const results = chunks.filter((chunk) => chunk.type === "result");
    expect(results).toHaveLength(1);
    expect(results[0]).toMatchObject({
      result: { source: "backend" },
      isError: false,
      messages: [{ role: "assistant", content: [] }],
    });
  });

  it("keeps a backend result authoritative when the args close in the same tick", async () => {
    const execute = vi.fn(async () => "frontend result");
    const output = createAssistantStream((controller) => {
      const toolCall = controller.addToolCallPart({
        toolCallId: "tool-1",
        toolName: "weatherSearch",
      });
      toolCall.argsText.append('{"query":"Paris"}');
      toolCall.argsText.close();
      toolCall.setResponse({ result: { source: "backend" } });
    }).pipeThrough(
      toolResultStream(
        {
          weatherSearch: {
            parameters: { type: "object", properties: {} },
            execute,
          },
        },
        new AbortController().signal,
        async () => undefined,
      ),
    );

    const chunks = await collectChunks(output);

    expect(execute).not.toHaveBeenCalled();
    expect(chunks.filter((c) => c.type === "result")).toEqual([
      expect.objectContaining({ result: { source: "backend" } }),
    ]);
  });

  it("resolves the reader with the final response after preliminary ones", async () => {
    const [stream, controller] = createAssistantStreamController();
    let resolveToolReader!: (reader: Reader) => void;
    const toolReaderPromise = new Promise<Reader>((resolve) => {
      resolveToolReader = resolve;
    });
    const output = stream.pipeThrough(
      toolResultStream(
        {
          weatherSearch: {
            parameters: { type: "object", properties: {} },
            streamCall: (reader: Reader) => {
              resolveToolReader(reader);
            },
          },
        },
        new AbortController().signal,
        async () => undefined,
      ),
    );
    const chunks: AssistantStreamChunk[] = [];
    const drain = output.pipeTo(
      new WritableStream({
        write(chunk) {
          chunks.push(chunk);
        },
      }),
    );

    const toolCall = controller.addToolCallPart({
      toolCallId: "tool-1",
      toolName: "weatherSearch",
      args: {},
    });
    const reader = await toolReaderPromise;
    toolCall.setResponse({ result: { temp: 0 }, isPreliminary: true });
    toolCall.setResponse({ result: { temp: 20 } });
    controller.close();

    const response = await reader.response.get();
    expect(response.result).toEqual({ temp: 20 });
    expect(response.isPreliminary).toBeUndefined();
    await drain;
    const results = chunks.filter((chunk) => chunk.type === "result");
    expect(results).toEqual([
      expect.objectContaining({ result: { temp: 0 }, isPreliminary: true }),
      expect.objectContaining({ result: { temp: 20 } }),
    ]);
    expect(results[1]).not.toHaveProperty("isPreliminary");
  });

  it("setResponse settles the part without an explicit close", async () => {
    const stream = createAssistantStream((controller) => {
      controller.addToolCallPart("lookup").setResponse({ result: "done" });
    });

    const chunks = await collectChunks(stream);

    expect(chunks.map((c) => c.type)).toEqual([
      "part-start",
      "result",
      "text-delta",
      "tool-call-args-text-finish",
      "part-finish",
    ]);
  });

  it("emits repeated preliminary responses before settling", async () => {
    const stream = createAssistantStream((controller) => {
      const toolCall = controller.addToolCallPart("lookup");
      toolCall.setResponse({ result: "first", isPreliminary: true });
      toolCall.setResponse({ result: "second", isPreliminary: true });
      toolCall.setResponse({ result: "final" });
    });

    const chunks = await collectChunks(stream);

    const results = chunks.filter((c) => c.type === "result");
    expect(results).toEqual([
      expect.objectContaining({ result: "first", isPreliminary: true }),
      expect.objectContaining({ result: "second", isPreliminary: true }),
      expect.objectContaining({ result: "final" }),
    ]);
    expect(chunks.filter((c) => c.type === "part-finish")).toHaveLength(1);
  });

  it("ignores a response after the part is settled", async () => {
    const stream = createAssistantStream((controller) => {
      const toolCall = controller.addToolCallPart("lookup");
      toolCall.setResponse({ result: "first" });
      toolCall.setResponse({ result: "second" });
    });

    const chunks = await collectChunks(stream);

    const results = chunks.filter((c) => c.type === "result");
    expect(results).toEqual([expect.objectContaining({ result: "first" })]);
    expect(chunks.filter((c) => c.type === "part-finish")).toHaveLength(1);
  });

  it("ignores setResponse after an explicit close", async () => {
    const stream = createAssistantStream((controller) => {
      const toolCall = controller.addToolCallPart("lookup");
      toolCall.argsText.append('{"query":"x"}');
      toolCall.close();
      toolCall.setResponse({ result: "late" });
    });

    const chunks = await collectChunks(stream);

    expect(chunks.filter((c) => c.type === "result")).toHaveLength(0);
    expect(chunks.at(-1)?.type).toBe("part-finish");
  });

  it("emits an approval until the part closes", async () => {
    const stream = createAssistantStream((controller) => {
      const toolCall = controller.addToolCallPart("lookup");
      toolCall.setApproval({ id: "a1" });
      toolCall.setApproval({ id: "a1", approved: false });
      toolCall.close();
      toolCall.setApproval({ id: "a1", approved: true });
    });

    const chunks = await collectChunks(stream);

    expect(chunks.filter((c) => c.type === "tool-call-approval")).toEqual([
      { type: "tool-call-approval", path: [0], approval: { id: "a1" } },
      {
        type: "tool-call-approval",
        path: [0],
        approval: { id: "a1", approved: false },
      },
    ]);
  });
});
