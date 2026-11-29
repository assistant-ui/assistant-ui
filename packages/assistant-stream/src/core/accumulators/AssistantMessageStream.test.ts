import { describe, expect, it, vi } from "vitest";
import type { AssistantMessage } from "../utils/types";
import type { AssistantStreamChunk } from "../AssistantStreamChunk";
import { createAssistantStreamController } from "../modules/assistant-stream";
import { AssistantMessageStream } from "./AssistantMessageStream";

const message: AssistantMessage = {
  role: "assistant",
  status: { type: "running" },
  parts: [],
  content: [],
  metadata: {
    unstable_state: null,
    unstable_data: [],
    unstable_annotations: [],
    steps: [],
    custom: {},
  },
};

const seededMessage: AssistantMessage = {
  role: "assistant",
  status: { type: "running" },
  parts: [
    {
      type: "text",
      text: "SEED-1",
      status: { type: "complete", reason: "stop" },
    },
    {
      type: "text",
      text: "SEED-2",
      status: { type: "complete", reason: "stop" },
    },
  ],
  content: [],
  metadata: {
    unstable_state: null,
    unstable_data: [],
    unstable_annotations: [],
    steps: [],
    custom: {},
  },
};

describe("AssistantMessageStream", () => {
  it("keeps seeded parts when composing a fresh controller stream", async () => {
    const initialMessage: AssistantMessage = {
      role: "assistant",
      status: { type: "running" },
      parts: [
        {
          type: "text",
          text: "SEED-1",
          status: { type: "complete", reason: "stop" },
        },
        {
          type: "text",
          text: "SEED-2",
          status: { type: "complete", reason: "stop" },
        },
      ],
      content: [],
      metadata: {
        unstable_state: null,
        unstable_data: [],
        unstable_annotations: [],
        steps: [],
        custom: {},
      },
    };
    const [source, controller] = createAssistantStreamController();
    const messages = AssistantMessageStream.fromAssistantStream(source, {
      initialMessage,
      pathSpace: "relative",
    });

    controller.appendText("NEW");
    controller.close();

    await expect(messages.unstable_result()).resolves.toMatchObject({
      parts: [
        expect.objectContaining({ type: "text", text: "SEED-1" }),
        expect.objectContaining({ type: "text", text: "SEED-2" }),
        expect.objectContaining({ type: "text", text: "NEW" }),
      ],
    });
  });

  it("offsets fresh controller tool results after seeded parts", async () => {
    const [source, controller] = createAssistantStreamController();
    const messages = AssistantMessageStream.fromAssistantStream(source, {
      initialMessage: seededMessage,
      pathSpace: "relative",
    });

    controller.addToolCallPart({
      toolName: "weather",
      toolCallId: "c1",
      args: { city: "NYC" },
      response: { result: "sunny" },
    });
    controller.close();

    await expect(messages.unstable_result()).resolves.toMatchObject({
      parts: [
        expect.objectContaining({ type: "text", text: "SEED-1" }),
        expect.objectContaining({ type: "text", text: "SEED-2" }),
        expect.objectContaining({ type: "tool-call", result: "sunny" }),
      ],
    });
  });

  it("compacts fresh controller parts after reset without removing seeds", async () => {
    const [source, controller] = createAssistantStreamController();
    const messages = AssistantMessageStream.fromAssistantStream(source, {
      initialMessage: seededMessage,
      pathSpace: "relative",
    });

    const failed = controller.addTextPart();
    failed.append("BAD");
    failed.close();
    controller.enqueue({ type: "step-reset", path: [] });
    const retry = controller.addTextPart();
    retry.append("OK");
    retry.close();
    controller.close();

    await expect(messages.unstable_result()).resolves.toMatchObject({
      parts: [
        expect.objectContaining({ type: "text", text: "SEED-1" }),
        expect.objectContaining({ type: "text", text: "SEED-2" }),
        expect.objectContaining({ type: "text", text: "OK" }),
      ],
    });
  });

  it("passes through absolute paths when composing seeded message parts", async () => {
    const source = new ReadableStream<AssistantStreamChunk>({
      start(controller) {
        controller.enqueue({
          type: "part-start",
          path: [],
          part: { type: "text" },
        });
        controller.enqueue({
          type: "text-delta",
          path: [2],
          textDelta: "NEW",
        });
        controller.enqueue({ type: "part-finish", path: [2] });
        controller.close();
      },
    });
    const messages = AssistantMessageStream.fromAssistantStream(source, {
      initialMessage: seededMessage,
      pathSpace: "absolute",
    });

    await expect(messages.unstable_result()).resolves.toMatchObject({
      parts: [
        expect.objectContaining({ type: "text", text: "SEED-1" }),
        expect.objectContaining({ type: "text", text: "SEED-2" }),
        expect.objectContaining({ type: "text", text: "NEW" }),
      ],
    });
  });

  it("keeps root paths unchanged in both seeded path spaces", async () => {
    for (const pathSpace of ["relative", "absolute"] as const) {
      const source = new ReadableStream<AssistantStreamChunk>({
        start(controller) {
          controller.enqueue({
            type: "step-start",
            path: [],
            messageId: "step-1",
          });
          controller.enqueue({
            type: "part-start",
            path: [],
            part: { type: "text" },
          });
          controller.enqueue({
            type: "text-delta",
            path: [pathSpace === "relative" ? 0 : 2],
            textDelta: "ROOT",
          });
          controller.enqueue({
            type: "step-finish",
            path: [],
            finishReason: "stop",
            usage: { inputTokens: 0, outputTokens: 0 },
            isContinued: false,
          });
          controller.close();
        },
      });
      const messages = AssistantMessageStream.fromAssistantStream(source, {
        initialMessage: seededMessage,
        pathSpace,
      });

      await expect(messages.unstable_result()).resolves.toMatchObject({
        parts: [
          expect.objectContaining({ type: "text", text: "SEED-1" }),
          expect.objectContaining({ type: "text", text: "SEED-2" }),
          expect.objectContaining({ type: "text", text: "ROOT" }),
        ],
        metadata: {
          steps: [expect.objectContaining({ state: "finished" })],
        },
      });
    }
  });

  it("compacts absolute paths after reset without removing seeds", async () => {
    const source = new ReadableStream<AssistantStreamChunk>({
      start(controller) {
        controller.enqueue({
          type: "part-start",
          path: [],
          part: { type: "text" },
        });
        controller.enqueue({ type: "text-delta", path: [2], textDelta: "BAD" });
        controller.enqueue({ type: "step-reset", path: [] });
        controller.enqueue({
          type: "part-start",
          path: [],
          part: { type: "text" },
        });
        controller.enqueue({ type: "text-delta", path: [3], textDelta: "OK" });
        controller.close();
      },
    });
    const messages = AssistantMessageStream.fromAssistantStream(source, {
      initialMessage: seededMessage,
      pathSpace: "absolute",
    });

    await expect(messages.unstable_result()).resolves.toMatchObject({
      parts: [
        expect.objectContaining({ type: "text", text: "SEED-1" }),
        expect.objectContaining({ type: "text", text: "SEED-2" }),
        expect.objectContaining({ type: "text", text: "OK" }),
      ],
    });
  });

  it("rejects seeded composition without an explicit path space", () => {
    const source = new ReadableStream<AssistantStreamChunk>({
      start(controller) {
        controller.close();
      },
    });

    expect(() =>
      AssistantMessageStream.fromAssistantStream(source, {
        initialMessage: seededMessage,
      } as never),
    ).toThrow(/pathSpace/);
  });

  it("cancels and unlocks the source when iteration stops early", async () => {
    const cancel = vi.fn();
    const readable = new ReadableStream<AssistantMessage>({
      start(controller) {
        controller.enqueue(message);
        controller.enqueue(message);
      },
      cancel,
    });
    const stream = new AssistantMessageStream(readable);

    const values: AssistantMessage[] = [];
    for await (const value of stream) {
      values.push(value);
      break;
    }

    expect(values).toEqual([message]);
    expect(cancel).toHaveBeenCalledOnce();
    expect(readable.locked).toBe(false);
  });

  it("unlocks a fully consumed source without cancelling it", async () => {
    const cancel = vi.fn();
    const readable = new ReadableStream<AssistantMessage>({
      start(controller) {
        controller.enqueue(message);
        controller.close();
      },
      cancel,
    });
    const stream = new AssistantMessageStream(readable);

    const values: AssistantMessage[] = [];
    for await (const value of stream) {
      values.push(value);
    }

    expect(values).toEqual([message]);
    expect(cancel).not.toHaveBeenCalled();
    expect(readable.locked).toBe(false);
  });
});
