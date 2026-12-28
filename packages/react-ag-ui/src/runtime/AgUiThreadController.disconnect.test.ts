import { agUiWireMessageId } from "./adapter/conversions";
import { describe, expect, it } from "vitest";
import { HttpAgent } from "@ag-ui/client";
import type { AppendMessage } from "@assistant-ui/core";
import { AgUiThreadController } from "./AgUiThreadController";
import { makeLogger } from "./logger";

const localId = (core: AgUiThreadController, wireId: string) => {
  const item = core
    .getMessageRepository()
    .messages.find(({ message }) => agUiWireMessageId(message) === wireId);
  expect(item, `Missing message with wire id "${wireId}"`).toBeDefined();
  return item!.message.id;
};

const userMessage: AppendMessage = {
  role: "user",
  content: [{ type: "text", text: "hello" }],
  attachments: [],
  metadata: { custom: {} },
  createdAt: new Date(0),
  parentId: null,
  sourceId: null,
  runConfig: {},
  startRun: true,
};

const toSse = (events: object[]) =>
  events.map((event) => `data: ${JSON.stringify(event)}\n\n`).join("");

function createControllerWithBody(getBody: (init: RequestInit) => BodyInit) {
  const agent = new HttpAgent({
    url: "https://example.invalid",
    fetch: async (_url: unknown, init: RequestInit) =>
      new Response(getBody(init), {
        headers: { "Content-Type": "text/event-stream" },
      }),
  });
  return new AgUiThreadController({
    agent,
    logger: makeLogger(),
    showThinking: false,
  });
}

const createController = (events: object[]) =>
  createControllerWithBody(() => toSse(events));

// The trailing state marker proves the opening events were applied while the
// response is still open.
function createHeldOpenController(
  getOpeningEvents: (requestMessages: object[]) => object[],
) {
  const marker = { marker: "opening-events-applied" };
  let endStream!: (lastEvents: object[]) => void;
  const streamEnd = new Promise<object[]>((resolve) => {
    endStream = resolve;
  });
  const core = createControllerWithBody((init) => {
    const openingEvents = getOpeningEvents(
      JSON.parse(init.body as string).messages ?? [],
    );
    return new ReadableStream<Uint8Array>({
      async start(controller) {
        const send = (events: object[]) =>
          controller.enqueue(new TextEncoder().encode(toSse(events)));
        send([...openingEvents, { type: "STATE_SNAPSHOT", snapshot: marker }]);
        const lastEvents = await streamEnd;
        if (lastEvents.length > 0) send(lastEvents);
        controller.close();
      },
    });
  });
  const openingEventsApplied = new Promise<void>((resolve) => {
    const unsubscribe = core.subscribe(() => {
      if (JSON.stringify(core.getState()) === JSON.stringify(marker)) {
        unsubscribe();
        resolve();
      }
    });
  });
  return { core, openingEventsApplied, endStream };
}

const start = { type: "RUN_STARTED", threadId: "thread", runId: "run" };
const text = [
  { type: "TEXT_MESSAGE_START", messageId: "answer", role: "assistant" },
  {
    type: "TEXT_MESSAGE_CONTENT",
    messageId: "answer",
    delta: "partial answer",
  },
];

