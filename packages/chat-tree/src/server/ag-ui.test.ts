import { EventType, type BaseEvent } from "@ag-ui/core";
import { describe, expect, it, vi } from "vitest";
import { readFrames } from "../__tests__/run.ts";
import { fromAgUiEvents } from "./ag-ui.ts";
import { Conversation } from "./conversation.ts";

async function* events(): AsyncGenerator<BaseEvent> {
  const e = (type: EventType, fields: object) =>
    ({ type, ...fields }) as BaseEvent;
  yield e(EventType.RUN_STARTED, { threadId: "t", runId: "r" });
  yield e(EventType.REASONING_MESSAGE_START, {
    messageId: "think",
    role: "reasoning",
  });
  yield e(EventType.REASONING_MESSAGE_CONTENT, {
    messageId: "think",
    delta: "Look it *up*.",
  });
  yield e(EventType.TOOL_CALL_START, {
    toolCallId: "c",
    toolCallName: "get_weather",
  });
  yield e(EventType.TOOL_CALL_ARGS, { toolCallId: "c", delta: '{"city":"Pa' });
  yield e(EventType.TOOL_CALL_ARGS, { toolCallId: "c", delta: 'ris"}' });
  yield e(EventType.TOOL_CALL_END, { toolCallId: "c" });
  yield e(EventType.TOOL_CALL_RESULT, {
    messageId: "m2",
    toolCallId: "c",
    content: "sunny",
  });
  yield e(EventType.TEXT_MESSAGE_START, { messageId: "m", role: "assistant" });
  yield e(EventType.TEXT_MESSAGE_CONTENT, {
    messageId: "m",
    delta: "# Sunny\n\nIt's ",
  });
  yield e(EventType.TEXT_MESSAGE_CONTENT, {
    messageId: "m",
    delta: "**warm**.",
  });
  yield e(EventType.TEXT_MESSAGE_END, { messageId: "m" });
  yield e(EventType.RUN_FINISHED, { threadId: "t", runId: "r" });
}

