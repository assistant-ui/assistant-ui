import { describe, it, expect } from "vitest";
import {
  projectOpenCodeThreadMessages,
  projectOpenCodeThreadRepository,
} from "./openCodeMessageProjection";
import {
  createOpenCodeThreadState,
  reduceOpenCodeThreadState,
} from "./openCodeThreadState";
import type { OpenCodeThreadState } from "./types";

describe("projectOpenCodeThreadMessages", () => {
  it("merges consecutive assistant messages into one projected message", () => {
    const state: OpenCodeThreadState = {
      ...createOpenCodeThreadState("ses_1"),
      messageOrder: ["assistant-1", "assistant-2"],
      messagesById: {
        "assistant-1": {
          id: "assistant-1",
          info: {
            id: "assistant-1",
            role: "assistant",
            sessionID: "ses_1",
            parentID: "user-1",
            modelID: "model",
            providerID: "provider",
            mode: "primary",
            path: { cwd: "/", root: "/" },
            cost: 0,
            tokens: {
              input: 0,
              output: 0,
              reasoning: 0,
              cache: { read: 0, write: 0 },
            },
            time: { created: 1 },
          } as never,
          parts: [
            {
              id: "step-1",
              sessionID: "ses_1",
              messageID: "assistant-1",
              type: "step-start",
            } as never,
          ],
          shadowParts: undefined,
        },
        "assistant-2": {
          id: "assistant-2",
          info: {
            id: "assistant-2",
            role: "assistant",
            sessionID: "ses_1",
            parentID: "assistant-1",
            modelID: "model",
            providerID: "provider",
            mode: "primary",
            path: { cwd: "/", root: "/" },
            cost: 0,
            tokens: {
              input: 0,
              output: 0,
              reasoning: 0,
              cache: { read: 0, write: 0 },
            },
            time: { created: 2 },
            finish: "stop",
          } as never,
          parts: [
            {
              id: "patch-1",
              sessionID: "ses_1",
              messageID: "assistant-2",
              type: "patch",
              hash: "hash",
              files: ["a.ts"],
            } as never,
          ],
          shadowParts: undefined,
        },
      },
    };

    const messages = projectOpenCodeThreadMessages(state);

    expect(messages).toHaveLength(1);
    expect(messages[0]?.role).toBe("assistant");
    expect(messages[0]?.content).toMatchObject([
      { type: "data", name: "opencode-step-start" },
      { type: "data", name: "opencode-patch" },
    ]);
    expect(messages[0]).not.toHaveProperty("unstable_execution");
  });

  it("projects OpenCode tools into tool-call parts", () => {
    const state: OpenCodeThreadState = {
      ...createOpenCodeThreadState("ses_1"),
      messageOrder: ["assistant-1"],
      messagesById: {
        "assistant-1": {
          id: "assistant-1",
          info: {
            id: "assistant-1",
            role: "assistant",
            sessionID: "ses_1",
            parentID: "user-1",
            modelID: "model",
            providerID: "provider",
            mode: "primary",
            path: { cwd: "/", root: "/" },
            cost: 0,
            tokens: {
              input: 0,
              output: 0,
              reasoning: 0,
              cache: { read: 0, write: 0 },
            },
            time: { created: 1 },
            finish: "stop",
          } as never,
          parts: [
            {
              id: "tool-1",
              callID: "call-1",
              sessionID: "ses_1",
              messageID: "assistant-1",
              type: "tool",
              tool: "read",
              state: {
                status: "completed",
                input: { path: "README.md" },
                output: { ok: true },
                time: { start: 1_700_000_000_000, end: 1_700_000_002_000 },
              },
            } as never,
            {
              id: "tool-2",
              callID: "call-2",
              sessionID: "ses_1",
              messageID: "assistant-1",
              type: "tool",
              tool: "read",
              state: {
                status: "running",
                input: {},
                time: { start: 1_700_000_003_000, end: 1_700_000_004_000 },
              },
            } as never,
            {
              id: "tool-3",
              callID: "call-3",
              sessionID: "ses_1",
              messageID: "assistant-1",
              type: "tool",
              tool: "read",
              state: { status: "pending", input: {} },
            } as never,
            {
              id: "tool-4",
              callID: "call-4",
              sessionID: "ses_1",
              messageID: "assistant-1",
              type: "tool",
              tool: "read",
              state: { status: "running", input: {}, time: { start: "bad" } },
            } as never,
          ],
          shadowParts: undefined,
        },
      },
    };

    const messages = projectOpenCodeThreadMessages(state);
    expect(messages[0]?.content).toHaveLength(4);
    expect(messages[0]?.content[0]).toMatchObject({
      type: "tool-call",
      toolCallId: "call-1",
      toolName: "read",
      result: { ok: true },
      timing: { startedAt: 1_700_000_000_000, completedAt: 1_700_000_002_000 },
    });
    expect(messages[0]?.content[1]).toHaveProperty("timing", {
      startedAt: 1_700_000_003_000,
    });
    expect(messages[0]?.content[2]).not.toHaveProperty("timing");
    expect(messages[0]?.content[3]).not.toHaveProperty("timing");
  });

  it("passes tool state metadata to renderers as the artifact", () => {
    const state: OpenCodeThreadState = {
      ...createOpenCodeThreadState("ses_1"),
      messageOrder: ["assistant-1"],
      messagesById: {
        "assistant-1": {
          id: "assistant-1",
          info: {
            id: "assistant-1",
            role: "assistant",
            sessionID: "ses_1",
            parentID: "user-1",
            modelID: "model",
            providerID: "provider",
            mode: "build",
            path: { cwd: "/", root: "/" },
            cost: 0,
            tokens: {
              input: 0,
              output: 0,
              reasoning: 0,
              cache: { read: 0, write: 0 },
            },
            time: { created: 1 },
          } as never,
          parts: [
            {
              id: "tool-1",
              callID: "call-1",
              sessionID: "ses_1",
              messageID: "assistant-1",
              type: "tool",
              tool: "bash",
              state: {
                status: "running",
                input: { command: "echo started; sleep 3; echo finished" },
                metadata: { output: "started\n" },
                time: { start: 1 },
              },
            },
            {
              id: "tool-2",
              callID: "call-2",
              sessionID: "ses_1",
              messageID: "assistant-1",
              type: "tool",
              tool: "edit",
              state: {
                status: "completed",
                input: { filePath: "a.txt" },
                output: "Edit applied successfully.",
                title: "a.txt",
                metadata: { diff: "-hello\n+hi\n", diagnostics: {} },
                time: { start: 2, end: 3 },
              },
            },
            {
              id: "tool-3",
              callID: "call-3",
              sessionID: "ses_1",
              messageID: "assistant-1",
              type: "tool",
              tool: "read",
              state: { status: "pending", input: {}, raw: "" },
            },
            {
              id: "tool-4",
              callID: "call-4",
              sessionID: "ses_1",
              messageID: "assistant-1",
              type: "tool",
              tool: "bash",
              state: {
                status: "error",
                input: { command: "echo partial; sleep 10" },
                error: "Tool execution aborted",
                metadata: { output: "partial\n", interrupted: true },
                time: { start: 4, end: 5 },
              },
            },
          ],
          shadowParts: undefined,
        },
      },
    };

    const messages = projectOpenCodeThreadMessages(state);
    expect(messages[0]?.content).toMatchObject([
      { toolCallId: "call-1", artifact: { output: "started\n" } },
      {
        toolCallId: "call-2",
        result: "Edit applied successfully.",
        artifact: { diff: "-hello\n+hi\n", diagnostics: {} },
      },
      { toolCallId: "call-3" },
      {
        toolCallId: "call-4",
        isError: true,
        result: "Tool execution aborted",
        artifact: { output: "partial\n", interrupted: true },
      },
    ]);
    expect(messages[0]?.content[0]).not.toHaveProperty("result");
    expect(messages[0]?.content[2]).not.toHaveProperty("artifact");
  });

  it("preserves completed tool attachments across streamed text updates", () => {
    const state: OpenCodeThreadState = {
      ...createOpenCodeThreadState("ses_1"),
      messageOrder: ["assistant-1"],
      messagesById: {
        "assistant-1": {
          id: "assistant-1",
          info: {
            id: "assistant-1",
            role: "assistant",
            sessionID: "ses_1",
            parentID: "user-1",
            modelID: "model",
            providerID: "provider",
            mode: "primary",
            agent: "build",
            path: { cwd: "/", root: "/" },
            cost: 0,
            tokens: {
              input: 0,
              output: 0,
              reasoning: 0,
              cache: { read: 0, write: 0 },
            },
            time: { created: 1 },
          },
          parts: [
            {
              id: "tool-1",
              callID: "call-1",
              sessionID: "ses_1",
              messageID: "assistant-1",
              type: "tool",
              tool: "read",
              state: {
                status: "completed",
                input: { filePath: "plot.png" },
                output: "Image read successfully",
                title: "plot.png",
                metadata: {},
                time: { start: 1, end: 2 },
                attachments: [
                  {
                    id: "file-1",
                    sessionID: "ses_1",
                    messageID: "assistant-1",
                    type: "file",
                    mime: "image/png",
                    url: "data:image/png;base64,aW1hZ2U=",
                    filename: "plot.png",
                  },
                ],
              },
            },
          ],
          shadowParts: undefined,
        },
      },
    };

    const messages = projectOpenCodeThreadMessages(state);

    expect(messages[0]?.content).toMatchObject([
      {
        type: "tool-call",
        toolCallId: "call-1",
        result: "Image read successfully",
        modelContent: [
          { type: "text", text: "Image read successfully" },
          {
            type: "file",
            data: "aW1hZ2U=",
            mediaType: "image/png",
            filename: "plot.png",
          },
        ],
      },
    ]);

    const withText = reduceOpenCodeThreadState(state, {
      type: "part.updated",
      messageId: "assistant-1",
      part: {
        id: "text-1",
        sessionID: "ses_1",
        messageID: "assistant-1",
        type: "text",
        text: "The image",
      },
    });
    const withDelta = reduceOpenCodeThreadState(withText, {
      type: "part.delta",
      messageId: "assistant-1",
      partId: "text-1",
      field: "text",
      delta: " shows a plot.",
    });
    const updatedMessages = projectOpenCodeThreadMessages(withDelta);
    const tool = messages[0]?.content[0];
    const updatedTool = updatedMessages[0]?.content[0];

    expect(withDelta.messagesById["assistant-1"]?.parts[0]).toBe(
      state.messagesById["assistant-1"]?.parts[0],
    );
    expect(updatedMessages[0]?.content[1]).toEqual({
      type: "text",
      id: "text-1",
      text: "The image shows a plot.",
    });
    if (
      typeof tool !== "object" ||
      tool.type !== "tool-call" ||
      typeof updatedTool !== "object" ||
      updatedTool.type !== "tool-call"
    ) {
      throw new Error("Expected tool-call parts");
    }
    expect(updatedTool.modelContent).toBe(tool.modelContent);
  });

  it("falls back to the attachment MIME and omits non-base64 data URLs", () => {
    const state: OpenCodeThreadState = {
      ...createOpenCodeThreadState("ses_1"),
      messageOrder: ["assistant-1"],
      messagesById: {
        "assistant-1": {
          id: "assistant-1",
          info: {
            id: "assistant-1",
            role: "assistant",
            sessionID: "ses_1",
            parentID: "user-1",
            modelID: "model",
            providerID: "provider",
            mode: "primary",
            agent: "build",
            path: { cwd: "/", root: "/" },
            cost: 0,
            tokens: {
              input: 0,
              output: 0,
              reasoning: 0,
              cache: { read: 0, write: 0 },
            },
            time: { created: 1 },
            finish: "stop",
          },
          parts: [
            {
              id: "tool-1",
              callID: "call-1",
              sessionID: "ses_1",
              messageID: "assistant-1",
              type: "tool",
              tool: "read",
              state: {
                status: "completed",
                input: { filePath: "plot.svg" },
                output: "Image read successfully",
                title: "plot.svg",
                metadata: {},
                time: { start: 1, end: 2 },
                attachments: [
                  {
                    id: "file-1",
                    sessionID: "ses_1",
                    messageID: "assistant-1",
                    type: "file",
                    mime: "image/svg+xml",
                    url: "data:image/svg+xml,%3Csvg%20xmlns%3D%22http%3A%2F%2Fwww.w3.org%2F2000%2Fsvg%22%2F%3E",
                    filename: "plot.svg",
                  },
                  {
                    id: "file-2",
                    sessionID: "ses_1",
                    messageID: "assistant-1",
                    type: "file",
                    mime: " image/png ",
                    url: "data:;base64,aW1hZ2U=",
                    filename: "plot.png",
                  },
                  {
                    id: "file-3",
                    sessionID: "ses_1",
                    messageID: "assistant-1",
                    type: "file",
                    mime: "",
                    url: "data:;base64,aGk=",
                  },
                ],
              },
            },
          ],
          shadowParts: undefined,
        },
      },
    };

    const messages = projectOpenCodeThreadMessages(state);

    expect(messages[0]?.content).toMatchObject([
      {
        type: "tool-call",
        toolCallId: "call-1",
        result: "Image read successfully",
        modelContent: [
          { type: "text", text: "Image read successfully" },
          {
            type: "file",
            data: "aW1hZ2U=",
            mediaType: "image/png",
            filename: "plot.png",
          },
          { type: "file", data: "aGk=", mediaType: "application/octet-stream" },
        ],
      },
    ]);
  });

  it.each([
    ["an attachment without a url", [{ type: "file", mime: "image/png" }]],
    ["an attachment whose url is not a string", [{ type: "file", url: 1 }]],
    ["a null attachment", [null]],
    ["attachments that are not a list", "data:image/png;base64,aW1hZ2U="],
  ])("leaves out %s instead of throwing", (_name, malformed) => {
    const attachment = {
      id: "file-1",
      sessionID: "ses_1",
      messageID: "assistant-1",
      type: "file",
      mime: "image/png",
      url: "data:image/png;base64,aW1hZ2U=",
    };
    const state: OpenCodeThreadState = {
      ...createOpenCodeThreadState("ses_1"),
      messageOrder: ["assistant-1"],
      messagesById: {
        "assistant-1": {
          id: "assistant-1",
          info: {
            id: "assistant-1",
            role: "assistant",
            sessionID: "ses_1",
            time: { created: 1 },
            finish: "stop",
          } as never,
          parts: [
            {
              id: "tool-1",
              callID: "call-1",
              sessionID: "ses_1",
              messageID: "assistant-1",
              type: "tool",
              tool: "screenshot",
              state: {
                status: "completed",
                input: {},
                output: "1 image",
                title: "screenshot",
                metadata: {},
                time: { start: 1, end: 2 },
                attachments: Array.isArray(malformed)
                  ? [...malformed, attachment]
                  : malformed,
              },
            } as never,
          ],
          shadowParts: undefined,
        },
      },
    };

    const [message] = projectOpenCodeThreadMessages(state);

    expect(message?.content).toMatchObject([
      {
        type: "tool-call",
        toolCallId: "call-1",
        modelContent: [
          { type: "text", text: "1 image" },
          ...(Array.isArray(malformed)
            ? [{ type: "file", data: "aW1hZ2U=", mediaType: "image/png" }]
            : []),
        ],
      },
    ]);
  });

  it("projects Task child sessions into nested tool-call messages", () => {
    const grandchildState: OpenCodeThreadState = {
      ...createOpenCodeThreadState("ses_grandchild"),
      loadState: { type: "ready" },
      messageOrder: ["grandchild-assistant"],
      messagesById: {
        "grandchild-assistant": {
          id: "grandchild-assistant",
          info: {
            id: "grandchild-assistant",
            role: "assistant",
            sessionID: "ses_grandchild",
            parentID: "grandchild-user",
            modelID: "model",
            providerID: "provider",
            mode: "subagent",
            path: { cwd: "/", root: "/" },
            cost: 0,
            tokens: {
              input: 0,
              output: 0,
              reasoning: 0,
              cache: { read: 0, write: 0 },
            },
            time: { created: 4 },
            finish: "stop",
          } as never,
          parts: [
            {
              id: "grandchild-text",
              sessionID: "ses_grandchild",
              messageID: "grandchild-assistant",
              type: "text",
              text: "The nested dependency is healthy.",
            } as never,
          ],
          shadowParts: undefined,
        },
      },
    };
    const childState: OpenCodeThreadState = {
      ...createOpenCodeThreadState("ses_child"),
      loadState: { type: "ready" },
      childSessionsById: { ses_grandchild: grandchildState },
      messageOrder: ["child-user", "child-assistant"],
      messagesById: {
        "child-user": {
          id: "child-user",
          info: {
            id: "child-user",
            role: "user",
            sessionID: "ses_child",
            time: { created: 2 },
          } as never,
          parts: [
            {
              id: "child-user-text",
              sessionID: "ses_child",
              messageID: "child-user",
              type: "text",
              text: "Inspect the package",
            } as never,
          ],
          shadowParts: undefined,
        },
        "child-assistant": {
          id: "child-assistant",
          info: {
            id: "child-assistant",
            role: "assistant",
            sessionID: "ses_child",
            parentID: "child-user",
            modelID: "model",
            providerID: "provider",
            mode: "subagent",
            path: { cwd: "/", root: "/" },
            cost: 0,
            tokens: {
              input: 0,
              output: 0,
              reasoning: 0,
              cache: { read: 0, write: 0 },
            },
            time: { created: 3 },
            finish: "stop",
          } as never,
          parts: [
            {
              id: "child-assistant-text",
              sessionID: "ses_child",
              messageID: "child-assistant",
              type: "text",
              text: "The package is healthy.",
            } as never,
            {
              id: "child-task",
              callID: "child-task-call",
              sessionID: "ses_child",
              messageID: "child-assistant",
              type: "tool",
              tool: "task",
              state: {
                status: "completed",
                input: { description: "Inspect nested dependency" },
                output: "Done",
                metadata: { sessionId: "ses_grandchild" },
              },
            } as never,
          ],
          shadowParts: undefined,
        },
      },
    };
    const state: OpenCodeThreadState = {
      ...createOpenCodeThreadState("ses_parent"),
      childSessionsById: { ses_child: childState },
      messageOrder: ["assistant-1"],
      messagesById: {
        "assistant-1": {
          id: "assistant-1",
          info: {
            id: "assistant-1",
            role: "assistant",
            sessionID: "ses_parent",
            parentID: "user-1",
            modelID: "model",
            providerID: "provider",
            mode: "primary",
            path: { cwd: "/", root: "/" },
            cost: 0,
            tokens: {
              input: 0,
              output: 0,
              reasoning: 0,
              cache: { read: 0, write: 0 },
            },
            time: { created: 1 },
            finish: "stop",
          } as never,
          parts: [
            {
              id: "tool-1",
              callID: "call-1",
              sessionID: "ses_parent",
              messageID: "assistant-1",
              type: "tool",
              tool: "task",
              state: {
                status: "completed",
                input: { description: "Review package" },
                output: "Done",
                metadata: { sessionId: "ses_child" },
              },
            } as never,
          ],
          shadowParts: undefined,
        },
      },
    };

    const messages = projectOpenCodeThreadMessages(state);
    const tool = messages[0]?.content[0];

    expect(tool).toMatchObject({
      type: "tool-call",
      toolName: "task",
      messages: [
        { id: "child-user", role: "user" },
        { id: "child-assistant", role: "assistant" },
      ],
    });
    if (typeof tool === "string" || tool?.type !== "tool-call") {
      throw new Error("Expected a task tool call");
    }
    expect(tool.messages?.[0]?.content).toEqual([
      { type: "text", id: "child-user-text", text: "Inspect the package" },
    ]);
    expect(tool.messages?.[1]?.content).toEqual([
      {
        type: "text",
        id: "child-assistant-text",
        text: "The package is healthy.",
      },
      expect.objectContaining({
        type: "tool-call",
        toolName: "task",
        messages: [
          expect.objectContaining({
            id: "grandchild-assistant",
            role: "assistant",
            content: [
              {
                type: "text",
                id: "grandchild-text",
                text: "The nested dependency is healthy.",
              },
            ],
          }),
        ],
      }),
    ]);
  });

  it("does not associate non-Task tools or invalid child metadata", () => {
    const state: OpenCodeThreadState = {
      ...createOpenCodeThreadState("ses_parent"),
      childSessionsById: {
        ses_child: createOpenCodeThreadState("ses_child"),
      },
      messageOrder: ["assistant-1"],
      messagesById: {
        "assistant-1": {
          id: "assistant-1",
          info: {
            id: "assistant-1",
            role: "assistant",
            sessionID: "ses_parent",
            parentID: "user-1",
            modelID: "model",
            providerID: "provider",
            mode: "primary",
            path: { cwd: "/", root: "/" },
            cost: 0,
            tokens: {
              input: 0,
              output: 0,
              reasoning: 0,
              cache: { read: 0, write: 0 },
            },
            time: { created: 1 },
            finish: "stop",
          } as never,
          parts: [
            {
              id: "tool-1",
              callID: "call-1",
              sessionID: "ses_parent",
              messageID: "assistant-1",
              type: "tool",
              tool: "read",
              state: {
                status: "completed",
                input: {},
                output: "Done",
                metadata: { sessionId: "ses_child" },
              },
            } as never,
            {
              id: "tool-2",
              callID: "call-2",
              sessionID: "ses_parent",
              messageID: "assistant-1",
              type: "tool",
              tool: "task",
              state: {
                status: "completed",
                input: {},
                output: "Done",
                metadata: { sessionId: 42 },
              },
            } as never,
          ],
          shadowParts: undefined,
        },
      },
    };

    const messages = projectOpenCodeThreadMessages(state);
    expect(messages[0]?.content).toEqual([
      expect.not.objectContaining({ messages: expect.anything() }),
      expect.not.objectContaining({ messages: expect.anything() }),
    ]);
  });

  it("marks assistant messages with pending permission requests as requires-action", () => {
    const state: OpenCodeThreadState = {
      ...createOpenCodeThreadState("ses_1"),
      interactions: {
        permissions: {
          pending: {
            permission_1: {
              id: "permission_1",
              sessionId: "ses_1",
              permission: "bash",
              patterns: [],
              metadata: {},
              always: ["git *"],
              askedAt: 1000,
              raw: {} as never,
              tool: {
                messageID: "assistant-1",
                callID: "call-1",
              },
            },
          },
          resolved: {},
        },
        questions: {
          pending: {},
          answered: {},
          rejected: {},
        },
      },
      messageOrder: ["assistant-1"],
      messagesById: {
        "assistant-1": {
          id: "assistant-1",
          info: {
            id: "assistant-1",
            role: "assistant",
            sessionID: "ses_1",
            parentID: "user-1",
            modelID: "model",
            providerID: "provider",
            mode: "primary",
            path: { cwd: "/", root: "/" },
            cost: 0,
            tokens: {
              input: 0,
              output: 0,
              reasoning: 0,
              cache: { read: 0, write: 0 },
            },
            time: { created: 1 },
            finish: "stop",
          } as never,
          parts: [
            {
              id: "tool-1",
              callID: "call-1",
              sessionID: "ses_1",
              messageID: "assistant-1",
              type: "tool",
              tool: "bash",
              state: {
                status: "pending",
                input: { command: "ls" },
                raw: "ls",
              },
            } as never,
          ],
          shadowParts: undefined,
        },
      },
    };

    const messages = projectOpenCodeThreadMessages(state);
    expect(messages[0]?.status).toEqual({
      type: "requires-action",
      reason: "tool-calls",
    });
    expect(messages[0]?.content).toMatchObject([
      {
        type: "tool-call",
        toolCallId: "call-1",
        approval: {
          id: "permission_1",
          options: [
            { id: "once", kind: "allow-once" },
            {
              id: "always",
              kind: "allow-always",
              grants: ["git *"],
              confirm: true,
            },
            { id: "reject", kind: "reject-once" },
          ],
        },
      },
    ]);
  });

  it("projects resolved permissions as recorded approval decisions", () => {
    const base = createOpenCodeThreadState("ses_1");
    const state: OpenCodeThreadState = {
      ...base,
      interactions: {
        ...base.interactions,
        permissions: {
          pending: {},
          resolved: {
            permission_1: {
              request: {
                id: "permission_1",
                sessionId: "ses_1",
                permission: "bash",
                patterns: [],
                metadata: {},
                always: ["git *"],
                askedAt: 1000,
                raw: {} as never,
                tool: {
                  messageID: "assistant-1",
                  callID: "call-1",
                },
              },
              reply: "once",
              respondedAt: 2000,
            },
          },
        },
      },
      messageOrder: ["assistant-1"],
      messagesById: {
        "assistant-1": {
          id: "assistant-1",
          info: {
            id: "assistant-1",
            role: "assistant",
            sessionID: "ses_1",
            parentID: "user-1",
            modelID: "model",
            providerID: "provider",
            mode: "primary",
            path: { cwd: "/", root: "/" },
            cost: 0,
            tokens: {
              input: 0,
              output: 0,
              reasoning: 0,
              cache: { read: 0, write: 0 },
            },
            time: { created: 1 },
            finish: "stop",
          } as never,
          parts: [
            {
              id: "tool-1",
              callID: "call-1",
              sessionID: "ses_1",
              messageID: "assistant-1",
              type: "tool",
              tool: "bash",
              state: {
                status: "pending",
                input: { command: "ls" },
                raw: "ls",
              },
            } as never,
          ],
          shadowParts: undefined,
        },
      },
    };

    const messages = projectOpenCodeThreadMessages(state);
    expect(messages[0]?.content).toMatchObject([
      {
        type: "tool-call",
        toolCallId: "call-1",
        approval: {
          id: "permission_1",
          approved: true,
          optionId: "once",
        },
      },
    ]);
  });

  it("attaches a request only to the call in the message it names", () => {
    const assistant = (id: string, created: number, state: unknown) => ({
      id,
      info: {
        id,
        role: "assistant",
        sessionID: "ses_1",
        parentID: "user-1",
        modelID: "model",
        providerID: "provider",
        mode: "primary",
        path: { cwd: "/", root: "/" },
        cost: 0,
        tokens: {
          input: 0,
          output: 0,
          reasoning: 0,
          cache: { read: 0, write: 0 },
        },
        time: { created },
      } as never,
      parts: [
        {
          id: `tool-${id}`,
          // some providers restart call numbering at zero in every response
          callID: "call_0",
          sessionID: "ses_1",
          messageID: id,
          type: "tool",
          tool: "bash",
          state,
        } as never,
      ],
      shadowParts: undefined,
    });
    const request = (id: string, messageID: string) => ({
      id,
      sessionId: "ses_1",
      permission: "bash",
      patterns: [],
      metadata: {},
      always: [],
      askedAt: 1000,
      raw: {} as never,
      tool: { messageID, callID: "call_0" },
    });
    const base = createOpenCodeThreadState("ses_1");
    const state: OpenCodeThreadState = {
      ...base,
      interactions: {
        ...base.interactions,
        permissions: {
          pending: { permission_2: request("permission_2", "assistant-2") },
          resolved: {},
        },
      },
      messageOrder: ["assistant-1", "assistant-2"],
      messagesById: {
        "assistant-1": assistant("assistant-1", 1, {
          status: "completed",
          input: { command: "git status" },
          output: "clean",
          title: "git status",
          metadata: {},
          time: { start: 1, end: 2 },
        }),
        "assistant-2": assistant("assistant-2", 3, {
          status: "running",
          input: { command: "rm -rf build" },
          time: { start: 3 },
        }),
      },
    };

    const [message] = projectOpenCodeThreadMessages(state);
    expect(message?.content).toMatchObject([
      { type: "tool-call", toolCallId: "call_0", result: "clean" },
      {
        type: "tool-call",
        toolCallId: "call_0",
        args: { command: "rm -rf build" },
        approval: { id: "permission_2" },
      },
    ]);
    expect(message?.content[0]).not.toHaveProperty("approval");

    const resolved = projectOpenCodeThreadMessages({
      ...state,
      interactions: {
        ...state.interactions,
        permissions: {
          pending: {},
          resolved: {
            permission_1: {
              request: request("permission_1", "assistant-1"),
              reply: "once",
              respondedAt: 2000,
            },
          },
        },
      },
    });
    expect(resolved[0]?.content[0]).toMatchObject({
      approval: { id: "permission_1", approved: true },
    });
    expect(resolved[0]?.content[1]).not.toHaveProperty("approval");
    expect(resolved[0]?.status).toEqual({ type: "running" });

    const asked = projectOpenCodeThreadMessages({
      ...state,
      interactions: {
        permissions: { pending: {}, resolved: {} },
        questions: {
          pending: {
            question_2: {
              id: "question_2",
              sessionID: "ses_1",
              questions: [
                {
                  question: "Continue?",
                  header: "Confirm",
                  options: [{ label: "Yes", description: "Proceed" }],
                },
              ],
              askedAt: 1000,
              tool: { messageID: "assistant-2", callID: "call_0" },
            },
          },
          answered: {},
          rejected: {},
        },
      },
    });
    expect(asked[0]?.content[0]).not.toHaveProperty("approval");
    expect(asked[0]?.content[1]).toMatchObject({
      approval: { id: "question_2", display: "questions" },
    });
  });

  it("marks assistant messages with pending question requests as requires-action", () => {
    const state: OpenCodeThreadState = {
      ...createOpenCodeThreadState("ses_1"),
      interactions: {
        permissions: {
          pending: {},
          resolved: {},
        },
        questions: {
          pending: {
            question_1: {
              id: "question_1",
              sessionID: "ses_1",
              questions: [
                {
                  question: "Continue?",
                  header: "Confirm",
                  options: [{ label: "Yes", description: "Proceed" }],
                },
              ],
              askedAt: 1000,
              tool: {
                messageID: "assistant-1",
                callID: "call-1",
              },
            },
          },
          answered: {},
          rejected: {},
        },
      },
      messageOrder: ["assistant-1"],
      messagesById: {
        "assistant-1": {
          id: "assistant-1",
          info: {
            id: "assistant-1",
            role: "assistant",
            sessionID: "ses_1",
            parentID: "user-1",
            modelID: "model",
            providerID: "provider",
            mode: "primary",
            path: { cwd: "/", root: "/" },
            cost: 0,
            tokens: {
              input: 0,
              output: 0,
              reasoning: 0,
              cache: { read: 0, write: 0 },
            },
            time: { created: 1 },
            finish: "stop",
          } as never,
          parts: [
            {
              id: "tool-1",
              callID: "call-1",
              sessionID: "ses_1",
              messageID: "assistant-1",
              type: "tool",
              tool: "request_user_input",
              state: {
                status: "pending",
                input: {},
                raw: "",
              },
            } as never,
          ],
          shadowParts: undefined,
        },
      },
    };

    const messages = projectOpenCodeThreadMessages(state);
    expect(messages[0]?.status).toEqual({
      type: "requires-action",
      reason: "tool-calls",
    });
    expect(messages[0]?.content).toMatchObject([
      {
        type: "tool-call",
        toolCallId: "call-1",
        approval: {
          id: "question_1",
          display: "questions",
          questions: [
            {
              id: "0",
              prompt: "Continue?",
              header: "Confirm",
              options: [{ id: "Yes", label: "Yes", description: "Proceed" }],
              allowFreeform: true,
            },
          ],
        },
      },
    ]);

    const answeredState: OpenCodeThreadState = {
      ...state,
      interactions: {
        ...state.interactions,
        questions: {
          pending: {},
          answered: {
            question_1: {
              request: state.interactions.questions.pending.question_1!,
              answers: [["Yes"]],
              respondedAt: 2000,
            },
          },
          rejected: {},
        },
      },
    };
    expect(
      projectOpenCodeThreadMessages(answeredState)[0]?.content,
    ).toMatchObject([
      {
        type: "tool-call",
        approval: {
          id: "question_1",
          display: "questions",
          approved: true,
          answers: { "0": { optionIds: ["Yes"] } },
        },
      },
    ]);

    const rejectedState: OpenCodeThreadState = {
      ...state,
      interactions: {
        ...state.interactions,
        questions: {
          pending: {},
          answered: {},
          rejected: {
            question_1: {
              request: state.interactions.questions.pending.question_1!,
              rejectedAt: 2000,
            },
          },
        },
      },
    };
    expect(
      projectOpenCodeThreadMessages(rejectedState)[0]?.content,
    ).toMatchObject([{ type: "tool-call", approval: { approved: false } }]);

    const malformedState: OpenCodeThreadState = {
      ...state,
      interactions: {
        ...state.interactions,
        questions: {
          pending: {
            question_1: {
              ...state.interactions.questions.pending.question_1!,
              questions: undefined as never,
            },
          },
          answered: {},
          rejected: {},
        },
      },
    };
    const [malformedMessage] = projectOpenCodeThreadMessages(malformedState);
    const [malformedPart] = malformedMessage?.content ?? [];
    expect(malformedPart).toMatchObject({ type: "tool-call" });
    expect(malformedPart).not.toHaveProperty("approval");
    expect(malformedMessage?.status?.type).not.toBe("requires-action");
  });

  it("normalizes escaped newlines in reasoning parts", () => {
    const state: OpenCodeThreadState = {
      ...createOpenCodeThreadState("ses_1"),
      messageOrder: ["assistant-1"],
      messagesById: {
        "assistant-1": {
          id: "assistant-1",
          info: {
            id: "assistant-1",
            role: "assistant",
            sessionID: "ses_1",
            parentID: "user-1",
            modelID: "model",
            providerID: "provider",
            mode: "primary",
            path: { cwd: "/", root: "/" },
            cost: 0,
            tokens: {
              input: 0,
              output: 0,
              reasoning: 0,
              cache: { read: 0, write: 0 },
            },
            time: { created: 1 },
            finish: "stop",
          } as never,
          parts: [
            {
              id: "reasoning-1",
              sessionID: "ses_1",
              messageID: "assistant-1",
              type: "reasoning",
              text: "Confirming\\n\\nI checked the file.",
              time: { start: 1_700_000_000_000, end: 1_700_000_002_000 },
            } as never,
            {
              id: "reasoning-2",
              sessionID: "ses_1",
              messageID: "assistant-1",
              type: "reasoning",
              text: "Still thinking",
              time: { start: 1_700_000_003_000 },
            } as never,
            {
              id: "reasoning-3",
              sessionID: "ses_1",
              messageID: "assistant-1",
              type: "reasoning",
              text: "No time",
            } as never,
            {
              id: "reasoning-4",
              sessionID: "ses_1",
              messageID: "assistant-1",
              type: "reasoning",
              text: "Bad time",
              time: { end: 1_700_000_005_000 },
            } as never,
          ],
          shadowParts: undefined,
        },
      },
    };

    const messages = projectOpenCodeThreadMessages(state);
    expect(messages[0]?.content).toHaveLength(4);
    expect(messages[0]?.content[0]).toMatchObject({
      type: "reasoning",
      text: "Confirming\n\nI checked the file.",
      timing: { startedAt: 1_700_000_000_000, completedAt: 1_700_000_002_000 },
    });
    expect(messages[0]?.content[1]).toHaveProperty("timing", {
      startedAt: 1_700_000_003_000,
    });
    expect(messages[0]?.content[2]).not.toHaveProperty("timing");
    expect(messages[0]?.content[3]).not.toHaveProperty("timing");
  });

  it("projects unsupported OpenCode parts into visible data fallbacks", () => {
    const state: OpenCodeThreadState = {
      ...createOpenCodeThreadState("ses_1"),
      messageOrder: ["assistant-1"],
      messagesById: {
        "assistant-1": {
          id: "assistant-1",
          info: {
            id: "assistant-1",
            role: "assistant",
            sessionID: "ses_1",
            parentID: "user-1",
            modelID: "model",
            providerID: "provider",
            mode: "primary",
            path: { cwd: "/", root: "/" },
            cost: 0,
            tokens: {
              input: 0,
              output: 0,
              reasoning: 0,
              cache: { read: 0, write: 0 },
            },
            time: { created: 1 },
            finish: "stop",
          } as never,
          parts: [
            {
              id: "custom-1",
              sessionID: "ses_1",
              messageID: "assistant-1",
              type: "future-part",
            } as never,
          ],
          shadowParts: undefined,
        },
      },
    };

    const messages = projectOpenCodeThreadMessages(state);
    expect(messages[0]?.content).toMatchObject([
      {
        type: "data",
        name: "opencode-unsupported-part",
        data: { type: "future-part" },
      },
    ]);
  });

  it("handles non-object assistant errors without throwing", () => {
    const state: OpenCodeThreadState = {
      ...createOpenCodeThreadState("ses_1"),
      messageOrder: ["assistant-1"],
      messagesById: {
        "assistant-1": {
          id: "assistant-1",
          info: {
            id: "assistant-1",
            role: "assistant",
            sessionID: "ses_1",
            parentID: "user-1",
            modelID: "model",
            providerID: "provider",
            mode: "primary",
            path: { cwd: "/", root: "/" },
            cost: 0,
            tokens: {
              input: 0,
              output: 0,
              reasoning: 0,
              cache: { read: 0, write: 0 },
            },
            time: { created: 1 },
            error: "Request failed",
          } as never,
          parts: [],
          shadowParts: undefined,
        },
      },
    };

    const messages = projectOpenCodeThreadMessages(state);
    expect(messages[0]?.status).toMatchObject({
      type: "incomplete",
      reason: "error",
      error: "Request failed",
    });
  });

  it("marks an assistant message stopped by the user as cancelled, keeping its partial text", () => {
    const state: OpenCodeThreadState = {
      ...createOpenCodeThreadState("ses_1"),
      messageOrder: ["assistant-1"],
      messagesById: {
        "assistant-1": {
          id: "assistant-1",
          info: {
            id: "assistant-1",
            role: "assistant",
            sessionID: "ses_1",
            parentID: "user-1",
            modelID: "model",
            providerID: "provider",
            mode: "primary",
            agent: "build",
            path: { cwd: "/", root: "/" },
            cost: 0,
            tokens: {
              input: 0,
              output: 0,
              reasoning: 0,
              cache: { read: 0, write: 0 },
            },
            time: { created: 1, completed: 2 },
            error: {
              name: "MessageAbortedError",
              data: { message: "Aborted" },
            },
          } as never,
          parts: [
            {
              id: "text-1",
              sessionID: "ses_1",
              messageID: "assistant-1",
              type: "text",
              text: "Partial answer",
            } as never,
          ],
          shadowParts: undefined,
        },
      },
    };

    const messages = projectOpenCodeThreadMessages(state);

    expect(messages[0]?.status).toEqual({
      type: "incomplete",
      reason: "cancelled",
    });
    expect(messages[0]?.content).toMatchObject([
      { type: "text", text: "Partial answer" },
    ]);
  });

  it("reports the message of a provider error on an assistant message", () => {
    const state: OpenCodeThreadState = {
      ...createOpenCodeThreadState("ses_1"),
      messageOrder: ["assistant-1"],
      messagesById: {
        "assistant-1": {
          id: "assistant-1",
          info: {
            id: "assistant-1",
            role: "assistant",
            sessionID: "ses_1",
            parentID: "user-1",
            modelID: "model",
            providerID: "provider",
            mode: "primary",
            agent: "build",
            path: { cwd: "/", root: "/" },
            cost: 0,
            tokens: {
              input: 0,
              output: 0,
              reasoning: 0,
              cache: { read: 0, write: 0 },
            },
            time: { created: 1, completed: 2 },
            error: {
              name: "APIError",
              data: { message: "Rate limit exceeded", isRetryable: false },
            },
          } as never,
          parts: [],
          shadowParts: undefined,
        },
      },
    };

    const messages = projectOpenCodeThreadMessages(state);

    expect(messages[0]?.status).toEqual({
      type: "incomplete",
      reason: "error",
      error: "Rate limit exceeded",
    });
  });

  it("reuses the projected child transcript while the child state is unchanged", () => {
    const childState: OpenCodeThreadState = {
      ...createOpenCodeThreadState("ses_child"),
      loadState: { type: "ready" },
      messageOrder: ["child-assistant"],
      messagesById: {
        "child-assistant": {
          id: "child-assistant",
          info: {
            id: "child-assistant",
            role: "assistant",
            sessionID: "ses_child",
            parentID: "child-user",
            modelID: "model",
            providerID: "provider",
            mode: "subagent",
            path: { cwd: "/", root: "/" },
            cost: 0,
            tokens: {
              input: 0,
              output: 0,
              reasoning: 0,
              cache: { read: 0, write: 0 },
            },
            time: { created: 2 },
            finish: "stop",
          } as never,
          parts: [
            {
              id: "child-text",
              sessionID: "ses_child",
              messageID: "child-assistant",
              type: "text",
              text: "Subagent finished.",
            } as never,
          ],
          shadowParts: undefined,
        },
      },
    };
    const state: OpenCodeThreadState = {
      ...createOpenCodeThreadState("ses_parent"),
      childSessionsById: { ses_child: childState },
      messageOrder: ["assistant-1"],
      messagesById: {
        "assistant-1": {
          id: "assistant-1",
          info: {
            id: "assistant-1",
            role: "assistant",
            sessionID: "ses_parent",
            parentID: "user-1",
            modelID: "model",
            providerID: "provider",
            mode: "primary",
            path: { cwd: "/", root: "/" },
            cost: 0,
            tokens: {
              input: 0,
              output: 0,
              reasoning: 0,
              cache: { read: 0, write: 0 },
            },
            time: { created: 1 },
            finish: "stop",
          } as never,
          parts: [
            {
              id: "task-part",
              callID: "task-call",
              sessionID: "ses_parent",
              messageID: "assistant-1",
              type: "tool",
              tool: "task",
              state: {
                status: "completed",
                input: { description: "Inspect dependency" },
                output: "Done",
                metadata: { sessionId: "ses_child" },
              },
            } as never,
          ],
          shadowParts: undefined,
        },
      },
    };

    const readNested = (
      projected: ReturnType<typeof projectOpenCodeThreadMessages>,
    ) => {
      const message = projected[0];
      if (!message || typeof message.content === "string") return undefined;
      const part = message.content.find((part) => part.type === "tool-call");
      return part?.type === "tool-call" ? part.messages : undefined;
    };

    const first = readNested(projectOpenCodeThreadMessages(state));
    const second = readNested(
      projectOpenCodeThreadMessages({ ...state, runState: { type: "idle" } }),
    );

    expect(first).toHaveLength(1);
    expect(second).toBe(first);
  });

  it("omits nested messages until the child session has loaded", () => {
    const state = (loadState: OpenCodeThreadState["loadState"]) =>
      ({
        ...createOpenCodeThreadState("ses_parent"),
        childSessionsById: {
          ses_child: {
            ...createOpenCodeThreadState("ses_child"),
            loadState,
          },
        },
        messageOrder: ["assistant-1"],
        messagesById: {
          "assistant-1": {
            id: "assistant-1",
            info: {
              id: "assistant-1",
              role: "assistant",
              sessionID: "ses_parent",
              parentID: "user-1",
              modelID: "model",
              providerID: "provider",
              mode: "primary",
              path: { cwd: "/", root: "/" },
              cost: 0,
              tokens: {
                input: 0,
                output: 0,
                reasoning: 0,
                cache: { read: 0, write: 0 },
              },
              time: { created: 1 },
            } as never,
            parts: [
              {
                id: "task-part",
                callID: "task-call",
                sessionID: "ses_parent",
                messageID: "assistant-1",
                type: "tool",
                tool: "task",
                state: {
                  status: "running",
                  input: { description: "Inspect" },
                  metadata: { sessionId: "ses_child" },
                },
              } as never,
            ],
            shadowParts: undefined,
          },
        },
      }) satisfies OpenCodeThreadState;

    const toolPart = (loadState: OpenCodeThreadState["loadState"]) => {
      const message = projectOpenCodeThreadMessages(state(loadState))[0];
      if (!message || typeof message.content === "string") return undefined;
      return message.content.find((part) => part.type === "tool-call");
    };

    expect(toolPart({ type: "loading" })).toBeDefined();
    expect(toolPart({ type: "loading" })).not.toHaveProperty("messages");
    expect(toolPart({ type: "idle" })).not.toHaveProperty("messages");
    expect(toolPart({ type: "error", error: "boom" })).not.toHaveProperty(
      "messages",
    );
    expect(toolPart({ type: "ready" })).toHaveProperty("messages", []);
  });
});

