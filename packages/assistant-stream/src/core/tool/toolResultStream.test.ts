import { createContext, runInContext } from "node:vm";
import { afterEach, describe, expect, it, vi } from "vitest";
import {
  toolResultStream as unstable_toolResultStream,
  unstable_runPendingTools,
} from "./toolResultStream";
import { NO_RESULT, ToolResponse } from "./ToolResponse";
import type { AssistantStreamChunk } from "../AssistantStreamChunk";
import type { AssistantMessage, ToolCallPart } from "../utils/types";
import type { Tool } from "./tool-types";
import { promiseWithResolvers } from "../../utils/promiseWithResolvers";
import { createAssistantStream } from "../modules/assistant-stream";
import { AssistantMessageAccumulator } from "../accumulators/assistant-message-accumulator";
import { AssistantMessageStream } from "../accumulators/AssistantMessageStream";

const createPendingToolMessage = (toolCallId: string): AssistantMessage => ({
  role: "assistant",
  status: { type: "requires-action", reason: "tool-calls" },
  parts: [
    {
      type: "tool-call",
      toolCallId,
      toolName: "tool",
      args: {},
    } as ToolCallPart,
  ],
  content: [],
  metadata: {
    unstable_state: {},
    unstable_data: [],
    unstable_annotations: [],
    steps: [],
    custom: {},
  },
});

const captureUnhandledRejections = async (
  callback: () => Promise<void>,
): Promise<unknown[]> => {
  const reasons: unknown[] = [];
  const listener = (reason: unknown) => reasons.push(reason);
  process.on("unhandledRejection", listener);
  try {
    await callback();
    await new Promise((resolve) => setTimeout(resolve, 0));
    return reasons;
  } finally {
    process.off("unhandledRejection", listener);
  }
};

afterEach(() => {
  vi.restoreAllMocks();
});

