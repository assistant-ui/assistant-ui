import { describe, it, expect } from "vitest";
import {
  createOpenCodeThreadState,
  reduceOpenCodeThreadState,
  reduceOpenCodeThreadStateInternal,
} from "./openCodeThreadState";
import { serializeOpenCodeParts } from "./serializeUserParts";
import type {
  Message,
  MessageWithParts,
  OpenCodePermissionRequest,
  OpenCodeQuestionRequest,
  OpenCodeThreadState,
  PendingUserMessage,
  ThreadUserMessagePart,
} from "./types";

describe("reduceOpenCodeThreadState", () => {
  it.each(["permission", "question"] as const)(
    "ignores an unchanged $kind reconciliation",
    (kind) => {
      const initial = createOpenCodeThreadState("ses_1");
      const state =
        kind === "permission"
          ? reduceOpenCodeThreadState(initial, {
              type: "permission.asked",
              request: {
                id: "perm_1",
                sessionId: "ses_1",
                permission: "fs.write",
                patterns: [],
                metadata: {},
                always: [],
                askedAt: 1,
                raw: {
                  id: "perm_1",
                  sessionID: "ses_1",
                  permission: "fs.write",
                  patterns: [],
                  metadata: {},
                  always: [],
                },
              } satisfies OpenCodePermissionRequest,
            })
          : reduceOpenCodeThreadState(initial, {
              type: "question.asked",
              request: {
                id: "q_1",
                sessionID: "ses_1",
                questions: [],
                askedAt: 1,
              } satisfies OpenCodeQuestionRequest,
            });

      const reconciled =
        kind === "permission"
          ? reduceOpenCodeThreadStateInternal(state, {
              type: "permissions.reconciled",
              pending: { ...state.interactions.permissions.pending },
            })
          : reduceOpenCodeThreadStateInternal(state, {
              type: "questions.reconciled",
              pending: { ...state.interactions.questions.pending },
            });

      expect(reconciled).toBe(state);
    },
  );

  const queueUserMessage = () => {
    const initial = createOpenCodeThreadState("ses_1");
    const pending: PendingUserMessage = {
      clientId: "local_1",
      sessionId: "ses_1",
      createdAt: 1000,
      parentId: null,
      sourceId: null,
      runConfig: undefined,
      contentText: "hello world",
      parts: [{ type: "text", text: "hello world" }],
      status: "pending",
    };

    const queued = reduceOpenCodeThreadState(initial, {
      type: "local.message.queued",
      pending,
    });
    return { pending, queued };
  };

  it("keeps sessionStatus as server truth across run start and send failure", () => {
    const { queued } = queueUserMessage();
    const started = reduceOpenCodeThreadState(queued, {
      type: "run.started",
    });
    expect(started.runState).toEqual({ type: "streaming" });
    expect(started.sessionStatus).toBeNull();

    const failed = reduceOpenCodeThreadState(started, {
      type: "local.message.failed",
      clientId: "local_1",
      error: new Error("network down"),
    });

    expect(failed.runState).toEqual({
      type: "error",
      error: new Error("network down"),
    });
    expect(failed.sessionStatus).toBeNull();
  });

  it.each([
    ["in send order", ["local_1", "local_2"]],
    ["in reverse order", ["local_2", "local_1"]],
  ] as const)(
    "never writes sessionStatus across overlapping sends failing %s",
    (_label, failureOrder) => {
      const makePending = (
        clientId: string,
        createdAt: number,
      ): PendingUserMessage => ({
        clientId,
        sessionId: "ses_1",
        createdAt,
        parentId: null,
        sourceId: null,
        runConfig: undefined,
        contentText: `prompt ${clientId}`,
        parts: [{ type: "text", text: `prompt ${clientId}` }],
        status: "pending",
      });

      let state = createOpenCodeThreadState("ses_1");
      state = reduceOpenCodeThreadState(state, {
        type: "local.message.queued",
        pending: makePending("local_1", 1000),
      });
      state = reduceOpenCodeThreadState(state, { type: "run.started" });
      state = reduceOpenCodeThreadState(state, {
        type: "local.message.queued",
        pending: makePending("local_2", 2000),
      });
      state = reduceOpenCodeThreadState(state, { type: "run.started" });
      expect(state.sessionStatus).toBeNull();

      for (const clientId of failureOrder) {
        state = reduceOpenCodeThreadState(state, {
          type: "local.message.failed",
          clientId,
          error: new Error("network down"),
        });
      }

      expect(state.sessionStatus).toBeNull();
      expect(state.runState).toEqual({
        type: "error",
        error: new Error("network down"),
      });
      expect(state.pendingUserMessages["local_1"]?.status).toBe("failed");
      expect(state.pendingUserMessages["local_2"]?.status).toBe("failed");
    },
  );

  it("keeps a server-confirmed busy when a later prompt fails to send", () => {
    const initial = createOpenCodeThreadState("ses_1");
    const serverBusy = reduceOpenCodeThreadState(initial, {
      type: "session.status",
      status: { type: "busy" } as never,
    });

    const pending: PendingUserMessage = {
      clientId: "local_2",
      sessionId: "ses_1",
      createdAt: 2000,
      parentId: null,
      sourceId: null,
      runConfig: undefined,
      contentText: "second prompt",
      parts: [{ type: "text", text: "second prompt" }],
      status: "pending",
    };
    const queued = reduceOpenCodeThreadState(serverBusy, {
      type: "local.message.queued",
      pending,
    });
    const started = reduceOpenCodeThreadState(queued, {
      type: "run.started",
    });

    const failed = reduceOpenCodeThreadState(started, {
      type: "local.message.failed",
      clientId: "local_2",
      error: new Error("network down"),
    });

    expect(failed.sessionStatus).toEqual({ type: "busy" });
  });

  it("keeps a server-reported retry across run start and send failure", () => {
    const initial = createOpenCodeThreadState("ses_1");
    const retrying = reduceOpenCodeThreadState(initial, {
      type: "session.status",
      status: { type: "retry" } as never,
    });

    const pending: PendingUserMessage = {
      clientId: "local_1",
      sessionId: "ses_1",
      createdAt: 1000,
      parentId: null,
      sourceId: null,
      runConfig: undefined,
      contentText: "hello world",
      parts: [{ type: "text", text: "hello world" }],
      status: "pending",
    };
    const queued = reduceOpenCodeThreadState(retrying, {
      type: "local.message.queued",
      pending,
    });
    const started = reduceOpenCodeThreadState(queued, {
      type: "run.started",
    });
    expect(started.sessionStatus).toEqual({ type: "retry" });

    const failed = reduceOpenCodeThreadState(started, {
      type: "local.message.failed",
      clientId: "local_1",
      error: new Error("network down"),
    });

    expect(failed.sessionStatus).toEqual({ type: "retry" });
  });

  it("reconciles a pending user message with loaded history", () => {
    const { pending, queued } = queueUserMessage();

    const history = reduceOpenCodeThreadState(queued, {
      type: "history.loaded",
      session: null,
      messages: [
        {
          info: {
            id: "msg_1",
            role: "user",
            sessionID: "ses_1",
            time: { created: 1000 },
          },
          parts: [],
        } as unknown as MessageWithParts,
      ],
    });

    expect(Object.keys(history.pendingUserMessages)).toHaveLength(0);
    expect(history.messageOrder).toEqual(["msg_1"]);
    expect(history.messagesById.msg_1?.shadowParts).toEqual(pending.parts);

    // A second refresh while the server still has no parts: the pending copy
    // was already reconciled away, so nothing but the retained shadow keeps
    // the typed text on screen.
    const refreshed = reduceOpenCodeThreadState(history, {
      type: "history.loaded",
      session: null,
      messages: [
        {
          info: {
            id: "msg_1",
            role: "user",
            sessionID: "ses_1",
            time: { created: 1000 },
          },
          parts: [],
        } as unknown as MessageWithParts,
      ],
    });

    expect(refreshed.messagesById.msg_1?.shadowParts).toEqual(pending.parts);

    // Once the server returns the real parts, the shadow is dropped.
    const settled = reduceOpenCodeThreadState(refreshed, {
      type: "history.loaded",
      session: null,
      messages: [
        {
          info: {
            id: "msg_1",
            role: "user",
            sessionID: "ses_1",
            time: { created: 1000 },
          },
          parts: [{ id: "prt_1", type: "text", text: "hello world" }],
        } as unknown as MessageWithParts,
      ],
    });

    expect(settled.messagesById.msg_1?.shadowParts).toBeUndefined();
  });

  it("reconciles a file message with generated text and preserves a failed text duplicate", () => {
    const initial = createOpenCodeThreadState("ses_1");
    const fileData = "data:text/plain;base64,cmVtZW1iZXIgdGhlIG1pbGs=";
    const pending: PendingUserMessage = {
      clientId: "local_1",
      sessionId: "ses_1",
      createdAt: 1000,
      parentId: null,
      sourceId: null,
      runConfig: undefined,
      contentText: "what does this say?\nnotes.txt",
      parts: [
        { type: "text", text: "what does this say?" },
        {
          type: "file",
          filename: "notes.txt",
          mimeType: "text/plain",
          data: fileData,
        },
      ],
      status: "pending",
    };
    const failedDuplicate: PendingUserMessage = {
      ...pending,
      clientId: "local_2",
      contentText: "what does this say?",
      parts: [{ type: "text", text: "what does this say?" }],
    };
    let state = reduceOpenCodeThreadState(initial, {
      type: "local.message.queued",
      pending,
    });
    state = reduceOpenCodeThreadState(state, {
      type: "local.message.queued",
      pending: failedDuplicate,
    });
    const error = new Error("network down");
    state = reduceOpenCodeThreadState(state, {
      type: "local.message.failed",
      clientId: failedDuplicate.clientId,
      error,
    });

    const history = reduceOpenCodeThreadState(state, {
      type: "history.loaded",
      session: null,
      messages: [
        {
          info: {
            id: "msg_1",
            role: "user",
            sessionID: "ses_1",
            time: { created: 1000 },
          },
          parts: [
            { id: "prt_text", type: "text", text: "what does this say?" },
            {
              id: "prt_file",
              type: "file",
              filename: "notes.txt",
              mime: "text/plain",
              url: fileData,
            },
            {
              id: "prt_generated",
              type: "text",
              text: "remember the milk",
              synthetic: true,
            },
          ],
        } as unknown as MessageWithParts,
      ],
    });

    expect(history.messageOrder).toEqual(["msg_1"]);
    expect(Object.keys(history.pendingUserMessages)).toEqual(["local_2"]);
    expect(history.pendingUserMessages.local_2).toMatchObject({
      status: "failed",
      error,
    });
  });

  it("includes user-authored synthetic comments in history matching", () => {
    const pending: PendingUserMessage = {
      clientId: "local_1",
      sessionId: "ses_1",
      createdAt: 1000,
      parentId: null,
      sourceId: null,
      runConfig: undefined,
      contentText: "review this change",
      parts: [{ type: "text", text: "review this change" }],
      status: "pending",
    };
    const queued = reduceOpenCodeThreadState(
      createOpenCodeThreadState("ses_1"),
      { type: "local.message.queued", pending },
    );

    const history = reduceOpenCodeThreadState(queued, {
      type: "history.loaded",
      session: null,
      messages: [
        {
          info: {
            id: "msg_1",
            role: "user",
            sessionID: "ses_1",
            time: { created: 1000 },
          },
          parts: [
            {
              id: "prt_comment",
              type: "text",
              text: "review this change",
              synthetic: true,
              metadata: {
                opencodeComment: {
                  path: "src/example.ts",
                  comment: "review this change",
                },
              },
            },
          ],
        } as unknown as MessageWithParts,
      ],
    });

    expect(Object.keys(history.pendingUserMessages)).toHaveLength(0);
  });

  it("does not retain shadow parts on assistant messages", () => {
    const initial: OpenCodeThreadState = {
      ...createOpenCodeThreadState("ses_1"),
      messagesById: {
        msg_1: {
          id: "msg_1",
          info: {
            id: "msg_1",
            role: "assistant",
            sessionID: "ses_1",
            time: { created: 1000 },
          } as unknown as Message,
          parts: [],
          shadowParts: [{ type: "text", text: "stale" }],
        },
      },
    };

    const history = reduceOpenCodeThreadState(initial, {
      type: "history.loaded",
      session: null,
      messages: [
        {
          info: {
            id: "msg_1",
            role: "assistant",
            sessionID: "ses_1",
            time: { created: 1000 },
          },
          parts: [],
        } as unknown as MessageWithParts,
      ],
    });

    expect(history.messagesById.msg_1?.shadowParts).toBeUndefined();
  });

  it("reconciles a pending copy whose unsendable parts never reached the wire", () => {
    const initial = createOpenCodeThreadState("ses_1");
    const parts: readonly ThreadUserMessagePart[] = [
      { type: "text", text: "hello" },
      { type: "audio", audio: { data: "QUJD", format: "mp3" } },
      { type: "data", name: "custom", data: { foo: "bar" } },
    ];
    const pending: PendingUserMessage = {
      clientId: "local_1",
      sessionId: "ses_1",
      createdAt: 1000,
      parentId: null,
      sourceId: null,
      runConfig: undefined,
      contentText: serializeOpenCodeParts(parts).trim(),
      parts,
      status: "pending",
    };

    const queued = reduceOpenCodeThreadState(initial, {
      type: "local.message.queued",
      pending,
    });
    const history = reduceOpenCodeThreadState(queued, {
      type: "history.loaded",
      session: null,
      messages: [
        {
          info: {
            id: "msg_1",
            role: "user",
            sessionID: "ses_1",
            time: { created: 1000 },
          },
          parts: [{ type: "text", text: "hello" }],
        } as unknown as MessageWithParts,
      ],
    });

    expect(Object.keys(history.pendingUserMessages)).toHaveLength(0);
    expect(history.messageOrder).toEqual(["msg_1"]);
  });

  it("reconciles a filename-less inline file after its media type is rewritten", () => {
    const initial = createOpenCodeThreadState("ses_1");
    const pending: PendingUserMessage = {
      clientId: "local_1",
      sessionId: "ses_1",
      createdAt: 1000,
      parentId: null,
      sourceId: null,
      runConfig: undefined,
      // deliberately the un-rewritten payload, as a copy created before this
      // fix would hold. it cannot match the server url, which forces the match
      // through `partTextFingerprint`, the arm under test.
      contentText: "data:image/jpeg;base64,QUJD",
      parts: [
        {
          type: "file",
          data: "data:image/jpeg;base64,QUJD",
          mimeType: "image/png",
        },
      ],
      status: "pending",
    };

    const queued = reduceOpenCodeThreadState(initial, {
      type: "local.message.queued",
      pending,
    });
    const history = reduceOpenCodeThreadState(queued, {
      type: "history.loaded",
      session: null,
      messages: [
        {
          info: {
            id: "msg_1",
            role: "user",
            sessionID: "ses_1",
            time: { created: 1000 },
          },
          parts: [
            {
              type: "file",
              url: "data:image/png;base64,QUJD",
            },
          ],
        } as unknown as MessageWithParts,
      ],
    });

    expect(Object.keys(history.pendingUserMessages)).toHaveLength(0);
    expect(history.messageOrder).toEqual(["msg_1"]);
  });

  it("loads history containing a file part that carries no url", () => {
    const initial = createOpenCodeThreadState("ses_1");

    const history = reduceOpenCodeThreadState(initial, {
      type: "history.loaded",
      session: null,
      messages: [
        {
          info: {
            id: "msg_1",
            role: "user",
            sessionID: "ses_1",
            time: { created: 1000 },
          },
          parts: [{ type: "file" }],
        } as unknown as MessageWithParts,
      ],
    });

    expect(history.messageOrder).toEqual(["msg_1"]);
  });

  it("loads a history message whose ID is __proto__", () => {
    const initial = createOpenCodeThreadState("ses_1");

    const history = reduceOpenCodeThreadState(initial, {
      type: "history.loaded",
      session: null,
      messages: [
        {
          info: {
            id: "__proto__",
            role: "assistant",
            sessionID: "ses_1",
            time: { created: 1000 },
          },
          parts: [],
        } as unknown as MessageWithParts,
      ],
    });

    expect(history.messageOrder).toEqual(["__proto__"]);
    expect(Object.hasOwn(history.messagesById, "__proto__")).toBe(true);
    expect(history.messagesById["__proto__"]?.id).toBe("__proto__");
  });

  it.each(["__proto__", "constructor", "toString"])(
    "adds a streamed message whose ID is %s",
    (messageId) => {
      const initial = createOpenCodeThreadState("ses_1");
      const withExisting = reduceOpenCodeThreadState(initial, {
        type: "message.updated",
        info: {
          id: "msg_existing",
          role: "assistant",
          sessionID: "ses_1",
          time: { created: 1000 },
        } as never,
      });

      const updated = reduceOpenCodeThreadState(withExisting, {
        type: "message.updated",
        info: {
          id: messageId,
          role: "assistant",
          sessionID: "ses_1",
          time: { created: 1001 },
        } as never,
      });

      expect(updated.messageOrder).toEqual(["msg_existing", messageId]);
      expect(Object.hasOwn(updated.messagesById, messageId)).toBe(true);
      expect(updated.messagesById[messageId]?.id).toBe(messageId);
    },
  );

  it("adds assistant parts without losing message order", () => {
    const initial = createOpenCodeThreadState("ses_1");

    const withMessage = reduceOpenCodeThreadState(initial, {
      type: "message.updated",
      info: {
        id: "msg_assistant",
        role: "assistant",
        sessionID: "ses_1",
        time: { created: 1001 },
      } as never,
    });

    const withPart = reduceOpenCodeThreadState(withMessage, {
      type: "part.updated",
      messageId: "msg_assistant",
      part: {
        id: "prt_1",
        type: "text",
        text: "Hello",
        sessionID: "ses_1",
        messageID: "msg_assistant",
      } as never,
    });

    expect(withPart.messageOrder).toEqual(["msg_assistant"]);
    expect(withPart.messagesById.msg_assistant?.parts).toHaveLength(1);
  });

  it("reconciles a pending user message with a streamed message update", () => {
    const initial = createOpenCodeThreadState("ses_1");
    const pending: PendingUserMessage = {
      clientId: "local_1",
      sessionId: "ses_1",
      createdAt: 1000,
      parentId: "msg_parent",
      sourceId: null,
      runConfig: undefined,
      contentText: "hello world",
      parts: [{ type: "text", text: "hello world" }],
      status: "pending",
    };

    const queued = reduceOpenCodeThreadState(initial, {
      type: "local.message.queued",
      pending,
    });

    const updated = reduceOpenCodeThreadState(queued, {
      type: "message.updated",
      info: {
        id: "msg_1",
        role: "user",
        parentID: "msg_parent",
        sessionID: "ses_1",
        time: { created: 1000 },
      } as never,
    });

    expect(Object.keys(updated.pendingUserMessages)).toHaveLength(0);
    expect(updated.messageOrder).toEqual(["msg_1"]);
    expect(updated.messagesById.msg_1?.shadowParts).toEqual(pending.parts);
  });

  it("tracks session status and applies text deltas", () => {
    const initial = createOpenCodeThreadState("ses_1");

    const withStatus = reduceOpenCodeThreadState(initial, {
      type: "session.status",
      status: { type: "busy" },
    });

    const withMessage = reduceOpenCodeThreadState(withStatus, {
      type: "message.updated",
      info: {
        id: "msg_assistant",
        role: "assistant",
        sessionID: "ses_1",
        time: { created: 1001 },
      } as never,
    });

    const withPart = reduceOpenCodeThreadState(withMessage, {
      type: "part.updated",
      messageId: "msg_assistant",
      part: {
        id: "prt_1",
        type: "text",
        text: "Hello",
        sessionID: "ses_1",
        messageID: "msg_assistant",
      } as never,
    });

    const withDelta = reduceOpenCodeThreadState(withPart, {
      type: "part.delta",
      messageId: "msg_assistant",
      partId: "prt_1",
      field: "text",
      delta: " world",
    });

    expect(withDelta.sessionStatus).toEqual({ type: "busy" });
    expect(withDelta.runState.type).toBe("streaming");
    expect(withDelta.messagesById.msg_assistant?.parts).toMatchObject([
      { type: "text", text: "Hello world" },
    ]);
  });

  it.each([
    ["cancel", "run.cancelling", "cancelling"],
    ["revert", "run.reverting", "reverting"],
  ] as const)(
    "keeps the transient %s state when a part update still arrives",
    (_label, transient, expected) => {
      let state = createOpenCodeThreadState("ses_1");
      state = reduceOpenCodeThreadState(state, {
        type: "session.status",
        status: { type: "busy" },
      });
      state = reduceOpenCodeThreadState(state, {
        type: "message.updated",
        info: {
          id: "msg_assistant",
          role: "assistant",
          sessionID: "ses_1",
          time: { created: 1001 },
        } as never,
      });
      state = reduceOpenCodeThreadState(state, {
        type: "part.updated",
        messageId: "msg_assistant",
        part: {
          id: "prt_1",
          type: "text",
          text: "Hello",
          sessionID: "ses_1",
          messageID: "msg_assistant",
        } as never,
      });
      state = reduceOpenCodeThreadState(state, { type: transient });

      const afterDelta = reduceOpenCodeThreadState(state, {
        type: "part.delta",
        messageId: "msg_assistant",
        partId: "prt_1",
        field: "text",
        delta: " world",
      });
      expect(afterDelta.messagesById.msg_assistant?.parts).toMatchObject([
        { id: "prt_1", text: "Hello world" },
      ]);
      expect(afterDelta.runState.type).toBe(expected);

      const afterPart = reduceOpenCodeThreadState(state, {
        type: "part.updated",
        messageId: "msg_assistant",
        part: {
          id: "prt_2",
          type: "text",
          text: "Hi",
          sessionID: "ses_1",
          messageID: "msg_assistant",
        } as never,
      });
      expect(afterPart.messagesById.msg_assistant?.parts).toHaveLength(2);
      expect(afterPart.runState.type).toBe(expected);
    },
  );

  it("ignores part removals for unknown messages", () => {
    const initial = createOpenCodeThreadState("ses_1");

    const updated = reduceOpenCodeThreadState(initial, {
      type: "part.removed",
      messageId: "missing_message",
      partId: "missing_part",
    });

    expect(updated).toBe(initial);
  });

  it("stores pending questions separately from permissions", () => {
    const initial = createOpenCodeThreadState("ses_1");

    const withQuestion = reduceOpenCodeThreadState(initial, {
      type: "question.asked",
      request: {
        id: "question_1",
        sessionID: "ses_1",
        questions: [
          {
            header: "Confirm",
            question: "Should I continue?",
            options: [
              { label: "Yes", description: "Continue the task." },
              { label: "No", description: "Stop here." },
            ],
          },
        ],
        askedAt: 1000,
      } as never,
    });

    expect(
      withQuestion.interactions.questions.pending.question_1?.questions[0]
        ?.header,
    ).toBe("Confirm");
    expect(
      Object.keys(withQuestion.interactions.permissions.pending),
    ).toHaveLength(0);
  });

  it("retains request details for resolved questions and permissions", () => {
    const initial = createOpenCodeThreadState("ses_1");

    const withPermission = reduceOpenCodeThreadState(initial, {
      type: "permission.asked",
      request: {
        id: "permission_1",
        sessionId: "ses_1",
        permission: "bash",
        patterns: [],
        metadata: {},
        always: [],
        askedAt: 1000,
        raw: {} as never,
        tool: {
          messageID: "msg_1",
          callID: "call_1",
        },
      },
    });

    const resolvedPermission = reduceOpenCodeThreadState(withPermission, {
      type: "permission.replied",
      permissionId: "permission_1",
      reply: "once",
    });

    expect(
      resolvedPermission.interactions.permissions.resolved.permission_1?.request
        .tool?.callID,
    ).toBe("call_1");

    const withQuestion = reduceOpenCodeThreadState(initial, {
      type: "question.asked",
      request: {
        id: "question_1",
        sessionID: "ses_1",
        questions: [
          {
            header: "Confirm",
            question: "Should I continue?",
            options: [],
          },
        ],
        askedAt: 1000,
        tool: {
          messageID: "msg_1",
          callID: "call_2",
        },
      } as never,
    });

    const answeredQuestion = reduceOpenCodeThreadState(withQuestion, {
      type: "question.replied",
      questionId: "question_1",
      answers: [["Yes"]],
    });

    expect(
      answeredQuestion.interactions.questions.answered.question_1?.request.tool
        ?.callID,
    ).toBe("call_2");
  });

  it.each(["constructor", "toString", "__proto__"])(
    "handles the prototype-named interaction id %s",
    (id) => {
      const initial = createOpenCodeThreadState("ses_1");
      const withPermission = reduceOpenCodeThreadState(initial, {
        type: "permission.asked",
        request: {
          id,
          sessionId: "ses_1",
          permission: "bash",
          patterns: [],
          metadata: {},
          always: [],
          askedAt: 1000,
          raw: {} as never,
        },
      });

      expect(withPermission.interactions.permissions.pending[id]?.id).toBe(id);

      const resolved = reduceOpenCodeThreadState(withPermission, {
        type: "permission.replied",
        permissionId: id,
        reply: "once",
      });

      expect(Object.hasOwn(resolved.interactions.permissions.pending, id)).toBe(
        false,
      );
      expect(resolved.interactions.permissions.resolved[id]?.request.id).toBe(
        id,
      );

      const withQuestion = reduceOpenCodeThreadState(initial, {
        type: "question.asked",
        request: {
          id,
          sessionID: "ses_1",
          questions: [],
          askedAt: 1000,
        } as never,
      });
      const answered = reduceOpenCodeThreadState(withQuestion, {
        type: "question.replied",
        questionId: id,
        answers: [],
      });

      expect(Object.hasOwn(answered.interactions.questions.pending, id)).toBe(
        false,
      );
      expect(answered.interactions.questions.answered[id]?.request.id).toBe(id);

      const rejected = reduceOpenCodeThreadState(withQuestion, {
        type: "question.rejected",
        questionId: id,
      });

      expect(Object.hasOwn(rejected.interactions.questions.pending, id)).toBe(
        false,
      );
      expect(rejected.interactions.questions.rejected[id]?.request.id).toBe(id);
    },
  );

  it.each(["constructor", "toString", "__proto__"])(
    "ignores a reply for the unknown prototype-named id %s",
    (id) => {
      const initial = createOpenCodeThreadState("ses_1");
      const permission = reduceOpenCodeThreadState(initial, {
        type: "permission.replied",
        permissionId: id,
        reply: "once",
      });
      const answered = reduceOpenCodeThreadState(initial, {
        type: "question.replied",
        questionId: id,
        answers: [],
      });
      const rejected = reduceOpenCodeThreadState(initial, {
        type: "question.rejected",
        questionId: id,
      });

      expect(permission).toBe(initial);
      expect(answered).toBe(initial);
      expect(rejected).toBe(initial);
      expect(Object.keys(initial.interactions.permissions.resolved)).toEqual(
        [],
      );
      expect(Object.keys(initial.interactions.questions.answered)).toEqual([]);
      expect(Object.keys(initial.interactions.questions.rejected)).toEqual([]);
      expect(
        Object.getPrototypeOf(initial.interactions.permissions.resolved),
      ).toBe(null);
      expect(
        Object.getPrototypeOf(initial.interactions.questions.answered),
      ).toBe(null);
      expect(
        Object.getPrototypeOf(initial.interactions.questions.rejected),
      ).toBe(null);
    },
  );
});
