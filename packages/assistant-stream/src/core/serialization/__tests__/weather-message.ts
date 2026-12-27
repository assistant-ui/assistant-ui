import { expect } from "vitest";
import { AssistantMessageAccumulator } from "../../accumulators/assistant-message-accumulator";
import type { AssistantStreamChunk } from "../../AssistantStreamChunk";
import type { AssistantMessage } from "../../utils/types";

export async function expectWeatherMessage(
  decoded: readonly AssistantStreamChunk[],
  reportIndex: number,
) {
  const source = new ReadableStream<AssistantStreamChunk>({
    start(controller) {
      for (const chunk of decoded) {
        controller.enqueue(chunk);
      }
      controller.close();
    },
  });

  const messages: AssistantMessage[] = [];
  await source.pipeThrough(new AssistantMessageAccumulator()).pipeTo(
    new WritableStream({
      write(message) {
        messages.push(message);
      },
    }),
  );

  const interim = messages
    .filter(
      (message) =>
        message.parts[2]?.type === "tool-call" &&
        message.parts[2].isPreliminary,
    )
    .at(-1);
  expect(interim?.parts[2]).toMatchObject({
    type: "tool-call",
    state: "call",
    args: { city: "NYC" },
    result: { status: "working" },
    isPreliminary: true,
    status: { type: "running", isArgsComplete: true },
  });

  const message = messages.at(-1)!;
  expect(message.metadata.timing?.tokenCount).toBe(48);
  expect(message.parts[0]).toMatchObject({
    type: "reasoning",
    text: "Let me check the weather.",
  });
  expect(message.parts[1]).toMatchObject({
    type: "text",
    text: "Checking now.",
  });
  expect(message.parts[2]).toMatchObject({
    type: "tool-call",
    toolCallId: "call_1",
    toolName: "get_weather",
    state: "result",
    argsText: '{"city": "NYC"}',
    args: { city: "NYC" },
    result: { temp: 70 },
    isError: false,
    messages: [
      { role: "assistant", content: [{ type: "text", text: "Sunny" }] },
    ],
  });
  expect(message.parts[2]).not.toHaveProperty("isPreliminary");
  expect(message.parts[3]).toMatchObject({
    type: "source",
    sourceType: "url",
    id: "s1",
    url: "https://example.com",
    title: "Example",
  });
  expect(message.parts[4]).toMatchObject({
    type: "text",
    text: "It is sunny.",
  });
  expect(message.parts[5]).toMatchObject({
    type: "file",
    mimeType: "image/png",
    data: "aGVsbG8=",
  });
  expect(
    messages.map((snapshot) => snapshot.parts[reportIndex]),
  ).toContainEqual(
    expect.objectContaining({
      toolCallId: "call_report",
      isPreliminary: true,
      modelContent: [{ type: "text", text: "Preparing forecast" }],
    }),
  );
  expect(message.parts[reportIndex]).toHaveProperty("approval", {
    id: "approval_report",
    approved: true,
  });
  expect(message.parts[reportIndex]).toMatchObject({
    type: "tool-call",
    toolCallId: "call_report",
    state: "result",
    result: "ready",
    modelContent: [
      { type: "text", text: "Forecast attached" },
      {
        type: "file",
        data: "NzA=",
        mediaType: "text/plain",
        filename: "forecast.txt",
      },
    ],
  });
  expect(message.metadata.unstable_state).toEqual({ status: "running" });
  expect(message.metadata.unstable_data).toEqual([{ progress: 1 }]);
  expect(message.metadata.unstable_annotations).toEqual([
    { type: "citation", id: "a1" },
  ]);
  expect(message.metadata.steps).toEqual([
    {
      state: "finished",
      messageId: "msg_1",
      finishReason: "stop",
      usage: { inputTokens: 12, outputTokens: 34 },
      isContinued: false,
    },
  ]);
  expect(message.status).toEqual({
    type: "incomplete",
    reason: "error",
    error: {
      code: "weather_delay",
      message: "Forecast delayed",
      severity: "warning",
    },
  });
  return message;
}