describe("unstable_runPendingTools", () => {
  it.each([false, true])(
    "allows tools to mutate nested arguments (streamed: %s)",
    async (streamed) => {
      const message = await AssistantMessageStream.fromAssistantStream(
        createAssistantStream(async (controller) => {
          const call = controller.addToolCallPart({
            toolName: "sort",
            toolCallId: "sort-1",
          });
          const text = '{"items":[3,1,2],"filter":{"enabled":true}}';
          for (const delta of streamed ? text : [text])
            call.argsText.append(delta);
          await call.close();
        }),
      ).unstable_result();
      const result = await unstable_runPendingTools(
        message,
        {
          sort: {
            parameters: { type: "object" },
            execute: (args) => {
              (args.items as number[]).sort();
              (args.filter as { enabled: boolean }).enabled = false;
              return args;
            },
          },
        },
        new AbortController().signal,
        async () => {},
      );
      expect(result.parts[0]).toMatchObject({
        result: { items: [1, 2, 3], filter: { enabled: false } },
      });
    },
  );

  it("keeps each pending call's result when tool call IDs are reused", async () => {
    const message = await AssistantMessageStream.fromAssistantStream(
      createAssistantStream(async (controller) => {
        for (const city of ["Paris", "Tokyo"]) {
          const call = controller.addToolCallPart({
            toolCallId: "reused",
            toolName: "lookup",
          });
          call.argsText.append(JSON.stringify({ city }));
          await call.close();
        }
      }),
    ).unstable_result();

    const settled = await unstable_runPendingTools(
      message,
      {
        lookup: {
          parameters: { type: "object" },
          execute: (args) => `weather for ${args.city}`,
        },
      },
      new AbortController().signal,
      async () => {},
    );

    expect(settled.parts).toMatchObject([
      { state: "result", result: "weather for Paris" },
      { state: "result", result: "weather for Tokyo" },
    ]);
  });

  it("keeps provider messages when a pending tool settles", async () => {
    const settled = await unstable_runPendingTools(
      createPendingToolMessage("messages"),
      {
        tool: {
          parameters: { type: "object", properties: {} },
          execute: () =>
            new ToolResponse({
              result: "done",
              messages: [{ role: "assistant", content: [] }],
            }),
        },
      },
      new AbortController().signal,
      async () => {},
    );

    expect(settled.parts[0]).toMatchObject({
      state: "result",
      result: "done",
      messages: [{ role: "assistant", content: [] }],
    });
    expect(settled.content).toEqual(settled.parts);
  });

  it("leaves messages that are not a message list off a settled tool", async () => {
    const settled = await unstable_runPendingTools(
      createPendingToolMessage("messages"),
      {
        tool: {
          parameters: { type: "object", properties: {} },
          execute: () =>
            new ToolResponse({
              result: "done",
              messages: [{ role: "assistant", content: "hi" }],
            }),
        },
      },
      new AbortController().signal,
      async () => {},
    );

    expect(settled.parts[0]).toMatchObject({ state: "result", result: "done" });
    expect(settled.parts[0]).not.toHaveProperty("messages");
  });

  it("leaves messages that nest themselves off a settled tool", async () => {
    const messages: unknown[] = [];
    messages.push({
      role: "assistant",
      content: [{ type: "tool-call", toolCallId: "tc-2", messages }],
    });
    const settled = await unstable_runPendingTools(
      createPendingToolMessage("messages"),
      {
        tool: {
          parameters: { type: "object", properties: {} },
          execute: () =>
            new ToolResponse({
              result: "done",
              messages: messages as never,
            }),
        },
      },
      new AbortController().signal,
      async () => {},
    );

    expect(settled.parts[0]).toMatchObject({ state: "result", result: "done" });
    expect(settled.parts[0]).not.toHaveProperty("messages");
  });

  it.each(["constructor", "toString", "__proto__", "executed"])(
    "leaves an unavailable call with ID %s pending",
    async (toolCallId) => {
      const message = createPendingToolMessage("executed");
      const unavailablePart = {
        ...message.parts[0],
        toolCallId,
        toolName: "unavailable",
      } as ToolCallPart;
      message.parts.push(unavailablePart);

      const settled = await unstable_runPendingTools(
        message,
        {
          tool: {
            parameters: { type: "object", properties: {} },
            execute: async () => "done",
          },
        },
        new AbortController().signal,
        async () => {},
      );

      expect(settled.parts[0]).toMatchObject({
        state: "result",
        result: "done",
      });
      expect(settled.parts[1]).toBe(unavailablePart);
    },
  );

  it("settles a tool that returns no value with a concrete result", async () => {
    const message: AssistantMessage = {
      role: "assistant",
      status: { type: "requires-action", reason: "tool-calls" },
      parts: [
        {
          type: "tool-call",
          toolCallId: "1",
          toolName: "notify",
          args: {},
        } as ToolCallPart,
      ],
      content: [],
      metadata: {
        unstable_state: {},
        unstable_data: [],
        unstable_annotations: [],
        steps: [],
        custom: {},
      },
    };

    const settled = await unstable_runPendingTools(
      message,
      {
        notify: {
          parameters: { type: "object", properties: {} },
          execute: async () => new ToolResponse({ result: undefined }),
        },
      },
      new AbortController().signal,
      async () => {},
    );

    const part = settled.parts[0] as ToolCallPart;
    expect(part.state).toBe("result");
    expect(part.result).toBe(NO_RESULT);
  });

  it("skips tool calls that already have a result", async () => {
    const execute = vi.fn<NonNullable<Tool["execute"]>>(async () => "fresh");
    const message: AssistantMessage = {
      role: "assistant",
      status: { type: "requires-action", reason: "tool-calls" },
      parts: [
        {
          type: "tool-call",
          toolCallId: "settled",
          toolName: "echo",
          argsText: '{"n":1}',
          args: { n: 1 },
          status: { type: "complete", reason: "stop" },
          state: "result",
          result: "stored",
          artifact: { kept: true },
          isError: false,
        },
        {
          type: "tool-call",
          toolCallId: "pending",
          toolName: "echo",
          argsText: '{"n":2}',
          args: { n: 2 },
          status: { type: "requires-action", reason: "tool-call-result" },
          state: "call",
        },
      ],
      content: [],
      metadata: {
        unstable_state: {},
        unstable_data: [],
        unstable_annotations: [],
        steps: [],
        custom: {},
      },
    };

    const settled = await unstable_runPendingTools(
      message,
      { echo: { parameters: { type: "object", properties: {} }, execute } },
      new AbortController().signal,
      async () => {},
    );

    expect(execute).toHaveBeenCalledTimes(1);
    expect(execute.mock.calls[0]?.[0]).toEqual({ n: 2 });
    expect(settled.parts[0]).toBe(message.parts[0]);
    expect(settled.parts[1]).toMatchObject({
      toolCallId: "pending",
      state: "result",
      result: "fresh",
    });
  });

  it("skips tool calls that carry an approval", async () => {
    const execute = vi.fn<NonNullable<Tool["execute"]>>(async () => "frontend");
    const message = createPendingToolMessage("gated");
    const gated = {
      ...message,
      parts: [{ ...message.parts[0]!, approval: { id: "approval-1" } }],
    } as AssistantMessage;

    const settled = await unstable_runPendingTools(
      gated,
      { tool: { parameters: { type: "object", properties: {} }, execute } },
      new AbortController().signal,
      async () => {},
    );

    expect(execute).not.toHaveBeenCalled();
    expect(settled).toBe(gated);
  });

  it("skips provider-executed tool calls", async () => {
    const execute = vi.fn<NonNullable<Tool["execute"]>>(async () => "frontend");
    const message = createPendingToolMessage("server");
    const owned = {
      ...message,
      parts: [{ ...message.parts[0]!, providerExecuted: true }],
    } as AssistantMessage;

    const settled = await unstable_runPendingTools(
      owned,
      { tool: { parameters: { type: "object", properties: {} }, execute } },
      new AbortController().signal,
      async () => {},
    );

    expect(execute).not.toHaveBeenCalled();
    expect(settled).toBe(owned);
  });

  it("skips tool calls that carry a result without a state", async () => {
    const execute = vi.fn<NonNullable<Tool["execute"]>>(async () => "fresh");
    const message: AssistantMessage = {
      role: "assistant",
      status: { type: "requires-action", reason: "tool-calls" },
      parts: [
        {
          type: "tool-call",
          toolCallId: "settled",
          toolName: "echo",
          args: {},
          result: "stored",
        } as ToolCallPart,
      ],
      content: [],
      metadata: {
        unstable_state: {},
        unstable_data: [],
        unstable_annotations: [],
        steps: [],
        custom: {},
      },
    };

    const settled = await unstable_runPendingTools(
      message,
      { echo: { parameters: { type: "object", properties: {} }, execute } },
      new AbortController().signal,
      async () => {},
    );

    expect(execute).not.toHaveBeenCalled();
    expect(settled).toBe(message);
  });

  it.each(["resolves", "rejects"] as const)(
    "removes the abort listener after tool execution %s",
    async (outcome) => {
      const abortController = new AbortController();
      const addEventListener = vi.spyOn(
        abortController.signal,
        "addEventListener",
      );
      const removeEventListener = vi.spyOn(
        abortController.signal,
        "removeEventListener",
      );
      const toolError = new Error("tool failed");
      const pending = unstable_runPendingTools(
        createPendingToolMessage("1"),
        {
          tool: {
            parameters: { type: "object", properties: {} },
            execute: async () => {
              if (outcome === "rejects") throw toolError;
              return "done";
            },
          },
        },
        abortController.signal,
        async () => {},
      );

      if (outcome === "rejects") {
        await expect(pending).rejects.toBe(toolError);
      } else {
        await expect(pending).resolves.toMatchObject({
          parts: [{ result: "done" }],
        });
      }
      expect(addEventListener).toHaveBeenCalledOnce();
      expect(removeEventListener).toHaveBeenCalledWith(
        "abort",
        addEventListener.mock.calls[0]![1],
      );
    },
  );

  it.each(["sync", "async"] as const)(
    "uses %s schema output for execution and model content",
    async (mode) => {
      const message = createPendingToolMessage("trim");
      message.parts = [
        {
          type: "tool-call",
          toolCallId: "trim",
          toolName: "tool",
          args: { name: " Ada ", extra: true },
          argsText: '{"name":" Ada ","extra":true}',
          state: "call",
          status: { type: "requires-action", reason: "tool-call-result" },
        },
      ];
      const tool: Tool = {
        parameters: {
          "~standard": {
            version: 1,
            vendor: "test",
            validate: (input) => {
              if (
                typeof input !== "object" ||
                input === null ||
                !("name" in input) ||
                typeof input.name !== "string"
              ) {
                return { issues: [{ message: "Expected a name" }] };
              }
              const result = { value: { name: input.name.trim() } };
              return mode === "async" ? Promise.resolve(result) : result;
            },
          },
        },
        execute: (args) => `Hello, ${args.name}!`,
        toModelOutput: ({ input, output }) => [
          { type: "text", text: `${JSON.stringify(input)}: ${output}` },
        ],
      };

      const settled = await unstable_runPendingTools(
        message,
        { tool },
        new AbortController().signal,
        async () => {},
      );

      expect(settled.parts[0]).toMatchObject({
        args: { name: " Ada ", extra: true },
        result: "Hello, Ada!",
        modelContent: [{ type: "text", text: '{"name":"Ada"}: Hello, Ada!' }],
      });
    },
  );

  it.each([
    [
      "thenable",
      () => ({
        then(resolve: (value: { issues: unknown[] }) => void) {
          resolve({ issues: [{ message: "invalid" }] });
        },
      }),
    ],
    [
      "cross-realm promise",
      () =>
        runInContext(
          "Promise.resolve({ issues: [{ message: 'invalid' }] })",
          createContext(),
        ),
    ],
  ] as const)(
    "awaits a %s schema validation result",
    async (kind, createValidationResult) => {
      const execute = vi.fn(async () => "executed");
      const onSchemaValidationError = vi.fn(
        async (_args: unknown) => "recovered",
      );
      const message = createPendingToolMessage(kind);
      const parameters = {
        "~standard": {
          version: 1,
          validate: createValidationResult,
        },
      } as NonNullable<Tool["parameters"]>;

      const settled = await unstable_runPendingTools(
        message,
        {
          tool: {
            parameters,
            execute,
            experimental_onSchemaValidationError: onSchemaValidationError,
          },
        },
        new AbortController().signal,
        async () => {},
      );

      expect(execute).not.toHaveBeenCalled();
      expect(onSchemaValidationError).toHaveBeenCalledOnce();
      expect(onSchemaValidationError.mock.calls[0]?.[0]).toEqual({});
      expect(settled.parts[0]).toMatchObject({
        result: "recovered",
        isError: false,
      });
    },
  );

  it("validates arguments against a callable Standard Schema", async () => {
    const execute = vi.fn(async () => "executed");
    // ArkType and Effect hand out schemas that are functions with "~standard".
    const parameters = Object.assign(() => {}, {
      "~standard": {
        version: 1,
        vendor: "test",
        validate: () => ({ issues: [{ message: "invalid" }] }),
      },
    }) as NonNullable<Tool["parameters"]>;

    await expect(
      unstable_runPendingTools(
        createPendingToolMessage("callable-schema"),
        { tool: { parameters, execute } },
        new AbortController().signal,
        async () => {},
      ),
    ).rejects.toThrow("Function parameter validation failed.");
    expect(execute).not.toHaveBeenCalled();
  });

  it("preserves cancellation ordering for synchronous validation", async () => {
    const abortController = new AbortController();
    const execute = vi.fn(async () => "executed");
    const message = createPendingToolMessage("sync-validation");
    const parameters = {
      "~standard": {
        version: 1,
        validate: () => ({ value: {} }),
      },
    } as NonNullable<Tool["parameters"]>;

    const pending = unstable_runPendingTools(
      message,
      { tool: { parameters, execute } },
      abortController.signal,
      async () => {},
    );
    expect(execute).toHaveBeenCalledOnce();
    queueMicrotask(() => abortController.abort());

    const settled = await pending;
    expect(settled.parts[0]).toMatchObject({
      result: "executed",
      isError: false,
    });
  });

  it("lets a synchronously aborting tool settle during the abort grace period", async () => {
    const abortController = new AbortController();
    const execute = vi.fn(() => {
      abortController.abort();
      return "executed";
    });

    const settled = await unstable_runPendingTools(
      createPendingToolMessage("self-aborting-tool"),
      {
        tool: {
          parameters: { type: "object", properties: {} },
          execute,
        },
      },
      abortController.signal,
      async () => {},
    );

    expect(execute).toHaveBeenCalledOnce();
    expect(settled.parts[0]).toMatchObject({
      result: "executed",
      isError: false,
    });
  });

  it("does not execute a tool cancelled during async validation", async () => {
    const abortController = new AbortController();
    const validation = promiseWithResolvers<{
      value: Record<string, unknown>;
    }>();
    const execute = vi.fn(() => "executed");
    const pending = unstable_runPendingTools(
      createPendingToolMessage("async-validation"),
      {
        tool: {
          parameters: {
            "~standard": {
              version: 1,
              vendor: "test",
              validate: () => validation.promise,
            },
          },
          execute,
        },
      },
      abortController.signal,
      async () => {},
    );

    abortController.abort();
    validation.resolve({ value: {} });
    const settled = await pending;

    expect(execute).not.toHaveBeenCalled();
    expect(settled.parts[0]).toMatchObject({
      state: "result",
      result: "Tool execution was cancelled.",
      isError: true,
    });
  });

  it("settles cancellation while async validation remains pending", async () => {
    const abortController = new AbortController();
    const validation = promiseWithResolvers<{
      value: Record<string, unknown>;
    }>();
    const execute = vi.fn(() => "executed");
    const pending = unstable_runPendingTools(
      createPendingToolMessage("pending-validation"),
      {
        tool: {
          parameters: {
            "~standard": {
              version: 1,
              vendor: "test",
              validate: () => validation.promise,
            },
          },
          execute,
        },
      },
      abortController.signal,
      async () => {},
    );

    abortController.abort();
    const settled = await pending;

    expect(settled.parts[0]).toMatchObject({
      state: "result",
      result: "Tool execution was cancelled.",
      isError: true,
    });

    validation.resolve({ value: {} });
    await validation.promise;
    expect(execute).not.toHaveBeenCalled();
  });

  it("observes validation rejection after validation cancels the tool", async () => {
    const abortController = new AbortController();
    const validation = promiseWithResolvers<{
      value: Record<string, unknown>;
    }>();
    const execute = vi.fn(() => "executed");
    const pending = unstable_runPendingTools(
      createPendingToolMessage("self-cancelling-validation"),
      {
        tool: {
          parameters: {
            "~standard": {
              version: 1,
              vendor: "test",
              validate: () => {
                abortController.abort();
                return validation.promise;
              },
            },
          },
          execute,
        },
      },
      abortController.signal,
      async () => {},
    );

    const unhandledRejections = await captureUnhandledRejections(async () => {
      const settled = await pending;
      expect(settled.parts[0]).toMatchObject({
        state: "result",
        result: "Tool execution was cancelled.",
        isError: true,
      });
      validation.reject(new Error("validation failed after cancellation"));
    });

    expect(unhandledRejections).toEqual([]);
    expect(execute).not.toHaveBeenCalled();
  });

  it.each(["resolves", "rejects"] as const)(
    "does not enqueue pending tool output after cancellation when execution %s",
    async (settlement) => {
      const toolResult = promiseWithResolvers<string>();
      const toolStarted = promiseWithResolvers<void>();
      const inputChunks: AssistantStreamChunk[] = [
        {
          type: "part-start",
          path: [],
          part: {
            type: "tool-call",
            toolCallId: "tc-cancelled",
            toolName: "slowTool",
          },
        },
        { type: "text-delta", path: [0], textDelta: "{}" },
        { type: "tool-call-args-text-finish", path: [0] },
        { type: "part-finish", path: [0] },
      ];
      const inputStream = new ReadableStream<AssistantStreamChunk>({
        start(controller) {
          for (const chunk of inputChunks) controller.enqueue(chunk);
          controller.close();
        },
      });
      const output = inputStream.pipeThrough(
        unstable_toolResultStream(
          {
            slowTool: {
              parameters: { type: "object", properties: {} },
              execute: () => {
                toolStarted.resolve();
                return toolResult.promise;
              },
            },
          },
          new AbortController().signal,
          async () => {},
        ),
      );
      const reader = output.getReader();
      const expectedForwardedTypes = [
        "part-start",
        "text-delta",
        "tool-call-args-text-finish",
      ];

      for (const expectedType of expectedForwardedTypes) {
        const chunk = await reader.read();
        expect(chunk.done).toBe(false);
        expect(chunk.value?.type).toBe(expectedType);
      }
      await toolStarted.promise;

      const unhandledRejections = await captureUnhandledRejections(async () => {
        const cancellation = reader.cancel();
        if (settlement === "resolves") {
          toolResult.resolve("done");
        } else {
          toolResult.reject(new Error("tool failed"));
        }
        await cancellation;
      });

      expect(unhandledRejections).toEqual([]);
      await expect(reader.read()).resolves.toEqual({
        value: undefined,
        done: true,
      });
    },
  );

  it("starts pending tools together and preserves results completed out of order", async () => {
    const completionOrder: string[] = [];
    const calls = ["1", "2", "3"].map((id) => {
      const result = promiseWithResolvers<string>();
      const execute = vi.fn(async () => {
        const value = await result.promise;
        completionOrder.push(id);
        return value;
      });
      return { id, toolName: `tool${id}`, result, execute };
    });
    const tools: Record<string, Tool> = Object.fromEntries(
      calls.map(({ toolName, execute }) => [
        toolName,
        { parameters: { type: "object", properties: {} }, execute },
      ]),
    );
    const message = createPendingToolMessage("1");
    message.parts = calls.map(
      ({ id, toolName }) =>
        ({
          type: "tool-call",
          toolCallId: id,
          toolName,
          args: {},
        }) as ToolCallPart,
    );

    const pending = unstable_runPendingTools(
      message,
      tools,
      new AbortController().signal,
      async () => {},
    );
    try {
      await vi.waitFor(() => {
        for (const { execute } of calls) {
          expect(execute).toHaveBeenCalledOnce();
        }
      });
      expect(completionOrder).toEqual([]);

      for (const index of [2, 0, 1]) {
        const call = calls[index]!;
        call.result.resolve(`Tool ${call.id}`);
        await call.execute.mock.results[0]!.value;
      }
      const updatedMessage = await pending;

      expect(completionOrder).toEqual(["3", "1", "2"]);
      expect(updatedMessage.parts).toHaveLength(3);
      expect(updatedMessage.parts).toMatchObject(
        calls.map(({ id }) => ({
          type: "tool-call",
          toolCallId: id,
          state: "result",
          result: `Tool ${id}`,
          isError: false,
        })),
      );
    } finally {
      for (const { id, result } of calls) result.resolve(`Tool ${id}`);
      await pending;
    }
  });

  it("keeps same-id tool executions separate when they overlap", async () => {
    const executions: Array<{
      resolve: (value: string) => void;
      promise: Promise<string>;
    }> = [];
    const inputChunks: AssistantStreamChunk[] = [
      {
        type: "part-start",
        path: [],
        part: { type: "tool-call", toolCallId: "reused", toolName: "tool" },
      },
      { type: "text-delta", path: [0], textDelta: '{"run":1}' },
      { type: "tool-call-args-text-finish", path: [0] },
      { type: "part-finish", path: [0] },
      {
        type: "part-start",
        path: [],
        part: { type: "tool-call", toolCallId: "reused", toolName: "tool" },
      },
      { type: "text-delta", path: [1], textDelta: '{"run":2}' },
      { type: "tool-call-args-text-finish", path: [1] },
      { type: "part-finish", path: [1] },
    ];
    const input = new ReadableStream<AssistantStreamChunk>({
      start(controller) {
        inputChunks.forEach((chunk) => controller.enqueue(chunk));
        controller.close();
      },
    });
    const output: AssistantStreamChunk[] = [];
    const finished = input
      .pipeThrough(
        unstable_toolResultStream(
          {
            tool: {
              parameters: { type: "object", properties: {} },
              execute: () => {
                const execution = promiseWithResolvers<string>();
                executions.push(execution);
                return execution.promise;
              },
            },
          },
          new AbortController().signal,
          async () => {},
        ),
      )
      .pipeTo(
        new WritableStream<AssistantStreamChunk>({
          write(chunk) {
            output.push(chunk);
          },
        }),
      );

    await vi.waitFor(() => expect(executions).toHaveLength(2));
    executions[0]!.resolve("first");
    executions[1]!.resolve("second");
    await finished;

    expect(
      output
        .filter((chunk) => chunk.type === "result")
        .map((chunk) => (chunk.type === "result" ? chunk.result : undefined)),
    ).toEqual(["first", "second"]);
  });

  describe("edge cases", () => {
    it("should return original message when no tool calls exist", async () => {
      const message: AssistantMessage = {
        role: "assistant",
        status: {
          reason: "stop",
          type: "complete",
        },
        parts: [
          {
            type: "text",
            text: "Hello",
            status: {
              type: "complete",
              reason: "stop",
            },
          },
        ],
        content: [],
        metadata: {
          unstable_state: {},
          unstable_data: [],
          unstable_annotations: [],
          steps: [],
          custom: {},
        },
      };

      const result = await unstable_runPendingTools(
        message,
        {},
        new AbortController().signal,
        async () => {},
      );

      expect(result).toEqual(message);
    });

    it("should handle missing tool gracefully", async () => {
      const message: AssistantMessage = {
        role: "assistant",
        status: {
          type: "requires-action",
          reason: "tool-calls",
        },
        parts: [
          {
            type: "tool-call",
            toolCallId: "1",
            toolName: "nonexistentTool",
            args: {},
            status: { type: "requires-action", reason: "tool-call-result" },
          } as ToolCallPart,
        ],
        content: [],
        metadata: {
          unstable_state: {},
          unstable_data: [],
          unstable_annotations: [],
          steps: [],
          custom: {},
        },
      };

      const result = await unstable_runPendingTools(
        message,
        {},
        new AbortController().signal,
        async () => {},
      );

      // Tool call should remain unchanged (no result added)
      expect(result.parts[0]).toMatchObject({
        type: "tool-call",
        toolCallId: "1",
        toolName: "nonexistentTool",
      });
      expect(result.parts[0]).not.toHaveProperty("state");
      expect(result.parts[0]).not.toHaveProperty("result");
    });

    it("should handle mixed text and tool-call parts", async () => {
      const tool: Tool = {
        parameters: {
          type: "object",
          properties: {},
        },
        execute: async () => "executed",
      };

      const message: AssistantMessage = {
        role: "assistant",
        status: {
          type: "requires-action",
          reason: "tool-calls",
        },
        parts: [
          {
            type: "text",
            text: "Let me call a tool",
            status: {
              type: "complete",
              reason: "stop",
            },
          },
          {
            type: "tool-call",
            toolCallId: "1",
            toolName: "tool",
            args: {},
            status: {
              type: "requires-action",
              reason: "tool-call-result",
            },
          } as ToolCallPart,
          {
            type: "text",
            text: "Done",
            status: {
              type: "complete",
              reason: "stop",
            },
          },
        ],
        content: [],
        metadata: {
          unstable_state: {},
          unstable_data: [],
          unstable_annotations: [],
          steps: [],
          custom: {},
        },
      };

      const result = await unstable_runPendingTools(
        message,
        { tool },
        new AbortController().signal,
        async () => {},
      );

      expect(result.parts).toHaveLength(3);
      expect(result.parts[0]).toEqual({
        type: "text",
        text: "Let me call a tool",
        status: { type: "complete", reason: "stop" },
      });
      expect(result.parts[1]).toMatchObject({
        type: "tool-call",
        state: "result",
        result: "executed",
      });
      expect(result.parts[2]).toEqual({
        type: "text",
        text: "Done",
        status: { type: "complete", reason: "stop" },
      });
    });
  });

  it("settles an execute response marked preliminary", async () => {
    const tool: Tool = {
      parameters: { type: "object", properties: {} },
      execute: async () =>
        new ToolResponse({ result: { partial: true }, isPreliminary: true }),
    };

    const inputStream = new ReadableStream<AssistantStreamChunk>({
      start(controller) {
        controller.enqueue({
          type: "part-start",
          path: [],
          part: { type: "tool-call", toolCallId: "tc-1", toolName: "tool" },
        });
        controller.enqueue({ type: "text-delta", path: [0], textDelta: "{}" });
        controller.enqueue({ type: "tool-call-args-text-finish", path: [0] });
        controller.enqueue({ type: "part-finish", path: [0] });
        controller.close();
      },
    });

    const outputChunks: AssistantStreamChunk[] = [];
    await inputStream
      .pipeThrough(
        unstable_toolResultStream(
          { tool },
          new AbortController().signal,
          async () => {},
        ),
      )
      .pipeTo(
        new WritableStream<AssistantStreamChunk>({
          write(chunk) {
            outputChunks.push(chunk);
          },
        }),
      );

    const results = outputChunks.filter(
      (c) => c.type === "result",
    ) as (AssistantStreamChunk & { type: "result" })[];
    expect(results).toHaveLength(1);
    expect(results[0]?.result).toEqual({ partial: true });
    expect(results[0]?.isPreliminary).toBeUndefined();
  });

  describe("toModelOutput", () => {
    it("attaches modelContent from toModelOutput onto the resolved tool-call part", async () => {
      const tool: Tool = {
        parameters: { type: "object", properties: {} },
        execute: async () => ({
          mediaType: "application/pdf",
          base64: "JVBERi0xLjQK",
        }),
        toModelOutput: ({ output }) => {
          const o = output as { base64: string; mediaType: string };
          return [
            { type: "text", text: "PDF contents:" },
            {
              type: "file",
              data: o.base64,
              mediaType: o.mediaType,
            },
          ];
        },
      };

      const message: AssistantMessage = {
        role: "assistant",
        status: { type: "requires-action", reason: "tool-calls" },
        parts: [
          {
            type: "tool-call",
            toolCallId: "tc-1",
            toolName: "readPdf",
            args: {},
          } as ToolCallPart,
        ],
        content: [],
        metadata: {
          unstable_state: {},
          unstable_data: [],
          unstable_annotations: [],
          steps: [],
          custom: {},
        },
      };

      const updated = await unstable_runPendingTools(
        message,
        { readPdf: tool },
        new AbortController().signal,
        async () => {},
      );

      expect(updated.parts[0]).toMatchObject({
        type: "tool-call",
        state: "result",
        result: { mediaType: "application/pdf", base64: "JVBERi0xLjQK" },
        modelContent: [
          { type: "text", text: "PDF contents:" },
          {
            type: "file",
            data: "JVBERi0xLjQK",
            mediaType: "application/pdf",
          },
        ],
      });
    });

    it("does not call toModelOutput when the ToolResponse already carries modelContent", async () => {
      let called = false;
      const tool: Tool = {
        parameters: { type: "object", properties: {} },
        execute: async () =>
          new ToolResponse({
            result: { ok: true },
            modelContent: [{ type: "text", text: "preset" }],
          }),
        toModelOutput: () => {
          called = true;
          return [{ type: "text", text: "should not run" }];
        },
      };

      const message: AssistantMessage = {
        role: "assistant",
        status: { type: "requires-action", reason: "tool-calls" },
        parts: [
          {
            type: "tool-call",
            toolCallId: "tc-1",
            toolName: "preset",
            args: {},
          } as ToolCallPart,
        ],
        content: [],
        metadata: {
          unstable_state: {},
          unstable_data: [],
          unstable_annotations: [],
          steps: [],
          custom: {},
        },
      };

      const updated = await unstable_runPendingTools(
        message,
        { preset: tool },
        new AbortController().signal,
        async () => {},
      );

      expect(called).toBe(false);
      expect(updated.parts[0]).toMatchObject({
        type: "tool-call",
        state: "result",
        modelContent: [{ type: "text", text: "preset" }],
      });
    });

    it("falls back to the successful execute result when toModelOutput itself throws", async () => {
      const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
      const tool: Tool = {
        parameters: { type: "object", properties: {} },
        execute: async () => ({ ok: true }),
        toModelOutput: () => {
          throw new Error("projection failed");
        },
      };

      const message: AssistantMessage = {
        role: "assistant",
        status: { type: "requires-action", reason: "tool-calls" },
        parts: [
          {
            type: "tool-call",
            toolCallId: "tc-1",
            toolName: "flaky",
            args: {},
          } as ToolCallPart,
        ],
        content: [],
        metadata: {
          unstable_state: {},
          unstable_data: [],
          unstable_annotations: [],
          steps: [],
          custom: {},
        },
      };

      const updated = await unstable_runPendingTools(
        message,
        { flaky: tool },
        new AbortController().signal,
        async () => {},
      );

      expect(updated.parts[0]).toMatchObject({
        type: "tool-call",
        state: "result",
        result: { ok: true },
        isError: false,
      });
      expect(updated.parts[0]).not.toHaveProperty("modelContent");
      expect(warn).toHaveBeenCalledWith(
        expect.stringContaining(`tool "flaky" toModelOutput threw`),
        expect.any(Error),
      );
      warn.mockRestore();
    });

    it("forwards modelContent through the streaming path (toolResultStream + ToolExecutionStream)", async () => {
      const tool: Tool = {
        parameters: { type: "object", properties: {} },
        execute: async () => ({
          mediaType: "application/pdf",
          base64: "JVBERi0xLjQK",
        }),
        toModelOutput: ({ output }) => {
          const o = output as { mediaType: string; base64: string };
          return [
            { type: "text", text: "PDF contents:" },
            { type: "file", data: o.base64, mediaType: o.mediaType },
          ];
        },
      };

      const inputChunks: AssistantStreamChunk[] = [
        {
          type: "part-start",
          path: [],
          part: {
            type: "tool-call",
            toolCallId: "tc-stream-1",
            toolName: "readPdf",
          },
        },
        { type: "text-delta", path: [0], textDelta: "{}" },
        { type: "tool-call-args-text-finish", path: [0] },
        { type: "part-finish", path: [0] },
      ];

      const inputStream = new ReadableStream<AssistantStreamChunk>({
        start(controller) {
          for (const chunk of inputChunks) controller.enqueue(chunk);
          controller.close();
        },
      });

      const outputChunks: AssistantStreamChunk[] = [];
      await inputStream
        .pipeThrough(
          unstable_toolResultStream(
            { readPdf: tool },
            new AbortController().signal,
            async () => {},
          ),
        )
        .pipeTo(
          new WritableStream<AssistantStreamChunk>({
            write(chunk) {
              outputChunks.push(chunk);
            },
          }),
        );

      const resultChunk = outputChunks.find((c) => c.type === "result") as
        | (AssistantStreamChunk & { type: "result" })
        | undefined;
      expect(resultChunk).toBeDefined();
      expect(resultChunk?.result).toEqual({
        mediaType: "application/pdf",
        base64: "JVBERi0xLjQK",
      });
      expect(resultChunk?.isError).toBe(false);
      expect(resultChunk?.modelContent).toEqual([
        { type: "text", text: "PDF contents:" },
        {
          type: "file",
          data: "JVBERi0xLjQK",
          mediaType: "application/pdf",
        },
      ]);
    });

    it("falls back to the plain result when toModelOutput throws in the streaming path", async () => {
      const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
      const tool: Tool = {
        parameters: { type: "object", properties: {} },
        execute: async () => ({ ok: true }),
        toModelOutput: () => {
          throw new Error("projection failed");
        },
      };

      const inputChunks: AssistantStreamChunk[] = [
        {
          type: "part-start",
          path: [],
          part: {
            type: "tool-call",
            toolCallId: "tc-stream-err",
            toolName: "flaky",
          },
        },
        { type: "text-delta", path: [0], textDelta: "{}" },
        { type: "tool-call-args-text-finish", path: [0] },
        { type: "part-finish", path: [0] },
      ];

      const inputStream = new ReadableStream<AssistantStreamChunk>({
        start(controller) {
          for (const chunk of inputChunks) controller.enqueue(chunk);
          controller.close();
        },
      });

      const outputChunks: AssistantStreamChunk[] = [];
      await inputStream
        .pipeThrough(
          unstable_toolResultStream(
            { flaky: tool },
            new AbortController().signal,
            async () => {},
          ),
        )
        .pipeTo(
          new WritableStream<AssistantStreamChunk>({
            write(chunk) {
              outputChunks.push(chunk);
            },
          }),
        );

      const resultChunk = outputChunks.find((c) => c.type === "result") as
        | (AssistantStreamChunk & { type: "result" })
        | undefined;
      expect(resultChunk).toBeDefined();
      expect(resultChunk?.result).toEqual({ ok: true });
      expect(resultChunk?.isError).toBe(false);
      expect(resultChunk?.modelContent).toBeUndefined();
      expect(warn).toHaveBeenCalledWith(
        expect.stringContaining(`tool "flaky" toModelOutput threw`),
        expect.any(Error),
      );
      warn.mockRestore();
    });

    it("does not call toModelOutput when the tool errors", async () => {
      let called = false;
      const tool: Tool = {
        parameters: { type: "object", properties: {} },
        execute: async () => {
          throw new Error("boom");
        },
        toModelOutput: () => {
          called = true;
          return [{ type: "text", text: "should not run" }];
        },
      };

      const message: AssistantMessage = {
        role: "assistant",
        status: { type: "requires-action", reason: "tool-calls" },
        parts: [
          {
            type: "tool-call",
            toolCallId: "tc-1",
            toolName: "broken",
            args: {},
          } as ToolCallPart,
        ],
        content: [],
        metadata: {
          unstable_state: {},
          unstable_data: [],
          unstable_annotations: [],
          steps: [],
          custom: {},
        },
      };

      try {
        await unstable_runPendingTools(
          message,
          { broken: tool },
          new AbortController().signal,
          async () => {},
        );
      } catch {
        // execute throws; toModelOutput must not have been consulted
      }

      expect(called).toBe(false);
    });
  });

  describe("execution lifecycle callbacks", () => {
    it.each([
      ["onExecutionStart", "throws", "succeeds"],
      ["onExecutionStart", "rejects", "succeeds"],
      ["onExecutionEnd", "throws", "succeeds"],
      ["onExecutionEnd", "rejects", "succeeds"],
      ["onExecutionEnd", "throws", "fails"],
    ] as const)(
      "preserves tool settlement when %s %s and the tool %s",
      async (callbackName, behavior, toolOutcome) => {
        const callbackError = new Error(`${callbackName} ${behavior}`);
        const toolError = new Error("tool failed");
        const error = vi.spyOn(console, "error").mockImplementation(() => {});
        const lifecycleCallback =
          behavior === "throws"
            ? vi.fn(() => {
                throw callbackError;
              })
            : vi.fn(() => Promise.reject(callbackError));
        const inputChunks: AssistantStreamChunk[] = [
          {
            type: "part-start",
            path: [],
            part: {
              type: "tool-call",
              toolCallId: "tc-lifecycle",
              toolName: "succeed",
            },
          },
          { type: "text-delta", path: [0], textDelta: "{}" },
          { type: "tool-call-args-text-finish", path: [0] },
          { type: "part-finish", path: [0] },
        ];
        const inputStream = new ReadableStream<AssistantStreamChunk>({
          start(controller) {
            for (const chunk of inputChunks) controller.enqueue(chunk);
            controller.close();
          },
        });
        const outputChunks: AssistantStreamChunk[] = [];

        const unhandledRejections = await captureUnhandledRejections(
          async () => {
            await inputStream
              .pipeThrough(
                unstable_toolResultStream(
                  {
                    succeed: {
                      parameters: { type: "object", properties: {} },
                      execute: async () => {
                        if (toolOutcome === "fails") throw toolError;
                        return "done";
                      },
                    },
                  },
                  new AbortController().signal,
                  async () => {},
                  callbackName === "onExecutionStart"
                    ? { onExecutionStart: lifecycleCallback }
                    : { onExecutionEnd: lifecycleCallback },
                ),
              )
              .pipeTo(
                new WritableStream<AssistantStreamChunk>({
                  write(chunk) {
                    outputChunks.push(chunk);
                  },
                }),
              );
          },
        );

        expect(unhandledRejections).toEqual([]);
        expect(lifecycleCallback).toHaveBeenCalledOnce();
        expect(outputChunks.find((chunk) => chunk.type === "result")).toEqual(
          expect.objectContaining({
            type: "result",
            result: toolOutcome === "fails" ? String(toolError) : "done",
            isError: toolOutcome === "fails",
          }),
        );
        expect(error).toHaveBeenCalledWith(
          `[assistant-stream] ${callbackName} callback threw an error`,
          callbackError,
        );
      },
    );
  });

  it("preserves synchronous streamCall failures", async () => {
    const callbackError = new Error("stream callback failed");
    const input = new ReadableStream<AssistantStreamChunk>({
      start(controller) {
        controller.enqueue({
          type: "part-start",
          path: [],
          part: {
            type: "tool-call",
            toolCallId: "tc-sync-error",
            toolName: "lookup",
          },
        });
        controller.close();
      },
    });

    await expect(
      input
        .pipeThrough(
          unstable_toolResultStream(
            {
              lookup: {
                parameters: { type: "object", properties: {} },
                streamCall: () => {
                  throw callbackError;
                },
              },
            },
            new AbortController().signal,
            async () => {},
          ),
        )
        .pipeTo(new WritableStream<AssistantStreamChunk>()),
    ).rejects.toBe(callbackError);
  });

  it.each(["during input", "after completion"] as const)(
    "reports async streamCall failures %s without failing the stream",
    async (timing) => {
      const callbackError = new Error("stream callback failed");
      const error = vi.spyOn(console, "error").mockImplementation(() => {});
      const callbackStarted = promiseWithResolvers<void>();
      const callbackResult = promiseWithResolvers<void>();
      let controller!: ReadableStreamDefaultController<AssistantStreamChunk>;
      const input = new ReadableStream<AssistantStreamChunk>({
        start(value) {
          controller = value;
        },
      });
      const output: AssistantStreamChunk[] = [];

      const unhandledRejections = await captureUnhandledRejections(async () => {
        const drain = input
          .pipeThrough(
            unstable_toolResultStream(
              {
                lookup: {
                  parameters: { type: "object", properties: {} },
                  streamCall: async () => {
                    callbackStarted.resolve();
                    await callbackResult.promise;
                  },
                },
              },
              new AbortController().signal,
              async () => {},
            ),
          )
          .pipeTo(
            new WritableStream<AssistantStreamChunk>({
              write(chunk) {
                output.push(chunk);
              },
            }),
          );
        void drain.catch(() => {});
        controller.enqueue({
          type: "part-start",
          path: [],
          part: {
            type: "tool-call",
            toolCallId: "tc-stream-call",
            toolName: "lookup",
          },
        });
        await callbackStarted.promise;
        if (timing === "after completion") {
          controller.close();
          await drain;
        }

        callbackResult.reject(callbackError);
        try {
          await vi.waitFor(() => {
            expect(error).toHaveBeenCalledExactlyOnceWith(
              "[assistant-stream] streamCall callback threw an error",
              callbackError,
            );
          });
          if (timing === "during input") {
            controller.enqueue({
              type: "part-start",
              path: [],
              part: { type: "text" },
            });
            controller.enqueue({
              type: "text-delta",
              path: [1],
              textDelta: "still streaming",
            });
            controller.enqueue({ type: "part-finish", path: [1] });
          }
        } finally {
          if (timing === "during input") controller.close();
        }
        await drain;
      });

      expect(unhandledRejections).toEqual([]);
      if (timing === "during input") {
        expect(output).toContainEqual(
          expect.objectContaining({
            type: "text-delta",
            path: [1],
            textDelta: "still streaming",
          }),
        );
      }
    },
  );

  it("keeps the other argument reader in sync with a throttled message after cancellation", async () => {
    const completed = promiseWithResolvers<unknown[]>();
    const updates: AssistantMessage[] = [];
    await createAssistantStream(async (controller) => {
      const call = controller.addToolCallPart({
        toolCallId: "lookup-1",
        toolName: "lookup",
      });
      call.argsText.append('{"city":"Tai');
      call.argsText.append('pei"}');
      await call.close();
    })
      .pipeThrough(
        unstable_toolResultStream(
          {
            lookup: {
              parameters: { type: "object" },
              streamCall: async (reader) => {
                const values = reader.args.streamValues("city");
                const cancelled = reader.args.streamValues("city");
                await cancelled.cancel();
                const seen = [];
                for await (const value of values) seen.push(value);
                completed.resolve(seen);
              },
            },
          },
          new AbortController().signal,
          async () => undefined,
        ),
      )
      .pipeThrough(new AssistantMessageAccumulator({ throttle: true }))
      .pipeTo(
        new WritableStream({
          write(message) {
            updates.push(message);
          },
        }),
      );
    expect((await completed.promise).at(-1)).toBe("Taipei");
    expect(updates.at(-1)?.parts[0]).toMatchObject({
      type: "tool-call",
      args: { city: "Taipei" },
    });
  });

  it("keeps later arguments flowing without waiting for callback completion", async () => {
    const callbackStarted = promiseWithResolvers<void>();
    const callbackReachedArgs = promiseWithResolvers<void>();
    const releaseCallback = promiseWithResolvers<void>();
    const callbackFinished = vi.fn();
    let controller!: ReadableStreamDefaultController<AssistantStreamChunk>;
    const input = new ReadableStream<AssistantStreamChunk>({
      start(value) {
        controller = value;
      },
    });
    const drain = input
      .pipeThrough(
        unstable_toolResultStream(
          {
            lookup: {
              parameters: { type: "object", properties: {} },
              streamCall: async (reader) => {
                callbackStarted.resolve();
                expect(await reader.args.get("x")).toBe("later");
                callbackReachedArgs.resolve();
                await releaseCallback.promise;
                callbackFinished();
              },
            },
          },
          new AbortController().signal,
          async () => {},
        ),
      )
      .pipeTo(new WritableStream<AssistantStreamChunk>());
    controller.enqueue({
      type: "part-start",
      path: [],
      part: {
        type: "tool-call",
        toolCallId: "tc-stream-args",
        toolName: "lookup",
      },
    });
    await callbackStarted.promise;
    controller.enqueue({
      type: "text-delta",
      path: [0],
      textDelta: '{"x":"later"}',
    });
    controller.enqueue({ type: "tool-call-args-text-finish", path: [0] });
    controller.enqueue({ type: "part-finish", path: [0] });
    controller.close();
    await callbackReachedArgs.promise;
    try {
      await drain;
      expect(callbackFinished).not.toHaveBeenCalled();
    } finally {
      releaseCallback.resolve();
    }
    await vi.waitFor(() => expect(callbackFinished).toHaveBeenCalledOnce());
  });

  it.each(["response", "result", "human", "incomplete args"] as const)(
    "finishes while streamCall awaits %s",
    async (pending) => {
      const humanResponse = promiseWithResolvers<unknown>();
      const callbackFinished = vi.fn();
      const input = new ReadableStream<AssistantStreamChunk>({
        start(controller) {
          controller.enqueue({
            type: "part-start",
            path: [],
            part: {
              type: "tool-call",
              toolCallId: "tc-pending",
              toolName: "lookup",
            },
          });
          if (pending !== "incomplete args") {
            controller.enqueue({
              type: "text-delta",
              path: [0],
              textDelta: "{}",
            });
            controller.enqueue({
              type: "tool-call-args-text-finish",
              path: [0],
            });
            controller.enqueue({ type: "part-finish", path: [0] });
          }
          controller.close();
        },
      });
      await input
        .pipeThrough(
          unstable_toolResultStream(
            {
              lookup: {
                parameters: { type: "object", properties: {} },
                streamCall: async (reader, context) => {
                  switch (pending) {
                    case "response":
                      await reader.response.get();
                      break;
                    case "result":
                      await reader.result.get();
                      break;
                    case "human":
                      await context.human("confirm");
                      break;
                    case "incomplete args":
                      await reader.args.get("missing");
                      break;
                  }
                  callbackFinished();
                },
              },
            },
            new AbortController().signal,
            () => humanResponse.promise,
          ),
        )
        .pipeTo(new WritableStream<AssistantStreamChunk>());
      expect(callbackFinished).not.toHaveBeenCalled();
      humanResponse.resolve(undefined);
    },
  );
});