describe("user message projection", () => {
  const userInfo = {
    id: "user-1",
    role: "user",
    sessionID: "ses_1",
    time: { created: 1 },
  } as never;

  const serverUserMessage = (parts: unknown[]) => ({
    ...createOpenCodeThreadState("ses_1"),
    messageOrder: ["user-1"],
    messagesById: {
      "user-1": {
        id: "user-1",
        info: userInfo,
        parts: parts as never,
        shadowParts: undefined,
      },
    },
  });

  it("projects a user image file part as a complete image attachment", () => {
    const state: OpenCodeThreadState = serverUserMessage([
      {
        id: "part-text",
        sessionID: "ses_1",
        messageID: "user-1",
        type: "text",
        text: "look at this",
      },
      {
        id: "part-file",
        sessionID: "ses_1",
        messageID: "user-1",
        type: "file",
        mime: "image/png",
        filename: "photo.png",
        url: "data:image/png;base64,AA==",
      },
    ]);

    const [message] = projectOpenCodeThreadMessages(state);

    expect(message?.content).toEqual([
      { type: "text", id: "part-text", text: "look at this" },
    ]);
    expect(message?.attachments).toEqual([
      {
        id: "part-file",
        type: "image",
        name: "photo.png",
        contentType: "image/png",
        status: { type: "complete" },
        content: [
          {
            type: "image",
            id: "part-file",
            image: "data:image/png;base64,AA==",
            filename: "photo.png",
          },
        ],
      },
    ]);
  });

  it("projects a non-image user file part as a complete file attachment", () => {
    const state: OpenCodeThreadState = serverUserMessage([
      {
        id: "part-file",
        sessionID: "ses_1",
        messageID: "user-1",
        type: "file",
        mime: "application/pdf",
        filename: "report.pdf",
        url: "https://example.com/report.pdf",
      },
    ]);

    const [message] = projectOpenCodeThreadMessages(state);

    expect(message?.content).toEqual([]);
    expect(message?.attachments).toEqual([
      {
        id: "part-file",
        type: "file",
        name: "report.pdf",
        contentType: "application/pdf",
        status: { type: "complete" },
        content: [
          {
            type: "file",
            id: "part-file",
            filename: "report.pdf",
            data: "https://example.com/report.pdf",
            mimeType: "application/pdf",
          },
        ],
      },
    ]);
  });

  it("splits pending user parts between content and attachments", () => {
    const state: OpenCodeThreadState = {
      ...createOpenCodeThreadState("ses_1"),
      pendingUserMessages: {
        client_1: {
          clientId: "client_1",
          sessionId: "ses_1",
          createdAt: 1,
          parentId: null,
          sourceId: null,
          runConfig: undefined,
          contentText: "look at this",
          parts: [
            { type: "text", text: "look at this" },
            {
              type: "image",
              image: "data:image/png;base64,AA==",
              filename: "photo.png",
            },
          ],
          status: "pending",
        },
      },
    };

    const [message] = projectOpenCodeThreadMessages(state);

    expect(message?.content).toEqual([{ type: "text", text: "look at this" }]);
    expect(message?.attachments).toEqual([
      {
        id: "0",
        type: "image",
        name: "photo.png",
        contentType: "image/png",
        status: { type: "complete" },
        content: [
          {
            type: "image",
            image: "data:image/png;base64,AA==",
            filename: "photo.png",
          },
        ],
      },
    ]);
  });

  it("splits shadow parts the same way while server parts are empty", () => {
    const state: OpenCodeThreadState = {
      ...createOpenCodeThreadState("ses_1"),
      messageOrder: ["user-1"],
      messagesById: {
        "user-1": {
          id: "user-1",
          info: userInfo,
          parts: [],
          shadowParts: [
            { type: "text", text: "look at this" },
            {
              type: "file",
              data: "data:application/pdf;base64,AA==",
              mimeType: "application/pdf",
              filename: "report.pdf",
            },
          ] as never,
        },
      },
    };

    const [message] = projectOpenCodeThreadMessages(state);

    expect(message?.content).toEqual([{ type: "text", text: "look at this" }]);
    expect(message?.attachments).toEqual([
      {
        id: "0",
        type: "file",
        name: "report.pdf",
        contentType: "application/pdf",
        status: { type: "complete" },
        content: [
          {
            type: "file",
            data: "data:application/pdf;base64,AA==",
            mimeType: "application/pdf",
            filename: "report.pdf",
          },
        ],
      },
    ]);
  });

  it("resolves a media-less base64 file URL to the binary media type", () => {
    const state: OpenCodeThreadState = {
      ...createOpenCodeThreadState("ses_1"),
      pendingUserMessages: {
        client_1: {
          clientId: "client_1",
          sessionId: "ses_1",
          createdAt: 1,
          parentId: null,
          sourceId: null,
          runConfig: undefined,
          contentText: "",
          parts: [
            {
              type: "file",
              data: "data:;base64,AA==",
              mimeType: "",
              filename: "file.bin",
            },
          ],
          status: "pending",
        },
      },
    };

    const [message] = projectOpenCodeThreadMessages(state);

    expect(message?.attachments).toEqual([
      {
        id: "0",
        type: "file",
        name: "file.bin",
        contentType: "application/octet-stream",
        status: { type: "complete" },
        content: [
          {
            type: "file",
            data: "data:;base64,AA==",
            mimeType: "",
            filename: "file.bin",
          },
        ],
      },
    ]);
  });
});

