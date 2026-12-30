import { describe, expect, it, vi } from "vitest";
import { AssistantMessageAccumulator } from "../accumulators/assistant-message-accumulator";
import { createAssistantStream } from "../modules/assistant-stream";
import type { AssistantMessage } from "../utils/types";
import type { Tool } from "./tool-types";
import { toolResultStream } from "./toolResultStream";

describe("ToolExecutionStream", () => {
  const onResponse = vi.fn();

  it.each<[string, Tool, string]>([
    [
      "a backend tool",
      {
        type: "backend",
        streamCall: async (reader) =>
          onResponse((await reader.response.get()).result),
      },
      "sunny",
    ],
    [
      "a frontend tool that already ran",
      {
        type: "frontend",
        parameters: { type: "object" },
        execute: () => "local",
        streamCall: async (reader) =>
          onResponse((await reader.response.get()).result),
      },
      "local",
    ],
  ])(
    "accepts a backend result that arrives after the call ended (%s)",
    async (_label, tool, firstResponse) => {
      onResponse.mockClear();
      const stream = createAssistantStream(async (controller) => {
        controller.enqueue({
          type: "part-start",
          path: [],
          part: {
            type: "tool-call",
            toolCallId: "call_1",
            toolName: "weather",
          },
        });
        controller.enqueue({
          type: "text-delta",
          path: [0],
          textDelta: '{"city":"Oslo"}',
        });
        controller.enqueue({ type: "tool-call-args-text-finish", path: [0] });
        controller.enqueue({ type: "part-finish", path: [0] });
        await new Promise((resolve) => setTimeout(resolve, 0));
        controller.enqueue({
          type: "result",
          path: [0],
          result: "sunny",
          isError: false,
        });
        controller.appendText("Take sunglasses.");
      })
        .pipeThrough(
          toolResultStream(
            { weather: tool },
            new AbortController().signal,
            async () => {},
          ),
        )
        .pipeThrough(new AssistantMessageAccumulator());

      let message: AssistantMessage | undefined;
      for await (const snapshot of stream) message = snapshot;

      expect(message?.parts).toMatchObject([
        { type: "tool-call", args: { city: "Oslo" }, result: "sunny" },
        { type: "text", text: "Take sunglasses." },
      ]);
      expect(onResponse.mock.calls).toEqual([[firstResponse]]);
    },
  );
});