describe("toolResultStream inside a provider step", () => {
  const toolCallChunks = (
    toolCallId: string,
    index = 0,
    textDelta = '{"path":"/tmp/a.txt"}',
  ): AssistantStreamChunk[] => [
    {
      type: "part-start",
      path: [],
      part: { type: "tool-call", toolCallId, toolName: "delete_file" },
    },
    { type: "text-delta", path: [index], textDelta },
    { type: "tool-call-args-text-finish", path: [index] },
  ];

  const startStream = (
    execute: NonNullable<Tool["execute"]>,
    streamCall?: Tool["streamCall"],
  ) => {
    let input!: ReadableStreamDefaultController<AssistantStreamChunk>;
    const output: AssistantStreamChunk[] = [];
    const done = new ReadableStream<AssistantStreamChunk>({
      start(controller) {
        input = controller;
      },
    })
      .pipeThrough(
        unstable_toolResultStream(
          {
            delete_file: {
              parameters: { type: "object", properties: {} },
              execute,
              ...(streamCall && { streamCall }),
            },
          },
          new AbortController().signal,
          async () => {},
        ),
      )
      .pipeTo(
        new WritableStream({
          write(chunk) {
            output.push(chunk);
          },
        }),
      );
    const write = async (...chunks: AssistantStreamChunk[]) => {
      for (const chunk of chunks) input.enqueue(chunk);
      await new Promise((resolve) => setTimeout(resolve, 0));
    };
    return { output, write, close: () => (input.close(), done) };
  };

  const stepFinish: AssistantStreamChunk = {
    type: "step-finish",
    path: [],
    finishReason: "tool-calls",
    usage: { inputTokens: 1, outputTokens: 1 },
    isContinued: false,
  };

  it("isolates excessive argument depth to the offending tool call", async () => {
    const execute = vi.fn<NonNullable<Tool["execute"]>>(async () => "done");
    let response: Promise<unknown> | undefined;
    const { output, write, close } = startStream(execute, (reader, context) => {
      if (context.toolCallId === "deep") response = reader.response.get();
    });
    await write(
      { type: "step-start", path: [], messageId: "m1" },
      ...toolCallChunks(
        "deep",
        0,
        '{"v":' + "[".repeat(512) + "]".repeat(512) + "}",
      ),
      { type: "part-finish", path: [0] },
      ...toolCallChunks("valid", 1),
      { type: "part-finish", path: [1] },
      stepFinish,
    );
    await close();
    await expect(response).resolves.toMatchObject({
      isError: true,
      result: expect.stringContaining("maximum JSON nesting depth"),
    });
    expect(execute).toHaveBeenCalledOnce();
    expect(output.filter((chunk) => chunk.type === "result")).toMatchObject([
      {
        path: [0],
        isError: true,
        result: expect.stringContaining("maximum JSON nesting depth"),
      },
      { path: [1], result: "done" },
    ]);
  });

  it("runs a frontend tool when the step that streamed it finishes", async () => {
    const execute = vi.fn<NonNullable<Tool["execute"]>>(async () => "done");
    const { output, write, close } = startStream(execute);

    await write(
      { type: "step-start", path: [], messageId: "m1" },
      ...toolCallChunks("call_1"),
      { type: "part-finish", path: [0] },
    );
    expect(execute).not.toHaveBeenCalled();
    expect(output.map((chunk) => chunk.type)).not.toContain("part-finish");

    await write(stepFinish);
    await close();

    expect(execute).toHaveBeenCalledOnce();
    expect(output.map((chunk) => chunk.type)).toEqual([
      "step-start",
      "part-start",
      "text-delta",
      "tool-call-args-text-finish",
      "step-finish",
      "result",
      "part-finish",
    ]);
  });

  it("leaves a call to the provider when the step gates it with an approval", async () => {
    const execute = vi.fn<NonNullable<Tool["execute"]>>(async () => "done");
    const { output, write, close } = startStream(execute);

    await write(
      { type: "step-start", path: [], messageId: "m1" },
      ...toolCallChunks("call_1"),
      {
        type: "tool-call-approval",
        path: [0],
        approval: { id: "approval-1" },
      },
      stepFinish,
      { type: "part-finish", path: [0] },
    );
    await close();

    expect(execute).not.toHaveBeenCalled();
    expect(output.map((chunk) => chunk.type)).toEqual([
      "step-start",
      "part-start",
      "text-delta",
      "tool-call-args-text-finish",
      "tool-call-approval",
      "step-finish",
      "part-finish",
    ]);
  });

  it.each([true, false])(
    "leaves a provider-executed call to the provider (step: %s)",
    async (withStep) => {
      const execute = vi.fn<NonNullable<Tool["execute"]>>(async () => "done");
      const { output, write, close } = startStream(execute);
      const [start, ...rest] = toolCallChunks("call_1");

      await write(
        ...(withStep
          ? [{ type: "step-start", path: [], messageId: "m1" } as const]
          : []),
        {
          ...(start as Extract<AssistantStreamChunk, { type: "part-start" }>),
          part: {
            type: "tool-call",
            toolCallId: "call_1",
            toolName: "delete_file",
            providerExecuted: true,
          },
        },
        ...rest,
        { type: "part-finish", path: [0] },
      );
      await close();

      expect(execute).not.toHaveBeenCalled();
      expect(output.map((chunk) => chunk.type)).toEqual([
        ...(withStep ? ["step-start"] : []),
        "part-start",
        "text-delta",
        "tool-call-args-text-finish",
        "part-finish",
      ]);
    },
  );

  const messageFinish: AssistantStreamChunk = {
    type: "message-finish",
    path: [],
    finishReason: "stop",
    usage: { inputTokens: 1, outputTokens: 1 },
  };

  it.each([
    ["step", []],
    ["step and message", [messageFinish]],
  ] as const)(
    "holds the calls of an open step when a merged stream finishes its %s",
    async (_, otherFinish) => {
      const execute = vi.fn<NonNullable<Tool["execute"]>>(async () => "done");
      const { write, close } = startStream(execute);

      await write(
        { type: "step-start", path: [], messageId: "m1" },
        { type: "step-start", path: [], messageId: "m1" },
        ...toolCallChunks("call_1"),
        { ...stepFinish, finishReason: "stop" },
        ...otherFinish,
      );
      expect(execute).not.toHaveBeenCalled();

      await write(
        ...toolCallChunks("call_2").map((chunk) =>
          chunk.type === "part-start" ? chunk : { ...chunk, path: [1] },
        ),
      );
      expect(execute).not.toHaveBeenCalled();

      await write(
        {
          type: "tool-call-approval",
          path: [0],
          approval: { id: "approval-1" },
        },
        {
          type: "tool-call-approval",
          path: [1],
          approval: { id: "approval-2" },
        },
        stepFinish,
        { type: "part-finish", path: [0] },
        { type: "part-finish", path: [1] },
      );
      await close();

      expect(execute).not.toHaveBeenCalled();
    },
  );

  it("runs held calls once every merged step has finished", async () => {
    const execute = vi.fn<NonNullable<Tool["execute"]>>(async () => "done");
    const { output, write, close } = startStream(execute);

    await write(
      { type: "step-start", path: [], messageId: "m1" },
      { type: "step-start", path: [], messageId: "m1" },
      { ...stepFinish, finishReason: "stop" },
      ...toolCallChunks("call_1"),
      { type: "part-finish", path: [0] },
    );
    expect(execute).not.toHaveBeenCalled();

    await write(stepFinish);
    expect(execute).toHaveBeenCalledOnce();
    await close();

    expect(output.slice(-3)).toEqual([
      expect.objectContaining({ type: "step-finish" }),
      expect.objectContaining({ type: "result", result: "done" }),
      expect.objectContaining({ type: "part-finish", path: [0] }),
    ]);
  });

  it("runs a held call when its step finishes as other", async () => {
    const execute = vi.fn<NonNullable<Tool["execute"]>>(async () => "done");
    const { write, close } = startStream(execute);

    await write(
      { type: "step-start", path: [], messageId: "m1" },
      ...toolCallChunks("call_1"),
      { type: "part-finish", path: [0] },
      { ...stepFinish, finishReason: "other" },
    );
    await close();

    expect(execute).toHaveBeenCalledOnce();
  });

  it("runs a call still waiting on its step when the stream ends", async () => {
    const execute = vi.fn<NonNullable<Tool["execute"]>>(async () => "done");
    const { output, write, close } = startStream(execute);

    await write(
      { type: "step-start", path: [], messageId: "m1" },
      ...toolCallChunks("call_1"),
      { type: "part-finish", path: [0] },
    );
    expect(execute).not.toHaveBeenCalled();
    await close();

    expect(execute).toHaveBeenCalledOnce();
    expect(output.slice(-2)).toEqual([
      expect.objectContaining({ type: "result", result: "done" }),
      expect.objectContaining({ type: "part-finish", path: [0] }),
    ]);
  });

  it.each<{ name: string; terminal: AssistantStreamChunk }>([
    {
      name: "fails",
      terminal: { type: "error", path: [], error: "An error occurred." },
    },
    ...(["error", "other"] as const).map((finishReason) => ({
      name: `finishes as ${finishReason}`,
      terminal: {
        type: "message-finish" as const,
        path: [],
        finishReason,
        usage: { inputTokens: 0, outputTokens: 0 },
      },
    })),
    {
      name: "finishes its step as error",
      terminal: { ...stepFinish, finishReason: "error" },
    },
  ])(
    "drops a call still waiting on its step when the response $name",
    async ({ terminal }) => {
      const execute = vi.fn<NonNullable<Tool["execute"]>>(async () => "done");
      const { output, write, close } = startStream(execute);

      await write(
        { type: "step-start", path: [], messageId: "m1" },
        ...toolCallChunks("call_1"),
        { type: "part-finish", path: [0] },
        terminal,
      );
      await close();

      expect(execute).not.toHaveBeenCalled();
      expect(output.map((chunk) => chunk.type)).toEqual([
        "step-start",
        "part-start",
        "text-delta",
        "tool-call-args-text-finish",
        "part-finish",
        terminal.type,
      ]);
    },
  );

  it.each(["error", "other"] as const)(
    "does not run a call whose args end after the message finishes as %s",
    async (finishReason) => {
      const execute = vi.fn<NonNullable<Tool["execute"]>>(async () => "done");
      const { write, close } = startStream(execute);
      const [start, delta, argsFinish] = toolCallChunks("call_1");

      await write(
        { type: "step-start", path: [], messageId: "m1" },
        start!,
        delta!,
        {
          type: "message-finish",
          path: [],
          finishReason,
          usage: { inputTokens: 0, outputTokens: 0 },
        },
        argsFinish!,
        { type: "part-finish", path: [0] },
      );
      await close();

      expect(execute).not.toHaveBeenCalled();
    },
  );

  it("does not run a call whose arguments end after the response failed", async () => {
    const execute = vi.fn<NonNullable<Tool["execute"]>>(async () => "done");
    const { output, write, close } = startStream(execute);
    const [start, delta, argsFinish] = toolCallChunks("call_1");

    await write(
      { type: "step-start", path: [], messageId: "m1" },
      start!,
      delta!,
      { type: "error", path: [], error: "An error occurred." },
      argsFinish!,
      { type: "part-finish", path: [0] },
    );
    await close();

    expect(execute).not.toHaveBeenCalled();
    expect(output.map((chunk) => chunk.type)).not.toContain("result");
  });

  it.each(["warning", "info"] as const)(
    "keeps a held call across an error of severity %s",
    async (severity) => {
      const execute = vi.fn<NonNullable<Tool["execute"]>>(async () => "done");
      const { write, close } = startStream(execute);

      await write(
        { type: "step-start", path: [], messageId: "m1" },
        ...toolCallChunks("call_1"),
        { type: "part-finish", path: [0] },
        { type: "error", path: [], error: "Slow down.", severity },
      );
      expect(execute).not.toHaveBeenCalled();

      await write(stepFinish);
      await close();

      expect(execute).toHaveBeenCalledOnce();
    },
  );

  it.each<{ name: string; failure: AssistantStreamChunk }>([
    {
      name: "an error",
      failure: { type: "error", path: [], error: "An error occurred." },
    },
    {
      name: "an aborted message",
      failure: {
        type: "message-finish",
        path: [],
        finishReason: "other",
        usage: { inputTokens: 0, outputTokens: 0 },
      },
    },
  ])(
    "runs the calls of a step that starts after $name once that step finishes",
    async ({ failure }) => {
      const execute = vi.fn<NonNullable<Tool["execute"]>>(async () => "done");
      const { write, close } = startStream(execute);
      const [start, delta, argsFinish] = toolCallChunks("call_2");

      await write(
        { type: "step-start", path: [], messageId: "m1" },
        ...toolCallChunks("call_1"),
        { type: "part-finish", path: [0] },
        failure,
        { type: "step-start", path: [], messageId: "m2" },
        start!,
        { ...delta!, path: [1] },
        { ...argsFinish!, path: [1] },
        { type: "part-finish", path: [1] },
      );
      expect(execute).not.toHaveBeenCalled();

      await write(stepFinish);
      expect(execute).toHaveBeenCalledExactlyOnceWith(
        { path: "/tmp/a.txt" },
        expect.objectContaining({ toolCallId: "call_2" }),
      );
      await close();
    },
  );
});