describe("fromAgUiEvents", () => {
  it("writes AG-UI events into the same tree as the AI SDK's", async () => {
    const conversation = new Conversation("c", { flushMs: 0 });
    const frames = await readFrames(
      conversation.run(
        { id: "weather", text: "Weather?" },
        fromAgUiEvents(events()),
      ),
    );
    // Each event that changes the tree is a frame of its own.
    expect(frames.length).toBeGreaterThan(8);
    const assistant = conversation.tree.children[1]!;
    expect(assistant.children).toEqual([
      {
        type: "reasoning",
        children: [
          {
            type: "element",
            tagName: "p",
            properties: {},
            children: [
              { type: "text", value: "Look it " },
              {
                type: "element",
                tagName: "em",
                properties: {},
                children: [{ type: "text", value: "up" }],
              },
              { type: "text", value: "." },
            ],
          },
        ],
      },
      {
        type: "tool-call",
        id: "c",
        name: "get_weather",
        args: { city: "Paris" },
        status: "done",
        children: [{ type: "tool-result", value: "sunny" }],
      },
      {
        type: "prose",
        children: [
          {
            type: "element",
            tagName: "h1",
            properties: {},
            children: [{ type: "text", value: "Sunny" }],
          },
          {
            type: "element",
            tagName: "p",
            properties: {},
            children: [
              { type: "text", value: "It's " },
              {
                type: "element",
                tagName: "strong",
                properties: {},
                children: [{ type: "text", value: "warm" }],
              },
              { type: "text", value: "." },
            ],
          },
        ],
      },
    ]);
    expect(conversation.tree.status).toBe("idle");
  });

  const p = (value: string) => ({
    type: "element",
    tagName: "p",
    properties: {},
    children: [{ type: "text", value }],
  });
  const run = async (
    list: ({ type: EventType } & Record<string, unknown>)[],
  ) => {
    async function* source(): AsyncGenerator<BaseEvent> {
      for (const event of list) yield event as BaseEvent;
    }
    const conversation = new Conversation("c", { flushMs: 0 });
    const frames = await readFrames(
      conversation.run({ id: "hi", text: "Hi" }, fromAgUiEvents(source())),
    );
    return { children: conversation.tree.children[1]!.children, frames };
  };

  it("reads chunks whose id comes only on the first one", async () => {
    const { children, frames } = await run([
      {
        type: EventType.REASONING_MESSAGE_CHUNK,
        messageId: "think",
        delta: "Look ",
      },
      { type: EventType.REASONING_MESSAGE_CHUNK, delta: "it up." },
      {
        type: EventType.TOOL_CALL_CHUNK,
        toolCallId: "a",
        toolCallName: "get_weather",
        delta: '{"city":',
      },
      { type: EventType.TOOL_CALL_CHUNK, delta: '"Paris"}' },
      {
        type: EventType.TOOL_CALL_CHUNK,
        toolCallId: "b",
        toolCallName: "stop",
      },
      { type: EventType.TOOL_CALL_RESULT, toolCallId: "a", content: "sunny" },
      { type: EventType.TEXT_MESSAGE_CHUNK, messageId: "m", delta: "It's " },
      { type: EventType.CUSTOM, name: "ping", value: 1 },
      { type: EventType.TEXT_MESSAGE_CHUNK, delta: "warm." },
      { type: EventType.TEXT_MESSAGE_CHUNK, messageId: "n", delta: "Bye." },
    ]);
    expect(children).toEqual([
      { type: "reasoning", children: [p("Look it up.")] },
      {
        type: "tool-call",
        id: "a",
        name: "get_weather",
        args: { city: "Paris" },
        status: "done",
        children: [{ type: "tool-result", value: "sunny" }],
      },
      {
        type: "tool-call",
        id: "b",
        name: "stop",
        args: {},
        status: "running",
        children: [],
      },
      { type: "prose", children: [p("It's warm.")] },
      { type: "prose", children: [p("Bye.")] },
    ]);
    // Every chunk is drawn as it comes, not only at the end.
    expect(frames.length).toBeGreaterThan(8);
  });

  it("leaves out every part of another role's message", async () => {
    const { children } = await run([
      { type: EventType.TEXT_MESSAGE_START, messageId: "u", role: "user" },
      { type: EventType.TEXT_MESSAGE_CONTENT, messageId: "u", delta: "secret" },
      { type: EventType.TEXT_MESSAGE_END, messageId: "u" },
      {
        type: EventType.TEXT_MESSAGE_CHUNK,
        messageId: "s",
        role: "system",
        delta: "secret",
      },
      { type: EventType.TEXT_MESSAGE_CHUNK, delta: "secret" },
      { type: EventType.TEXT_MESSAGE_CHUNK, messageId: "m", delta: "Hello." },
    ]);
    expect(children).toEqual([{ type: "prose", children: [p("Hello.")] }]);
  });

  it("leaves out what a subagent produced, and keeps the parent's open chunk going", async () => {
    const subagentRunId = "sub";
    const { children } = await run([
      {
        type: EventType.TOOL_CALL_START,
        toolCallId: "ask",
        toolCallName: "ask_weather_agent",
      },
      { type: EventType.TOOL_CALL_END, toolCallId: "ask" },
      {
        type: EventType.SUBAGENT_STARTED,
        subagentRunId,
        name: "weather",
        parentToolCallId: "ask",
      },
      {
        type: EventType.REASONING_MESSAGE_CHUNK,
        messageId: "think",
        delta: "hidden",
        subagentRunId,
      },
      {
        type: EventType.TOOL_CALL_START,
        toolCallId: "look",
        toolCallName: "look_up",
        subagentRunId,
      },
      { type: EventType.TOOL_CALL_END, toolCallId: "look", subagentRunId },
      {
        type: EventType.TOOL_CALL_RESULT,
        toolCallId: "look",
        content: "sunny",
        subagentRunId,
      },
      {
        type: EventType.TEXT_MESSAGE_START,
        messageId: "s",
        role: "assistant",
        subagentRunId,
      },
      {
        type: EventType.TEXT_MESSAGE_CONTENT,
        messageId: "s",
        delta: "Sunny.",
        subagentRunId,
      },
      { type: EventType.TEXT_MESSAGE_CHUNK, messageId: "m", delta: "It's " },
      { type: EventType.TEXT_MESSAGE_END, messageId: "s", subagentRunId },
      {
        type: EventType.TEXT_MESSAGE_CHUNK,
        messageId: "t",
        delta: "hidden",
        subagentRunId,
      },
      { type: EventType.TEXT_MESSAGE_CHUNK, delta: "sunny." },
      { type: EventType.SUBAGENT_FINISHED, subagentRunId },
      {
        type: EventType.TOOL_CALL_RESULT,
        toolCallId: "ask",
        content: "Sunny.",
      },
    ]);
    expect(children).toEqual([
      {
        type: "tool-call",
        id: "ask",
        name: "ask_weather_agent",
        args: {},
        status: "done",
        children: [{ type: "tool-result", value: "Sunny." }],
      },
      { type: "prose", children: [p("It's sunny.")] },
    ]);
  });

  it("ends the run in error on RUN_ERROR, and tells only the server why", async () => {
    async function* failing(): AsyncGenerator<BaseEvent> {
      yield { type: EventType.RUN_ERROR, message: "boom" } as BaseEvent;
    }
    const onError = vi.fn();
    const conversation = new Conversation("c", { onError });
    const frames = await readFrames(
      conversation.run({ id: "hi", text: "Hi" }, fromAgUiEvents(failing())),
    );
    expect(conversation.tree).toMatchObject({
      status: "error",
      error: "Something went wrong.",
    });
    expect(onError).toHaveBeenCalledExactlyOnceWith(new Error("boom"));
    expect(JSON.stringify(frames)).not.toContain("boom");
  });
});