describe("AgUiThreadController HTTP stream closure", () => {
  it.each([false, true])(
    "settles a partial answer when EOF arrives without RUN_FINISHED (text ended: %s)",
    async (textEnded) => {
      const events = [
        start,
        ...text,
        ...(textEnded
          ? [{ type: "TEXT_MESSAGE_END", messageId: "answer" }]
          : []),
      ];
      const core = createController(events);

      await core.append(userMessage);

      expect(core.isRunning()).toBe(false);
      expect(core.getMessages().at(-1)).toMatchObject({
        id: localId(core, "answer"),
        content: [{ type: "text", text: "partial answer" }],
        status: { type: "incomplete", reason: "error" },
      });

      events.splice(
        0,
        events.length,
        start,
        { type: "TEXT_MESSAGE_START", messageId: "next", role: "assistant" },
        {
          type: "TEXT_MESSAGE_CONTENT",
          messageId: "next",
          delta: "next answer",
        },
        { type: "TEXT_MESSAGE_END", messageId: "next" },
        {
          type: "RUN_FINISHED",
          threadId: "thread",
          runId: "run",
        },
      );
      await core.append({
        ...userMessage,
        parentId: core.getMessages().at(-1)!.id,
      });
      expect(core.isRunning()).toBe(false);
      expect(core.getMessages().at(-1)).toMatchObject({
        id: localId(core, "next"),
        content: [{ type: "text", text: "next answer" }],
        status: { type: "complete" },
      });
    },
  );

  it("continues from authoritative snapshot text before completing", async () => {
    const core = createController([
      start,
      ...text,
      { type: "CUSTOM", name: "before", value: { retained: true } },
      {
        type: "MESSAGES_SNAPSHOT",
        messages: [
          { id: "answer", role: "assistant", content: "snapshot answer" },
        ],
      },
      {
        type: "TEXT_MESSAGE_CONTENT",
        messageId: "answer",
        delta: " continued",
      },
      { type: "CUSTOM", name: "after", value: { retained: true } },
      { type: "TEXT_MESSAGE_END", messageId: "answer" },
      { type: "RUN_FINISHED", threadId: "thread", runId: "run" },
    ]);

    await core.append(userMessage);

    expect(core.getMessages().at(-1)).toMatchObject({
      id: localId(core, "answer"),
      content: [
        { type: "text", text: "snapshot answer continued" },
        { type: "data", name: "before", data: { retained: true } },
        { type: "data", name: "after", data: { retained: true } },
      ],
      status: { type: "complete" },
    });
  });

  it("appends text after a snapshot that precedes the text stream", async () => {
    const core = createController([
      start,
      {
        type: "MESSAGES_SNAPSHOT",
        messages: [
          { id: "answer", role: "assistant", content: "snapshot answer" },
        ],
      },
      { type: "TEXT_MESSAGE_START", messageId: "answer", role: "assistant" },
      {
        type: "TEXT_MESSAGE_CONTENT",
        messageId: "answer",
        delta: " continued",
      },
      { type: "TEXT_MESSAGE_END", messageId: "answer" },
      { type: "RUN_FINISHED", threadId: "thread", runId: "run" },
    ]);

    await core.append(userMessage);

    expect(core.getMessages().at(-1)).toMatchObject({
      id: "answer",
      content: [{ type: "text", text: "snapshot answer continued" }],
      status: { type: "complete" },
    });
  });

  it("settles a nested assistant when EOF follows a snapshot", async () => {
    const core = createController([
      start,
      ...text,
      { type: "TOOL_CALL_START", toolCallId: "task", toolCallName: "task" },
      {
        type: "SUBAGENT_STARTED",
        subagentRunId: "sub",
        name: "worker",
        parentToolCallId: "task",
      },
      {
        type: "TEXT_MESSAGE_START",
        messageId: "sub-answer",
        role: "assistant",
        subagentRunId: "sub",
      },
      {
        type: "TEXT_MESSAGE_CONTENT",
        messageId: "sub-answer",
        delta: "working",
        subagentRunId: "sub",
      },
      { type: "TOOL_CALL_END", toolCallId: "task" },
      {
        type: "TOOL_CALL_RESULT",
        messageId: "task-result",
        toolCallId: "task",
        content: "started",
        role: "tool",
      },
      {
        type: "MESSAGES_SNAPSHOT",
        messages: [
          {
            id: "answer",
            role: "assistant",
            content: "snapshot answer",
            toolCalls: [
              {
                id: "task",
                type: "function",
                function: { name: "task", arguments: "{}" },
              },
            ],
          },
          {
            id: "task-result",
            role: "tool",
            toolCallId: "task",
            content: "started",
          },
        ],
      },
    ]);

    await core.append(userMessage);

    expect(core.getMessages().at(-1)).toMatchObject({
      id: localId(core, "answer"),
      status: { type: "incomplete", reason: "error" },
      content: [
        { type: "text", text: "snapshot answer" },
        {
          type: "tool-call",
          toolCallId: "task",
          messages: [
            {
              id: "sub",
              status: { type: "incomplete", reason: "error" },
              content: [{ type: "text", text: "working" }],
            },
          ],
        },
      ],
    });
  });

  it("settles a cut-off answer and its nested assistant when a snapshot advanced past them", async () => {
    const core = createController([
      start,
      ...text,
      { type: "TOOL_CALL_START", toolCallId: "task", toolCallName: "task" },
      {
        type: "SUBAGENT_STARTED",
        subagentRunId: "sub",
        name: "worker",
        parentToolCallId: "task",
      },
      {
        type: "TEXT_MESSAGE_START",
        messageId: "sub-answer",
        role: "assistant",
        subagentRunId: "sub",
      },
      {
        type: "TEXT_MESSAGE_CONTENT",
        messageId: "sub-answer",
        delta: "working",
        subagentRunId: "sub",
      },
      { type: "TOOL_CALL_END", toolCallId: "task" },
      {
        type: "TOOL_CALL_RESULT",
        messageId: "task-result",
        toolCallId: "task",
        content: "started",
        role: "tool",
      },
      {
        type: "MESSAGES_SNAPSHOT",
        messages: [
          {
            id: "answer",
            role: "assistant",
            content: "snapshot answer",
            toolCalls: [
              {
                id: "task",
                type: "function",
                function: { name: "task", arguments: "{}" },
              },
            ],
          },
          {
            id: "task-result",
            role: "tool",
            toolCallId: "task",
            content: "started",
          },
          { id: "next", role: "assistant", content: "next step" },
        ],
      },
    ]);

    await core.append(userMessage);

    const answer = core
      .getMessages()
      .find((message) => agUiWireMessageId(message) === "answer");
    expect(answer?.status).toMatchObject({
      type: "incomplete",
      reason: "error",
    });
    expect(answer?.content[1]).toMatchObject({
      type: "tool-call",
      toolCallId: "task",
      messages: [
        { id: "sub", status: { type: "incomplete", reason: "error" } },
      ],
    });
    expect(
      core
        .getMessages()
        .find((message) => agUiWireMessageId(message) === "next")?.status?.type,
    ).toBe("complete");
  });

  it.each([
    {
      name: "mid-text after the move",
      events: [
        { type: "TEXT_MESSAGE_CONTENT", messageId: "answer", delta: " more" },
      ],
      status: { type: "incomplete", reason: "error" },
    },
    {
      name: "right after the move",
      events: [],
      status: { type: "incomplete", reason: "error" },
    },
    {
      name: "after the frame closed",
      before: [{ type: "TEXT_MESSAGE_END", messageId: "answer" }],
      events: [],
      status: { type: "complete" },
    },
  ])(
    "settles a moved-off answer at EOF $name",
    async ({ before = [], events, status }) => {
      const core = createController([
        start,
        ...text,
        ...before,
        {
          type: "MESSAGES_SNAPSHOT",
          messages: [
            { id: "question", role: "user", content: "hello" },
            { id: "answer", role: "assistant", content: "partial answer" },
            { id: "next", role: "assistant", content: "next step" },
          ],
        },
        ...events,
      ]);

      await core.append(userMessage);

      expect(core.isRunning()).toBe(false);
      expect(
        core
          .getMessages()
          .find((message) => agUiWireMessageId(message) === "answer")?.status,
      ).toMatchObject(status);
    },
  );

  it("streams a nested assistant that starts after a snapshot", async () => {
    const core = createController([
      start,
      ...text,
      { type: "TEXT_MESSAGE_END", messageId: "answer" },
      { type: "TOOL_CALL_START", toolCallId: "task", toolCallName: "task" },
      { type: "TOOL_CALL_END", toolCallId: "task" },
      {
        type: "MESSAGES_SNAPSHOT",
        messages: [
          {
            id: "answer",
            role: "assistant",
            content: "snapshot answer",
            toolCalls: [
              {
                id: "task",
                type: "function",
                function: { name: "task", arguments: "{}" },
              },
            ],
          },
        ],
      },
      {
        type: "SUBAGENT_STARTED",
        subagentRunId: "sub",
        name: "worker",
        parentToolCallId: "task",
      },
      {
        type: "TEXT_MESSAGE_START",
        messageId: "sub-answer",
        role: "assistant",
        subagentRunId: "sub",
      },
      {
        type: "TEXT_MESSAGE_CONTENT",
        messageId: "sub-answer",
        delta: "working",
        subagentRunId: "sub",
      },
      {
        type: "TEXT_MESSAGE_END",
        messageId: "sub-answer",
        subagentRunId: "sub",
      },
      { type: "SUBAGENT_FINISHED", subagentRunId: "sub" },
      { type: "RUN_FINISHED", threadId: "thread", runId: "run" },
    ]);

    await core.append(userMessage);

    expect(core.getMessages().at(-1)).toMatchObject({
      id: localId(core, "answer"),
      content: [
        { type: "text", text: "snapshot answer" },
        {
          type: "tool-call",
          toolCallId: "task",
          messages: [
            {
              id: "sub",
              status: { type: "complete" },
              content: [{ type: "text", text: "working" }],
            },
          ],
        },
      ],
    });
  });

  it("retains snapshot tool calls when later events emit before RUN_FINISHED", async () => {
    const core = createController([
      start,
      ...text,
      { type: "TEXT_MESSAGE_END", messageId: "answer" },
      {
        type: "MESSAGES_SNAPSHOT",
        messages: [
          {
            id: "answer",
            role: "assistant",
            content: "snapshot answer",
            toolCalls: [
              {
                id: "lookup",
                type: "function",
                function: { name: "lookup", arguments: "{}" },
              },
            ],
          },
          {
            id: "lookup-result",
            role: "tool",
            toolCallId: "lookup",
            content: "ok",
          },
        ],
      },
      { type: "CUSTOM", name: "after", value: { retained: true } },
      { type: "RUN_FINISHED", threadId: "thread", runId: "run" },
    ]);

    await core.append(userMessage);

    expect(core.getMessages().at(-1)).toMatchObject({
      id: localId(core, "answer"),
      content: [
        { type: "text", text: "snapshot answer" },
        { type: "tool-call", toolCallId: "lookup", result: "ok" },
        { type: "data", name: "after", data: { retained: true } },
      ],
      status: { type: "complete" },
    });
  });

  it("keeps a nested snapshot call pending after RUN_FINISHED", async () => {
    const core = createController([
      start,
      {
        type: "SUBAGENT_STARTED",
        subagentRunId: "sub",
        name: "worker",
        parentToolCallId: "task",
      },
      {
        type: "MESSAGES_SNAPSHOT",
        messages: [
          {
            id: "snapshot-answer",
            role: "assistant",
            content: "snapshot answer",
            toolCalls: [
              {
                id: "task",
                type: "function",
                function: { name: "task", arguments: "{}" },
              },
            ],
          },
          {
            id: "task-result",
            role: "tool",
            toolCallId: "task",
            content: "started",
          },
          {
            id: "sub-answer",
            role: "assistant",
            content: "waiting",
            toolCalls: [
              {
                id: "inner",
                type: "function",
                function: { name: "lookup", arguments: "{}" },
              },
            ],
            subagentRunId: "sub",
          },
        ],
      },
      { type: "SUBAGENT_FINISHED", subagentRunId: "sub" },
      { type: "RUN_FINISHED", threadId: "thread", runId: "run" },
    ]);

    await core.append(userMessage);

    expect(core.getMessages().at(-1)?.status).toMatchObject({
      type: "requires-action",
      reason: "tool-calls",
    });
    expect(core.getPendingToolCalls()).toEqual({
      messageId: "snapshot-answer",
      toolCallIds: ["inner"],
    });
  });

  it("does not reopen a snapshot call excluded by the producer", async () => {
    const core = createController([
      start,
      ...text,
      { type: "TEXT_MESSAGE_END", messageId: "answer" },
      {
        type: "MESSAGES_SNAPSHOT",
        messages: [
          {
            id: "answer",
            role: "assistant",
            content: "snapshot answer",
            toolCalls: [
              {
                id: "task",
                type: "function",
                function: { name: "task", arguments: "{}" },
              },
              {
                id: "resolved",
                type: "function",
                function: { name: "lookup", arguments: "{}" },
              },
            ],
          },
          {
            id: "resolved-result",
            role: "tool",
            toolCallId: "resolved",
            content: "done",
          },
        ],
      },
      {
        type: "RUN_FINISHED",
        threadId: "thread",
        runId: "run",
        outcome: { type: "success", pendingToolCallIds: ["resolved"] },
      },
    ]);

    await core.append(userMessage);

    expect(core.getMessages().at(-1)?.status).toMatchObject({
      type: "complete",
      reason: "unknown",
    });
    expect(core.getPendingToolCalls()).toBeNull();
  });

  it("lists only the snapshot calls the producer left pending", async () => {
    const core = createController([
      start,
      {
        type: "MESSAGES_SNAPSHOT",
        messages: [
          {
            id: "answer",
            role: "assistant",
            content: "snapshot answer",
            toolCalls: [
              {
                id: "listed",
                type: "function",
                function: { name: "task", arguments: "{}" },
              },
              {
                id: "unlisted",
                type: "function",
                function: { name: "task", arguments: "{}" },
              },
            ],
          },
        ],
      },
      {
        type: "RUN_FINISHED",
        threadId: "thread",
        runId: "run",
        outcome: { type: "success", pendingToolCallIds: ["listed"] },
      },
    ]);

    await core.append(userMessage);

    expect(core.getMessages().at(-1)?.status).toMatchObject({
      type: "requires-action",
      reason: "tool-calls",
    });
    expect(core.getPendingToolCalls()).toEqual({
      messageId: "answer",
      toolCallIds: ["listed"],
    });
  });

  it.each([false, true])(
    "settles a known answer with a top-level snapshot call (RUN_FINISHED: %s)",
    async (runFinished) => {
      const core = createController([
        start,
        ...text,
        { type: "TEXT_MESSAGE_END", messageId: "answer" },
        {
          type: "MESSAGES_SNAPSHOT",
          messages: [
            {
              id: "answer",
              role: "assistant",
              content: "snapshot answer",
              toolCalls: [
                {
                  id: "task",
                  type: "function",
                  function: { name: "task", arguments: "{}" },
                },
              ],
            },
          ],
        },
        ...(runFinished
          ? [{ type: "RUN_FINISHED", threadId: "thread", runId: "run" }]
          : []),
      ]);

      await core.append(userMessage);

      expect(core.getMessages().at(-1)?.status).toMatchObject(
        runFinished
          ? { type: "requires-action", reason: "tool-calls" }
          : { type: "incomplete", reason: "error" },
      );
      expect(core.getPendingToolCalls()).toEqual(
        runFinished
          ? { messageId: localId(core, "answer"), toolCallIds: ["task"] }
          : null,
      );
    },
  );

  it.each(["eof", "finished", "error"])(
    "preserves snapshot content when the stream closes (%s)",
    async (terminal) => {
      const core = createController([
        start,
        ...text,
        { type: "TEXT_MESSAGE_END", messageId: "answer" },
        {
          type: "MESSAGES_SNAPSHOT",
          messages: [
            { id: "history", role: "assistant", content: "previous answer" },
            { id: "answer", role: "assistant", content: "snapshot answer" },
          ],
        },
        ...(terminal === "finished"
          ? [{ type: "RUN_FINISHED", threadId: "thread", runId: "run" }]
          : terminal === "error"
            ? [{ type: "RUN_ERROR", message: "provider failed" }]
            : []),
      ]);

      const run = core.append(userMessage);
      if (terminal === "error")
        await expect(run).rejects.toThrow("provider failed");
      else await run;

      expect(core.isRunning()).toBe(false);
      expect(core.getMessages().at(-1)).toMatchObject({
        id: localId(core, "answer"),
        content: [{ type: "text", text: "snapshot answer" }],
        status:
          terminal === "finished"
            ? { type: "complete" }
            : { type: "incomplete", reason: "error" },
      });
      expect(
        core
          .getMessages()
          .find((message) => agUiWireMessageId(message) === "history")?.status,
      ).toMatchObject({ type: "complete" });
    },
  );

  it("keeps an unresolved-call snapshot running until the stream ends", async () => {
    const events = [
      start,
      ...text,
      { type: "TEXT_MESSAGE_END", messageId: "answer" },
      { type: "TOOL_CALL_START", toolCallId: "task", toolCallName: "task" },
      { type: "TOOL_CALL_END", toolCallId: "task" },
      {
        type: "SUBAGENT_STARTED",
        subagentRunId: "sub",
        name: "worker",
        parentToolCallId: "task",
      },
      {
        type: "TEXT_MESSAGE_START",
        messageId: "sub-answer",
        role: "assistant",
        subagentRunId: "sub",
      },
      {
        type: "TEXT_MESSAGE_CONTENT",
        messageId: "sub-answer",
        delta: "working",
        subagentRunId: "sub",
      },
      {
        type: "TEXT_MESSAGE_END",
        messageId: "sub-answer",
        subagentRunId: "sub",
      },
      {
        type: "MESSAGES_SNAPSHOT",
        messages: [
          {
            id: "answer",
            role: "assistant",
            content: "partial answer",
            toolCalls: [
              {
                id: "task",
                type: "function",
                function: { name: "task", arguments: "{}" },
              },
            ],
          },
        ],
      },
    ];
    const { core, openingEventsApplied, endStream } = createHeldOpenController(
      () => events,
    );

    const run = core.append(userMessage);
    await openingEventsApplied;
    const answerDuringRun = core
      .getMessages()
      .find((message) => agUiWireMessageId(message) === "answer");
    const toolCallDuringRun = answerDuringRun?.content.find(
      (part) => part.type === "tool-call",
    );
    const subagentDuringRun =
      toolCallDuringRun?.type === "tool-call"
        ? toolCallDuringRun.messages?.find((message) => message.id === "sub")
        : undefined;
    const statusDuringRun = {
      isRunning: core.isRunning(),
      answerStatus: answerDuringRun?.status,
      subagentStatus: subagentDuringRun?.status,
    };

    endStream([]);
    await run;

    expect(statusDuringRun).toMatchObject({
      isRunning: true,
      answerStatus: { type: "running" },
      subagentStatus: { type: "running" },
    });
    expect(core.isRunning()).toBe(false);
    const answerAfterRun = core
      .getMessages()
      .find((message) => agUiWireMessageId(message) === "answer");
    expect(answerAfterRun?.status).toMatchObject({
      type: "incomplete",
      reason: "error",
    });
    const toolCallAfterRun = answerAfterRun?.content.find(
      (part) => part.type === "tool-call",
    );
    const subagentAfterRun =
      toolCallAfterRun?.type === "tool-call"
        ? toolCallAfterRun.messages?.find((message) => message.id === "sub")
        : undefined;
    expect(subagentAfterRun?.status).toMatchObject({
      type: "incomplete",
      reason: "error",
    });
  });

  it.each([
    {
      ending: "EOF",
      runFinished: false,
      expectedStatus: { type: "incomplete", reason: "error" },
    },
    {
      ending: "RUN_FINISHED",
      runFinished: true,
      expectedStatus: { type: "requires-action", reason: "tool-calls" },
    },
  ])(
    "tracks an answer introduced only by a snapshot through $ending",
    async ({ runFinished, expectedStatus }) => {
      const snapshotAnswer = {
        id: "snapshot-answer",
        role: "assistant",
        content: "Let me check.",
        toolCalls: [
          {
            id: "snapshot-task",
            type: "function",
            function: { name: "task", arguments: "{}" },
          },
        ],
      };
      const { core, openingEventsApplied, endStream } =
        createHeldOpenController((messages) => [
          start,
          {
            type: "MESSAGES_SNAPSHOT",
            messages: [...messages, snapshotAnswer],
          },
        ]);

      const run = core.append(userMessage);
      await openingEventsApplied;
      const answerDuringRun = core
        .getMessages()
        .find(({ id }) => id === "snapshot-answer");
      const statusDuringRun = {
        isRunning: core.isRunning(),
        answerStatus: answerDuringRun?.status,
      };

      endStream(
        runFinished
          ? [{ type: "RUN_FINISHED", threadId: "thread", runId: "run" }]
          : [],
      );
      await run;

      expect(
        core.getMessages().find(({ id }) => id === "snapshot-answer")?.status,
      ).toMatchObject(expectedStatus);
      expect(core.getPendingToolCalls()).toEqual(
        runFinished
          ? { messageId: "snapshot-answer", toolCallIds: ["snapshot-task"] }
          : null,
      );
      expect(statusDuringRun).toMatchObject({
        isRunning: true,
        answerStatus: { type: "running" },
      });
    },
  );

  it.each(
    [
      {
        ending: "EOF",
        runFinished: false,
        expectedStatus: { type: "incomplete", reason: "error" },
      },
      {
        ending: "RUN_FINISHED",
        runFinished: true,
        expectedStatus: { type: "requires-action", reason: "tool-calls" },
      },
    ].flatMap((row) => [
      { ...row, shape: "with text", otherContent: "Let me check." },
      { ...row, shape: "with no text", otherContent: "" },
    ]),
  )(
    "keeps a moved-to assistant $shape running when a later snapshot adds a tool call through $ending",
    async ({ runFinished, expectedStatus, otherContent }) => {
      const answer = { id: "answer", role: "assistant", content: "a1" };
      const other = (withCall: boolean) => ({
        id: "other",
        role: "assistant",
        content: otherContent,
        ...(withCall && {
          toolCalls: [
            {
              id: "ocall",
              type: "function",
              function: { name: "lookup", arguments: "{}" },
            },
          ],
        }),
      });
      const { core, openingEventsApplied, endStream } =
        createHeldOpenController((messages) => [
          start,
          {
            type: "TEXT_MESSAGE_START",
            messageId: "answer",
            role: "assistant",
          },
          {
            type: "TEXT_MESSAGE_CONTENT",
            messageId: "answer",
            delta: "a1",
          },
          { type: "TEXT_MESSAGE_END", messageId: "answer" },
          {
            type: "MESSAGES_SNAPSHOT",
            messages: [...messages, answer, other(false)],
          },
          {
            type: "MESSAGES_SNAPSHOT",
            messages: [...messages, answer, other(true)],
          },
        ]);

      const run = core.append(userMessage);
      await openingEventsApplied;
      const otherDuringRun = core
        .getMessages()
        .find(({ id }) => id === "other");
      const statusDuringRun = {
        isRunning: core.isRunning(),
        status: otherDuringRun?.status,
      };

      endStream(
        runFinished
          ? [{ type: "RUN_FINISHED", threadId: "thread", runId: "run" }]
          : [],
      );
      await run;

      expect(statusDuringRun).toMatchObject({
        isRunning: true,
        status: { type: "running" },
      });
      expect(core.isRunning()).toBe(false);
      expect(
        core.getMessages().find(({ id }) => id === "other")?.status,
      ).toMatchObject(expectedStatus);
      expect(core.getPendingToolCalls()).toEqual(
        runFinished ? { messageId: "other", toolCallIds: ["ocall"] } : null,
      );
    },
  );
});