describe("projectOpenCodeThreadRepository", () => {
  const assistantInfo = (id: string, created: number, finish?: string) =>
    ({
      id,
      role: "assistant",
      sessionID: "ses_1",
      time: { created },
      ...(finish ? { finish } : {}),
    }) as never;
  const part = (messageID: string, id: string, rest: object) =>
    ({ id, sessionID: "ses_1", messageID, ...rest }) as never;

  it("keeps the public projection independent of the repository cache", () => {
    const message = {
      id: "m",
      info: assistantInfo("m", 1, "stop"),
      parts: [part("m", "p", { type: "text", text: "Before" })],
      shadowParts: undefined,
    };
    const state = {
      ...createOpenCodeThreadState("ses_1"),
      messageOrder: ["m"],
      messagesById: { m: message },
    };

    expect(
      projectOpenCodeThreadRepository(state).messages[0]?.message.content,
    ).toMatchObject([{ text: "Before" }]);
    expect(projectOpenCodeThreadMessages(state)[0]?.content).toMatchObject([
      { text: "Before" },
    ]);
    message.parts = [part("m", "p", { type: "text", text: "After" })];
    expect(projectOpenCodeThreadMessages(state)[0]?.content).toMatchObject([
      { text: "After" },
    ]);
  });

  it("replaces the cached prefix when consecutive assistant steps extend a turn", () => {
    const step = (id: string, created: number) => ({
      id,
      info: assistantInfo(id, created, "stop"),
      parts: [part(id, id, { type: "text", text: id })],
      shadowParts: undefined,
    });
    const initial = {
      ...createOpenCodeThreadState("ses_1"),
      messageOrder: ["first"],
      messagesById: { first: step("first", 1) },
    };
    const before =
      projectOpenCodeThreadRepository(initial).messages[0]!.message;
    const extended = {
      ...initial,
      messageOrder: ["first", "last"],
      messagesById: { ...initial.messagesById, last: step("last", 2) },
    };
    const merged = projectOpenCodeThreadRepository(extended).messages;
    expect(merged).toMatchObject([
      {
        parentId: null,
        message: { id: "last", content: [{ text: "first" }, { text: "last" }] },
      },
    ]);
    const restored =
      projectOpenCodeThreadRepository(initial).messages[0]!.message;
    expect(restored).toEqual(before);
    expect(restored).not.toBe(before);
  });

  it("reuses settled messages while a delta streams until their own inputs change", () => {
    const childState = createOpenCodeThreadState("ses_child");
    const initial: OpenCodeThreadState = {
      ...createOpenCodeThreadState("ses_1"),
      childSessionsById: { ses_child: childState },
      messageOrder: ["step-1", "step-2", "user", "live"],
      messagesById: {
        "step-1": {
          id: "step-1",
          info: assistantInfo("step-1", 1, "tool-calls"),
          parts: [
            part("step-1", "task", {
              type: "tool",
              tool: "task",
              callID: "call-1",
              state: {
                status: "running",
                input: { description: "Inspect" },
                metadata: { sessionId: "ses_child" },
              },
            }),
          ],
          shadowParts: undefined,
        },
        "step-2": {
          id: "step-2",
          info: assistantInfo("step-2", 2, "stop"),
          parts: [part("step-2", "text", { type: "text", text: "Done" })],
          shadowParts: undefined,
        },
        user: {
          id: "user",
          info: {
            id: "user",
            role: "user",
            sessionID: "ses_1",
            time: { created: 3 },
          } as never,
          parts: [part("user", "prompt", { type: "text", text: "Next" })],
          shadowParts: undefined,
        },
        live: {
          id: "live",
          info: assistantInfo("live", 4),
          parts: [part("live", "tail", { type: "text", text: "Hel" })],
          shadowParts: undefined,
        },
      },
    };
    const project = (
      state: OpenCodeThreadState,
      timing?: Parameters<typeof projectOpenCodeThreadRepository>[1],
    ) =>
      projectOpenCodeThreadRepository(state, timing).messages.map(
        ({ message }) => message,
      );

    const before = project(initial);
    const streamed = reduceOpenCodeThreadState(initial, {
      type: "part.delta",
      messageId: "live",
      partId: "tail",
      field: "text",
      delta: "lo",
    });
    const after = project(streamed);

    expect(after).toHaveLength(3);
    expect(after[0]).toBe(before[0]);
    expect(after[1]).toBe(before[1]);
    expect(after[2]?.content).toMatchObject([{ type: "text", text: "Hello" }]);

    const childReady: OpenCodeThreadState = {
      ...streamed,
      childSessionsById: {
        ses_child: { ...childState, loadState: { type: "ready" } },
      },
    };
    expect(project(childReady)[0]?.content[0]).toMatchObject({ messages: [] });

    const timing = { streamStartTime: 1, totalChunks: 2, toolCallCount: 1 };
    expect(
      project(childReady, { "step-2": timing })[0]?.metadata.timing,
    ).toEqual(timing);

    const trimmed = reduceOpenCodeThreadState(childReady, {
      type: "message.removed",
      messageId: "step-1",
    });
    expect(project(trimmed, { "step-2": timing })[0]?.content).toMatchObject([
      { text: "Done" },
    ]);

    project(childReady, { "step-2": timing });
    const asked = reduceOpenCodeThreadState(childReady, {
      type: "permission.asked",
      request: {
        id: "perm-1",
        sessionId: "ses_1",
        permission: "read",
        patterns: [],
        metadata: {},
        always: [],
        tool: { messageID: "step-1", callID: "call-1" },
        askedAt: 5,
        raw: {} as never,
      },
    });
    expect(project(asked, { "step-2": timing })[0]).toMatchObject({
      status: { type: "requires-action" },
      content: [{ approval: { id: "perm-1" } }, { text: "Done" }],
    });
  });
});
