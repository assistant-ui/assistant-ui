import { describe, expect, it, vi } from "vitest";
import type { ChatModelRunResult } from "@assistant-ui/core";
import { RunAggregator, type RetainedMessageState } from "./run-aggregator";
import { parseAgUiEvent } from "../event-parser";
import type { AgUiEvent } from "../types";

const setup = () => {
  const current: ChatModelRunResult[] = [];
  const retained: {
    update: ChatModelRunResult;
    state: RetainedMessageState;
  }[] = [];
  const aggregator = new RunAggregator({
    showThinking: true,
    logger: { debug: vi.fn(), error: vi.fn() },
    emit: (update) => current.push(update),
    onRetainedMessage: (update, state) => retained.push({ update, state }),
    onTextMessageStart: () => {},
  });
  const send = (...events: Record<string, unknown>[]) => {
    for (const raw of events) {
      const event = parseAgUiEvent(raw);
      if (event) aggregator.handle(event as AgUiEvent);
    }
  };
  send(
    { type: "RUN_STARTED", runId: "run" },
    { type: "TEXT_MESSAGE_START", messageId: "answer", role: "assistant" },
    { type: "TEXT_MESSAGE_CONTENT", messageId: "answer", delta: "a1" },
    {
      type: "TOOL_CALL_START",
      toolCallId: "task",
      toolCallName: "task",
      parentMessageId: "answer",
    },
    {
      type: "SUBAGENT_STARTED",
      subagentRunId: "sub",
      name: "worker",
      parentToolCallId: "task",
    },
    {
      type: "TEXT_MESSAGE_START",
      messageId: "s1",
      role: "assistant",
      subagentRunId: "sub",
    },
    {
      type: "TEXT_MESSAGE_CONTENT",
      messageId: "s1",
      delta: "working",
      subagentRunId: "sub",
    },
  );
  return { aggregator, send, current, retained };
};

const taskOf = (content: readonly { type: string }[] | undefined) =>
  content?.find(
    (part) =>
      part.type === "tool-call" &&
      (part as { toolCallId?: string }).toolCallId === "task",
  ) as { messages?: { content: unknown[] }[] } | undefined;

describe("CUSTOM events emitted by a subagent", () => {
  it("keeps subagentRunId when parsing", () => {
    expect(
      parseAgUiEvent({
        type: "CUSTOM",
        name: "note",
        value: 1,
        subagentRunId: "sub",
      }),
    ).toEqual({
      type: "CUSTOM",
      name: "note",
      value: 1,
      subagentRunId: "sub",
    });
  });

  it("adds the data part to the subagent transcript", () => {
    const { send, current } = setup();
    send({
      type: "CUSTOM",
      name: "note",
      value: { a: 1 },
      subagentRunId: "sub",
    });

    const content = current.at(-1)?.content;
    expect(content?.filter((part) => part.type === "data")).toEqual([]);
    expect(taskOf(content)?.messages?.[0]?.content).toEqual([
      { type: "text", text: "working" },
      { type: "data", name: "note", data: { a: 1 } },
    ]);
  });

  it("keeps root custom events on the root message", () => {
    const { send, current } = setup();
    send({ type: "CUSTOM", name: "note", value: 1 });

    const content = current.at(-1)?.content;
    expect(content?.filter((part) => part.type === "data")).toEqual([
      { type: "data", name: "note", data: 1 },
    ]);
    expect(taskOf(content)?.messages?.[0]?.content).toEqual([
      { type: "text", text: "working" },
    ]);
  });

  it("routes the subagent's custom event to the message that owns the subagent", () => {
    const { aggregator, send, current, retained } = setup();
    aggregator.rebaseMessage("other", "answer");
    aggregator.announceRetained();
    const emitted = current.length;
    send({ type: "CUSTOM", name: "note", value: 1, subagentRunId: "sub" });

    expect(current).toHaveLength(emitted);
    expect(current.at(-1)?.content?.some((part) => part.type === "data")).toBe(
      false,
    );
    expect(
      taskOf(retained.at(-1)?.update.content)?.messages?.[0]?.content,
    ).toEqual([
      { type: "text", text: "working" },
      { type: "data", name: "note", data: 1 },
    ]);
  });
});