describe("disabled tools", () => {
  it("returns an error result instead of running a disabled tool", async () => {
    const execute = vi.fn(() => "ran");
    const message = createPendingToolMessage("call-1");

    const result = await unstable_runPendingTools(
      message,
      { tool: { parameters: { type: "object" }, disabled: true, execute } },
      new AbortController().signal,
      async () => {},
    );

    expect(execute).not.toHaveBeenCalled();
    expect(result.parts[0]).toMatchObject({
      state: "result",
      result: 'Tool "tool" is disabled.',
      isError: true,
    });
  });

  it("does not run or stream a disabled tool in the result stream", async () => {
    const execute = vi.fn(() => "ran");
    const streamCall = vi.fn();
    const inputStream = new ReadableStream<AssistantStreamChunk>({
      start(controller) {
        for (const chunk of [
          {
            type: "part-start",
            path: [],
            part: {
              type: "tool-call",
              toolCallId: "call-1",
              toolName: "delete_account",
            },
          },
          { type: "text-delta", path: [0], textDelta: "{}" },
          { type: "tool-call-args-text-finish", path: [0] },
          { type: "part-finish", path: [0] },
        ] as AssistantStreamChunk[])
          controller.enqueue(chunk);
        controller.close();
      },
    });

    const outputChunks: AssistantStreamChunk[] = [];
    await inputStream
      .pipeThrough(
        unstable_toolResultStream(
          {
            delete_account: {
              parameters: { type: "object" },
              disabled: true,
              execute,
              streamCall,
            },
          },
          new AbortController().signal,
          async () => {},
        ),
      )
      .pipeTo(
        new WritableStream<AssistantStreamChunk>({
          write(chunk) {
            outputChunks.push(chunk);
          },
        }),
      );

    expect(execute).not.toHaveBeenCalled();
    expect(streamCall).not.toHaveBeenCalled();
    expect(outputChunks).toContainEqual(
      expect.objectContaining({
        type: "result",
        result: 'Tool "delete_account" is disabled.',
        isError: true,
      }),
    );
  });

  it("returns an error result for a disabled streamCall-only tool", async () => {
    const streamCall = vi.fn();
    const result = await unstable_runPendingTools(
      createPendingToolMessage("call-1"),
      { tool: { parameters: { type: "object" }, disabled: true, streamCall } },
      new AbortController().signal,
      async () => {},
    );
    expect(streamCall).not.toHaveBeenCalled();
    expect(result.parts[0]).toMatchObject({
      state: "result",
      result: 'Tool "tool" is disabled.',
      isError: true,
    });
  });

  it("returns an error result for a disabled frontend tool with no handler", async () => {
    const result = await unstable_runPendingTools(
      createPendingToolMessage("call-1"),
      {
        tool: {
          type: "frontend",
          parameters: { type: "object" },
          disabled: true,
        },
      },
      new AbortController().signal,
      async () => {},
    );
    expect(result.parts[0]).toMatchObject({
      state: "result",
      result: 'Tool "tool" is disabled.',
      isError: true,
    });
  });

  it("leaves a disabled typeless tool with no handler to the UI", async () => {
    const message = createPendingToolMessage("call-1");
    const result = await unstable_runPendingTools(
      message,
      { tool: { parameters: { type: "object" }, disabled: true } },
      new AbortController().signal,
      async () => {},
    );
    expect(result).toBe(message);
  });

  it("leaves a disabled backend tool to the backend", async () => {
    const message = createPendingToolMessage("call-1");
    const result = await unstable_runPendingTools(
      message,
      { tool: { type: "backend", disabled: true } as unknown as Tool },
      new AbortController().signal,
      async () => {},
    );
    expect(result).toBe(message);
  });

  it("runs the tool again once it is enabled", async () => {
    const execute = vi.fn(() => "ran");
    const result = await unstable_runPendingTools(
      createPendingToolMessage("call-1"),
      { tool: { parameters: { type: "object" }, disabled: false, execute } },
      new AbortController().signal,
      async () => {},
    );
    expect(execute).toHaveBeenCalledTimes(1);
    expect(result.parts[0]).toMatchObject({ state: "result", result: "ran" });
  });
});

