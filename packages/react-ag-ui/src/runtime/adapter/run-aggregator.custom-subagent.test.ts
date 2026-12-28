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

  it("adds a nested subagent's data part to its own transcript", () => {
    const { send, current } = setup();
    send(
      {
        type: "TOOL_CALL_START",
        toolCallId: "inner-task",
        toolCallName: "task",
        parentMessageId: "s1",
        subagentRunId: "sub",
      },
      {
        type: "SUBAGENT_STARTED",
        subagentRunId: "inner",
        name: "helper",
        parentSubagentRunId: "sub",
        parentToolCallId: "inner-task",
      },
      { type: "TEXT_MESSAGE_CONTENT", delta: "root" },
      { type: "TEXT_MESSAGE_CONTENT", delta: "outer", subagentRunId: "sub" },
      { type: "TEXT_MESSAGE_CONTENT", delta: "A", subagentRunId: "inner" },
      { type: "CUSTOM", name: "note", value: 1, subagentRunId: "inner" },
      { type: "TEXT_MESSAGE_CONTENT", delta: "B", subagentRunId: "inner" },
      { type: "TEXT_MESSAGE_CONTENT", delta: " on", subagentRunId: "sub" },
      { type: "TEXT_MESSAGE_CONTENT", delta: " on" },
    );

    const content = current.at(-1)?.content;
    expect(content).toMatchObject([
      { type: "text", text: "a1" },
      { type: "tool-call", toolCallId: "task" },
      { type: "text", text: "root on" },
    ]);
    const outer = taskOf(content)?.messages?.[0]?.content;
    expect(outer).toMatchObject([
      { type: "text", text: "working" },
      {
        type: "tool-call",
        toolCallId: "inner-task",
        messages: [
          {
            id: "inner",
            content: [
              { type: "text", text: "A" },
              { type: "data", name: "note", data: 1 },
              { type: "text", text: "B" },
            ],
          },
        ],
      },
      { type: "text", text: "outer on" },
    ]);
  });

  it.each([
    { from: "an unknown subagent", dataScope: "ghost", textScope: undefined },
    { from: "the root", dataScope: undefined, textScope: "ghost" },
    { from: "another subagent", dataScope: "ghost", textScope: "stray" },
  ])(
    "keeps arrival order in the root message when $from sends data between text",
    ({ dataScope, textScope }) => {
      const { send, current } = setup();
      const textFrom = textScope ? { subagentRunId: textScope } : {};
      const dataFrom = dataScope ? { subagentRunId: dataScope } : {};
      send(
        { type: "TEXT_MESSAGE_START", messageId: "open", ...textFrom },
        { type: "TEXT_MESSAGE_CONTENT", delta: "A", ...textFrom },
        { type: "CUSTOM", name: "note", value: 1, ...dataFrom },
        { type: "TEXT_MESSAGE_CONTENT", delta: "B", ...textFrom },
      );

      expect(current.at(-1)?.content?.slice(-3)).toEqual([
        { type: "text", text: "A" },
        { type: "data", name: "note", data: 1 },
        { type: "text", text: "B" },
      ]);
    },
  );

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