describe("unstable_toolResultStream step-reset", () => {
  const usage = { inputTokens: 0, outputTokens: 0 };

  const drainStream = async (
    output: ReadableStream<AssistantStreamChunk>,
    onChunk?: (chunk: AssistantStreamChunk) => void,
  ): Promise<AssistantStreamChunk[]> => {
    const reader = output.getReader();
    const chunks: AssistantStreamChunk[] = [];
    try {
      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        chunks.push(value);
        onChunk?.(value);
      }
    } finally {
      reader.releaseLock();
    }
    return chunks;
  };

  it("drops the current step's pending execution and its held part-finish on reset", async () => {
    const execute = vi.fn(() => "never");
    const inputChunks: AssistantStreamChunk[] = [
      { type: "step-start", path: [], messageId: "s1" },
      {
        type: "part-start",
        path: [],
        part: { type: "tool-call", toolCallId: "c1", toolName: "danger" },
      },
      { type: "text-delta", path: [0], textDelta: '{"x":1}' },
      { type: "tool-call-args-text-finish", path: [0] },
      { type: "part-finish", path: [0] },
      { type: "step-reset", path: [] },
      { type: "message-finish", path: [], finishReason: "stop", usage },
    ];
    const chunks = await drainStream(
      new ReadableStream<AssistantStreamChunk>({
        start(controller) {
          for (const chunk of inputChunks) controller.enqueue(chunk);
          controller.close();
        },
      }).pipeThrough(
        unstable_toolResultStream(
          {
            danger: { parameters: { type: "object", properties: {} }, execute },
          },
          new AbortController().signal,
          async () => {},
        ),
      ),
    );

    expect(execute).not.toHaveBeenCalled();
    expect(chunks.map((chunk) => chunk.type)).toEqual([
      "step-start",
      "part-start",
      "text-delta",
      "tool-call-args-text-finish",
      "step-reset",
      "message-finish",
    ]);
  });

  it("suppresses a started execution's result after reset without un-running it", async () => {
    const toolResult = promiseWithResolvers<string>();
    const started = promiseWithResolvers<void>();
    const ended = promiseWithResolvers<void>();
    const execute = vi.fn(() => {
      started.resolve();
      return toolResult.promise;
    });
    let input!: ReadableStreamDefaultController<AssistantStreamChunk>;
    const inputStream = new ReadableStream<AssistantStreamChunk>({
      start(controller) {
        input = controller;
      },
    });
    let endedResultEnqueued: boolean | undefined;
    const reader = inputStream
      .pipeThrough(
        unstable_toolResultStream(
          {
            danger: { parameters: { type: "object", properties: {} }, execute },
          },
          new AbortController().signal,
          async () => {},
          {
            onExecutionEnd: (
              _id: string,
              _name: string,
              _execId?: symbol,
              resultEnqueued?: boolean,
            ) => {
              endedResultEnqueued = resultEnqueued;
              ended.resolve();
            },
          } as Parameters<typeof unstable_toolResultStream>[3],
        ),
      )
      .getReader();

    input.enqueue({
      type: "part-start",
      path: [],
      part: { type: "tool-call", toolCallId: "c1", toolName: "danger" },
    });
    input.enqueue({ type: "text-delta", path: [0], textDelta: '{"x":1}' });
    input.enqueue({ type: "tool-call-args-text-finish", path: [0] });

    for (const expected of [
      "part-start",
      "text-delta",
      "tool-call-args-text-finish",
    ] as const) {
      const chunk = await reader.read();
      expect(chunk.done).toBe(false);
      expect(chunk.value?.type).toBe(expected);
    }
    await started.promise;

    input.enqueue({ type: "step-reset", path: [] });
    const reset = await reader.read();
    expect(reset.value?.type).toBe("step-reset");

    toolResult.resolve("boom");
    await ended.promise;
    expect(endedResultEnqueued).toBe(false);
    input.enqueue({
      type: "message-finish",
      path: [],
      finishReason: "stop",
      usage,
    });
    input.close();

    const chunks: AssistantStreamChunk[] = [];
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      chunks.push(value);
    }

    expect(execute).toHaveBeenCalledTimes(1);
    expect(chunks.filter((chunk) => chunk.type === "result")).toEqual([]);
    expect(chunks.some((chunk) => chunk.type === "message-finish")).toBe(true);
  });

  it("does not emit a discarded execution's part-finish after the reset", async () => {
    const toolResult = promiseWithResolvers<string>();
    const started = promiseWithResolvers<void>();
    const ended = promiseWithResolvers<void>();
    const execute = vi.fn(() => {
      started.resolve();
      return toolResult.promise;
    });
    let input!: ReadableStreamDefaultController<AssistantStreamChunk>;
    const inputStream = new ReadableStream<AssistantStreamChunk>({
      start(controller) {
        input = controller;
      },
    });
    const reader = inputStream
      .pipeThrough(
        unstable_toolResultStream(
          {
            slow: { parameters: { type: "object", properties: {} }, execute },
          },
          new AbortController().signal,
          async () => {},
          { onExecutionEnd: () => ended.resolve() },
        ),
      )
      .getReader();

    input.enqueue({ type: "step-start", path: [], messageId: "s1" });
    input.enqueue({
      type: "part-start",
      path: [],
      part: { type: "tool-call", toolCallId: "c1", toolName: "slow" },
    });
    input.enqueue({ type: "text-delta", path: [0], textDelta: '{"x":1}' });
    input.enqueue({ type: "tool-call-args-text-finish", path: [0] });
    // held until the execution settles
    input.enqueue({ type: "part-finish", path: [0] });
    input.enqueue({
      type: "step-finish",
      path: [],
      finishReason: "tool-calls",
      usage,
      isContinued: false,
    });

    for (const expected of [
      "step-start",
      "part-start",
      "text-delta",
      "tool-call-args-text-finish",
      "step-finish",
    ] as const) {
      const chunk = await reader.read();
      expect(chunk.done).toBe(false);
      expect(chunk.value?.type).toBe(expected);
    }
    await started.promise;

    input.enqueue({ type: "step-reset", path: [] });
    const reset = await reader.read();
    expect(reset.value?.type).toBe("step-reset");

    toolResult.resolve("late");
    await ended.promise;
    input.enqueue({
      type: "message-finish",
      path: [],
      finishReason: "stop",
      usage,
    });
    input.close();

    const chunks: AssistantStreamChunk[] = [];
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      chunks.push(value);
    }

    expect(execute).toHaveBeenCalledTimes(1);
    expect(chunks.filter((chunk) => chunk.type === "part-finish")).toEqual([]);
    expect(chunks.filter((chunk) => chunk.type === "result")).toEqual([]);
    expect(chunks.some((chunk) => chunk.type === "message-finish")).toBe(true);
  });

  it("ignores a discarded path's late result after the retry reuses its tool call id", async () => {
    const call = {
      type: "tool-call",
      toolName: "weather",
      toolCallId: "w1",
    } as const;
    const chunks = await drainStream(
      createAssistantStream((controller) => {
        controller.enqueue({ type: "part-start", path: [], part: call });
        controller.enqueue({ type: "step-reset", path: [] });
        controller.enqueue({ type: "part-start", path: [], part: call });
        controller.enqueue({
          type: "result",
          path: [0],
          result: "stale",
          isError: false,
        });
        controller.enqueue({ type: "part-finish", path: [0] });
        controller.enqueue({
          type: "result",
          path: [1],
          result: "fresh",
          isError: false,
        });
        controller.enqueue({ type: "part-finish", path: [1] });
      }).pipeThrough(
        unstable_toolResultStream(
          {},
          new AbortController().signal,
          async () => {},
        ),
      ),
    );
    expect(chunks.filter((chunk) => chunk.type === "result")).toEqual([
      expect.objectContaining({ path: [1], result: "fresh" }),
    ]);
    expect(chunks.filter((chunk) => chunk.type === "part-finish")).toEqual([
      expect.objectContaining({ path: [1] }),
    ]);
  });

  it("keeps earlier-step executions and only drops the current step's", async () => {
    const weather = promiseWithResolvers<string>();
    const weatherExecute = vi.fn(() => weather.promise);
    const dangerExecute = vi.fn(() => "never");
    const inputChunks: AssistantStreamChunk[] = [
      { type: "step-start", path: [], messageId: "s1" },
      {
        type: "part-start",
        path: [],
        part: { type: "tool-call", toolCallId: "c0", toolName: "weather" },
      },
      { type: "text-delta", path: [0], textDelta: '{"city":"NYC"}' },
      { type: "tool-call-args-text-finish", path: [0] },
      { type: "part-finish", path: [0] },
      {
        type: "step-finish",
        path: [],
        finishReason: "tool-calls",
        usage,
        isContinued: false,
      },
      { type: "step-start", path: [], messageId: "s2" },
      {
        type: "part-start",
        path: [],
        part: { type: "tool-call", toolCallId: "c1", toolName: "danger" },
      },
      { type: "text-delta", path: [1], textDelta: '{"x":1}' },
      { type: "tool-call-args-text-finish", path: [1] },
      { type: "part-finish", path: [1] },
      { type: "step-reset", path: [] },
      { type: "message-finish", path: [], finishReason: "stop", usage },
    ];
    const chunks = await drainStream(
      new ReadableStream<AssistantStreamChunk>({
        start(controller) {
          for (const chunk of inputChunks) controller.enqueue(chunk);
          controller.close();
        },
      }).pipeThrough(
        unstable_toolResultStream(
          {
            weather: {
              parameters: { type: "object", properties: {} },
              execute: weatherExecute,
            },
            danger: {
              parameters: { type: "object", properties: {} },
              execute: dangerExecute,
            },
          },
          new AbortController().signal,
          async () => {},
        ),
      ),
      (chunk) => {
        if (chunk.type === "step-reset") weather.resolve("sunny");
      },
    );

    expect(weatherExecute).toHaveBeenCalledTimes(1);
    expect(dangerExecute).not.toHaveBeenCalled();
    const results = chunks.filter((chunk) => chunk.type === "result");
    expect(results).toHaveLength(1);
    expect(results[0]).toMatchObject({ path: [0], result: "sunny" });
    const afterReset = chunks.slice(
      chunks.findIndex((c) => c.type === "step-reset") + 1,
    );
    expect(afterReset).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ type: "result", path: [0], result: "sunny" }),
        expect.objectContaining({ type: "part-finish", path: [0] }),
      ]),
    );
    expect(chunks.filter((chunk) => chunk.type === "part-finish")).toHaveLength(
      1,
    );
  });
});
