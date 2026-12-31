import { describe, it, expect, onTestFinished, vi } from "vitest";
import {
  projectOpenCodeThreadMessages,
  projectOpenCodeThreadRepository,
} from "./openCodeMessageProjection";
import { OpenCodeThreadController } from "./OpenCodeThreadController";
import {
  OpenCodeEventSource,
  STREAM_RECONNECTED_EVENT_TYPE,
} from "./OpenCodeEventSource";
import { rejectWhenThrowing } from "./testUtils";
import type { AppendMessage } from "@assistant-ui/react";
import type {
  OpenCodeServerEvent,
  PermissionRequest,
  QuestionRequest,
} from "./types";

const getOpenCodeTaskSessionIdSpy = vi.hoisted(() => vi.fn());

vi.mock("./openCodeTaskSession", async (importOriginal) => {
  const original =
    await importOriginal<typeof import("./openCodeTaskSession")>();

  return {
    ...original,
    getOpenCodeTaskSessionId: (
      part: Parameters<typeof original.getOpenCodeTaskSessionId>[0],
    ) => {
      getOpenCodeTaskSessionIdSpy(part);
      return original.getOpenCodeTaskSessionId(part);
    },
  };
});

const waitFor = (assertion: () => void) =>
  vi.waitFor(assertion, { interval: 10 });

const createDeferred = <T>() => {
  let resolve!: (value: T) => void;
  let reject!: (error: unknown) => void;

  const promise = new Promise<T>((res, rej) => {
    resolve = res;
    reject = rej;
  });

  return { promise, resolve, reject };
};

const createPermissionRequest = (
  overrides: Partial<PermissionRequest> = {},
): PermissionRequest => ({
  id: "perm_1",
  sessionID: "ses_1",
  permission: "fs.write",
  patterns: [],
  metadata: {},
  always: [],
  ...overrides,
});

const createPermissionAskedEvent = (): OpenCodeServerEvent => ({
  type: "permission.asked",
  sessionId: "ses_1",
  properties: createPermissionRequest(),
  raw: {},
});

const createQuestionRequest = (
  overrides: Partial<QuestionRequest> = {},
): QuestionRequest => ({
  id: "q_1",
  sessionID: "ses_1",
  questions: [],
  ...overrides,
});

const createUserMessage = (text: string): AppendMessage => ({
  role: "user",
  parentId: null,
  sourceId: null,
  content: [{ type: "text", text }],
  attachments: [],
  metadata: { custom: {} },
  runConfig: {},
  createdAt: new Date(),
});

const createEventSource = () => {
  const listeners = new Set<(event: OpenCodeServerEvent) => void>();
  const unsubscribe = vi.fn();

  return {
    emit(event: OpenCodeServerEvent) {
      for (const listener of listeners) listener(event);
    },
    subscribe: vi.fn((nextListener: (event: OpenCodeServerEvent) => void) => {
      listeners.add(nextListener);
      return () => {
        listeners.delete(nextListener);
        unsubscribe();
      };
    }),
    unsubscribe,
  };
};

const createTaskMessage = (
  sessionID: string,
  messageID: string,
  children: readonly string[],
) => ({
  info: {
    id: messageID,
    role: "assistant",
    sessionID,
    parentID: `${messageID}-parent`,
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
  },
  parts: children.map((childSessionID, index) => ({
    id: `${messageID}-task-${index}`,
    callID: `${messageID}-call-${index}`,
    sessionID,
    messageID,
    type: "tool",
    tool: "task",
    state: {
      status: "completed",
      input: { description: `Task ${index}` },
      output: "Done",
      title: `Task ${index}`,
      metadata: { sessionId: childSessionID },
      time: { start: 1, end: 2 },
    },
  })),
});

const streamReconnected: OpenCodeServerEvent = {
  type: STREAM_RECONNECTED_EVENT_TYPE,
  sessionId: undefined,
  raw: undefined,
  properties: {},
};

const serverConnected: OpenCodeServerEvent = {
  type: "server.connected",
  sessionId: undefined,
  raw: {},
  properties: {},
};

const createReconnectClient = ({
  get = vi
    .fn()
    .mockResolvedValue({ data: { id: "ses_1", title: "t", time: {} } }),
  messages = vi.fn().mockResolvedValue({ data: [] }),
  status = vi.fn().mockResolvedValue({ data: {} }),
  permissions = vi.fn().mockResolvedValue({ data: [] }),
  questions = vi.fn().mockResolvedValue({ data: [] }),
} = {}) => ({
  session: {
    get,
    messages,
    status,
  },
  permission: { list: permissions },
  question: { list: questions },
});

const createSessionClient = (
  messages: (params: { sessionID: string }) => Promise<unknown>,
) => ({
  session: {
    get: vi.fn(({ sessionID }: { sessionID: string }) =>
      Promise.resolve({
        data: { id: sessionID, title: sessionID, time: {} },
      }),
    ),
    messages,
  },
});

describe("OpenCodeThreadController", () => {
  it.each([
    {
      label: "wraps a bare base64 file payload",
      data: "JVBERi0xLjQ=",
      mimeType: "application/pdf",
      mime: "application/pdf",
      url: "data:application/pdf;base64,JVBERi0xLjQ=",
    },
    {
      label: "forwards a data url untouched",
      data: "data:application/pdf;base64,JVBERi0xLjQ=",
      mimeType: "application/pdf",
      mime: "application/pdf",
      url: "data:application/pdf;base64,JVBERi0xLjQ=",
    },
    {
      label: "forwards an http source untouched",
      data: "https://cdn.example.com/a.pdf",
      mimeType: "application/pdf",
      mime: "application/pdf",
      url: "https://cdn.example.com/a.pdf",
    },
    {
      label: "types a media-less base64 data url",
      data: "data:;base64,AA==",
      mimeType: "",
      mime: "application/octet-stream",
      url: "data:application/octet-stream;base64,AA==",
    },
  ])(
    "$label into a parsable file part url",
    async ({ data, mimeType, mime, url }) => {
      const client = {
        session: { promptAsync: vi.fn().mockResolvedValue({}) },
      };
      const controller = new OpenCodeThreadController(
        client as never,
        () => ({ subscribe: () => () => {} }),
        "ses_1",
      );

      await controller.stageMessage(
        {
          role: "user",
          parentId: null,
          sourceId: null,
          content: [
            {
              type: "file",
              data,
              mimeType,
              filename: "file.bin",
            },
          ],
          attachments: [],
          metadata: { custom: {} },
          runConfig: {},
          createdAt: new Date(),
        } as never,
        { model: { providerID: "anthropic", modelID: "claude" } },
      );

      const pendingId = Object.keys(
        controller.getState().pendingUserMessages,
      )[0]!;
      await controller.sendStagedMessage(`local:${pendingId}`);

      const sent = client.session.promptAsync.mock.calls[0]![0] as {
        parts: Array<Record<string, unknown>>;
      };
      const filePart = sent.parts.find((part) => part["type"] === "file");
      expect(filePart).toMatchObject({ mime, url });
      expect(() => new URL(String(filePart!["url"]))).not.toThrow();
    },
  );

  it.each([
    {
      label: "data url image keeps its declared type",
      image: "data:image/jpeg;base64,QUJD",
      mime: "image/jpeg",
      url: "data:image/jpeg;base64,QUJD",
    },
    {
      label: "bare base64 image is wrapped with the fallback type",
      image: "QUJD",
      mime: "image/png",
      url: "data:image/png;base64,QUJD",
    },
    {
      label: "http image source is forwarded",
      image: "https://cdn.example.com/a.png",
      mime: "image/png",
      url: "https://cdn.example.com/a.png",
    },
  ])(
    "sends an image part as a file part: $label",
    async ({ image, mime, url }) => {
      const client = {
        session: { promptAsync: vi.fn().mockResolvedValue({}) },
      };
      const controller = new OpenCodeThreadController(
        client as never,
        () => ({ subscribe: () => () => {} }),
        "ses_1",
      );

      await controller.stageMessage(
        {
          role: "user",
          parentId: null,
          sourceId: null,
          content: [{ type: "image", image }],
          attachments: [],
          metadata: { custom: {} },
          runConfig: {},
          createdAt: new Date(),
        } as never,
        { model: { providerID: "anthropic", modelID: "claude" } },
      );

      const pendingId = Object.keys(
        controller.getState().pendingUserMessages,
      )[0]!;
      await controller.sendStagedMessage(`local:${pendingId}`);

      const sent = client.session.promptAsync.mock.calls[0]![0] as {
        parts: Array<Record<string, unknown>>;
      };
      const imagePart = sent.parts.find((part) => part["type"] === "file");
      expect(imagePart).toMatchObject({ type: "file", mime, url });
      expect(sent.parts.some((part) => part["type"] === "image")).toBe(false);
      expect(() => new URL(String(imagePart!["url"]))).not.toThrow();
    },
  );

  it.each([
    { label: "jpeg", image: "/9j/4AAQSkZJRg==", mime: "image/jpeg" },
    { label: "png", image: "iVBORw0KGgoAAAANSUhEUg==", mime: "image/png" },
    { label: "gif", image: "R0lGODlhAQABAA==", mime: "image/gif" },
    { label: "webp", image: "UklGRiIAAABXRUJQVlA4", mime: "image/webp" },
  ])("sniffs a bare base64 $label image", async ({ image, mime }) => {
    const client = {
      session: { promptAsync: vi.fn().mockResolvedValue({}) },
    };
    const controller = new OpenCodeThreadController(
      client as never,
      () => ({ subscribe: () => () => {} }),
      "ses_1",
    );

    await controller.stageMessage(
      {
        role: "user",
        parentId: null,
        sourceId: null,
        content: [{ type: "image", image }],
        attachments: [],
        metadata: { custom: {} },
        runConfig: {},
        createdAt: new Date(),
      } as never,
      { model: { providerID: "anthropic", modelID: "claude" } },
    );

    const pendingId = Object.keys(
      controller.getState().pendingUserMessages,
    )[0]!;
    await controller.sendStagedMessage(`local:${pendingId}`);

    const sent = client.session.promptAsync.mock.calls[0]![0] as {
      parts: Array<Record<string, unknown>>;
    };
    expect(sent.parts.find((part) => part["type"] === "file")).toMatchObject({
      mime,
      url: `data:${mime};base64,${image}`,
    });
  });

  const createAttachmentController = () => {
    const client = {
      session: { promptAsync: vi.fn().mockResolvedValue({}) },
    };
    const controller = new OpenCodeThreadController(
      client as never,
      () => ({ subscribe: () => () => {} }),
      "ses_1",
    );
    return { client, controller };
  };

  it("re-envelopes a file payload so the declared mime wins", async () => {
    const { client, controller } = createAttachmentController();

    await controller.stageMessage(
      {
        role: "user",
        parentId: null,
        sourceId: null,
        content: [
          {
            type: "file",
            data: "data:application/octet-stream;base64,QUJD",
            mimeType: "application/pdf",
          },
        ],
        attachments: [],
        metadata: { custom: {} },
        runConfig: {},
        createdAt: new Date(),
      } as never,
      { model: { providerID: "anthropic", modelID: "claude" } },
    );

    const pendingId = Object.keys(
      controller.getState().pendingUserMessages,
    )[0]!;
    await controller.sendStagedMessage(`local:${pendingId}`);

    const sent = client.session.promptAsync.mock.calls[0]![0] as {
      parts: Array<Record<string, unknown>>;
    };
    expect(sent.parts.find((part) => part["type"] === "file")).toMatchObject({
      mime: "application/pdf",
      url: "data:application/pdf;base64,QUJD",
    });
  });

  it("names the pending message from the attachment rather than its payload", async () => {
    const { controller } = createAttachmentController();

    await controller.stageMessage(
      {
        role: "user",
        parentId: null,
        sourceId: null,
        content: [],
        attachments: [
          {
            id: "a-1",
            type: "image",
            name: "photo.webp",
            contentType: "image/webp",
            status: { type: "complete" },
            content: [{ type: "image", image: "QUJD" }],
          },
        ],
        metadata: { custom: {} },
        runConfig: {},
        createdAt: new Date(),
      } as never,
      { model: { providerID: "anthropic", modelID: "claude" } },
    );

    const pending = Object.values(
      controller.getState().pendingUserMessages,
    )[0]!;
    expect(pending.contentText).toBe("photo.webp");
  });

  it("uses the attachment name and content type its parts do not carry", async () => {
    const { client, controller } = createAttachmentController();

    await controller.stageMessage(
      {
        role: "user",
        parentId: null,
        sourceId: null,
        content: [],
        attachments: [
          {
            id: "a-1",
            type: "image",
            name: "photo.webp",
            contentType: "image/webp",
            status: { type: "complete" },
            content: [{ type: "image", image: "QUJD" }],
          },
          {
            id: "a-2",
            type: "file",
            name: "report.pdf",
            contentType: " application/pdf ",
            status: { type: "complete" },
            content: [
              { type: "file", data: "data:;base64,QUJD", mimeType: " " },
            ],
          },
        ],
        metadata: { custom: {} },
        runConfig: {},
        createdAt: new Date(),
      } as never,
      { model: { providerID: "anthropic", modelID: "claude" } },
    );

    const pendingId = Object.keys(
      controller.getState().pendingUserMessages,
    )[0]!;
    await controller.sendStagedMessage(`local:${pendingId}`);

    const sent = client.session.promptAsync.mock.calls[0]![0] as {
      parts: Array<Record<string, unknown>>;
    };
    expect(sent.parts.find((part) => part["type"] === "file")).toMatchObject({
      mime: "image/webp",
      filename: "photo.webp",
      url: "data:image/webp;base64,QUJD",
    });
    expect(sent.parts).toContainEqual(
      expect.objectContaining({
        type: "file",
        filename: "report.pdf",
        mime: "application/pdf",
        url: "data:application/pdf;base64,QUJD",
      }),
    );
  });

  it("leaves an id reference unwrapped rather than shipping it as base64", async () => {
    const { client, controller } = createAttachmentController();

    await controller.stageMessage(
      {
        role: "user",
        parentId: null,
        sourceId: null,
        content: [
          {
            type: "file",
            data: "file-abc123",
            mimeType: "application/pdf",
            sourceType: "id",
          },
        ],
        attachments: [],
        metadata: { custom: {} },
        runConfig: {},
        createdAt: new Date(),
      } as never,
      { model: { providerID: "anthropic", modelID: "claude" } },
    );

    const pendingId = Object.keys(
      controller.getState().pendingUserMessages,
    )[0]!;
    await controller.sendStagedMessage(`local:${pendingId}`);

    const sent = client.session.promptAsync.mock.calls[0]![0] as {
      parts: Array<Record<string, unknown>>;
    };
    expect(sent.parts.find((part) => part["type"] === "file")).toMatchObject({
      url: "file-abc123",
    });
  });

  it("stages a message locally and sends it later", async () => {
    const client = {
      session: {
        promptAsync: vi.fn().mockResolvedValue({}),
      },
    };
    const controller = new OpenCodeThreadController(
      client as never,
      () => ({ subscribe: () => () => {} }),
      "ses_1",
    );

    await controller.stageMessage(
      {
        role: "user",
        parentId: null,
        sourceId: null,
        content: [{ type: "text", text: "hello" }],
        attachments: [],
        metadata: { custom: {} },
        runConfig: {},
        createdAt: new Date(),
      },
      { model: { providerID: "anthropic", modelID: "claude" } },
    );

    const pendingId = Object.keys(controller.getState().pendingUserMessages)[0];
    expect(pendingId).toBeDefined();
    expect(client.session.promptAsync).not.toHaveBeenCalled();

    await expect(
      controller.sendStagedMessage(`local:${pendingId}`),
    ).resolves.toBe(true);

    expect(client.session.promptAsync).toHaveBeenCalledWith(
      {
        sessionID: "ses_1",
        parts: [{ type: "text", text: "hello" }],
        model: { providerID: "anthropic", modelID: "claude" },
      },
      { throwOnError: true },
    );
    await expect(
      controller.sendStagedMessage(`local:${pendingId}`),
    ).resolves.toBe(false);
  });

  it("keeps a staged message when a sent one with the same text is echoed", async () => {
    const eventSource = createEventSource();
    const client = {
      session: {
        get: vi.fn().mockResolvedValue({ data: { id: "ses_1", time: {} } }),
        messages: vi.fn().mockResolvedValue({ data: [] }),
        promptAsync: vi.fn().mockResolvedValue({}),
      },
    };
    const controller = new OpenCodeThreadController(
      client as never,
      () => eventSource,
      "ses_1",
    );
    controller.subscribe(vi.fn());
    await controller.load();

    const message = {
      role: "user",
      parentId: null,
      sourceId: null,
      content: [{ type: "text", text: "same" }],
      attachments: [],
      metadata: { custom: {} },
      runConfig: {},
      createdAt: new Date(),
    } as never;
    const pendingIds = () =>
      Object.keys(controller.getState().pendingUserMessages);
    const echo = (id: string) => {
      eventSource.emit({
        type: "message.updated",
        sessionId: "ses_1",
        properties: {
          info: {
            id,
            role: "user",
            sessionID: "ses_1",
            time: { created: Date.now() },
          },
        },
        raw: {},
      });
      eventSource.emit({
        type: "message.part.updated",
        sessionId: "ses_1",
        properties: {
          part: {
            id: `prt_${id}`,
            type: "text",
            text: "same",
            sessionID: "ses_1",
            messageID: id,
          },
        },
        raw: {},
      });
    };

    await controller.stageMessage(message);
    const [stagedId] = pendingIds();
    await controller.sendMessage(message);
    expect(pendingIds()).toHaveLength(2);

    echo("msg_1");
    expect(pendingIds()).toEqual([stagedId]);

    await expect(
      controller.sendStagedMessage(`local:${stagedId}`),
    ).resolves.toBe(true);
    echo("msg_2");
    expect(pendingIds()).toEqual([]);
  });

  it("resets a failed staged message when retrying", async () => {
    const retry = createDeferred<unknown>();
    const client = {
      session: {
        promptAsync: vi
          .fn()
          .mockRejectedValueOnce(new Error("boom"))
          .mockReturnValueOnce(retry.promise),
      },
    };
    const controller = new OpenCodeThreadController(
      client as never,
      () => ({ subscribe: () => () => {} }),
      "ses_1",
    );

    await controller.stageMessage({
      role: "user",
      parentId: null,
      sourceId: null,
      content: [{ type: "text", text: "hello" }],
      attachments: [],
      metadata: { custom: {} },
      runConfig: {},
      createdAt: new Date(),
    });

    const pendingId = Object.keys(controller.getState().pendingUserMessages)[0];
    await expect(
      controller.sendStagedMessage(`local:${pendingId}`),
    ).rejects.toThrow("boom");
    expect(controller.getState().pendingUserMessages[pendingId!]).toMatchObject(
      {
        status: "failed",
        error: expect.any(Error),
      },
    );

    const retryRequest = controller.sendStagedMessage(`local:${pendingId}`);
    expect(controller.getState().pendingUserMessages[pendingId!]).toMatchObject(
      {
        status: "pending",
      },
    );
    expect(
      controller.getState().pendingUserMessages[pendingId!]?.error,
    ).toBeUndefined();

    retry.resolve({});
    await expect(retryRequest).resolves.toBe(true);
  });

  it("marks a message failed when the OpenCode SDK returns an error", async () => {
    const error = new Error("Unauthorized");
    const promptAsync = rejectWhenThrowing(error);
    const controller = new OpenCodeThreadController(
      { session: { promptAsync } } as never,
      () => ({ subscribe: () => () => {} }),
      "ses_1",
    );

    await expect(
      controller.sendMessage({
        role: "user",
        parentId: null,
        sourceId: null,
        content: [{ type: "text", text: "hello" }],
        attachments: [],
        metadata: { custom: {} },
        runConfig: {},
        createdAt: new Date(),
      }),
    ).rejects.toBe(error);

    expect(Object.values(controller.getState().pendingUserMessages)[0]).toEqual(
      expect.objectContaining({ status: "failed", error }),
    );
    expect(promptAsync).toHaveBeenCalledWith(
      {
        sessionID: "ses_1",
        parts: [{ type: "text", text: "hello" }],
      },
      { throwOnError: true },
    );
  });

  it("isolates subscriber errors while sending messages", async () => {
    const promptAsync = vi.fn().mockResolvedValue({});
    const controller = new OpenCodeThreadController(
      { session: { promptAsync } } as never,
      () => ({ subscribe: () => () => {} }),
      "ses_1",
    );
    const listenerError = new Error("listener failed");
    const consoleError = vi
      .spyOn(console, "error")
      .mockImplementation(() => {});
    onTestFinished(() => consoleError.mockRestore());
    const laterListener = vi.fn();

    controller.subscribe(() => {
      throw listenerError;
    });
    controller.subscribe(laterListener);

    await expect(
      controller.sendMessage({
        role: "user",
        parentId: null,
        sourceId: null,
        content: [{ type: "text", text: "hello" }],
        attachments: [],
        metadata: { custom: {} },
        runConfig: {},
        createdAt: new Date(),
      }),
    ).resolves.toBeUndefined();

    expect(promptAsync).toHaveBeenCalledOnce();
    expect(laterListener).toHaveBeenCalled();
    expect(consoleError).toHaveBeenCalledWith(
      "[react-opencode] Listener threw an error",
      listenerError,
    );
  });

  it("re-subscribes through the provider after dispose", () => {
    let eventSource = createEventSource();
    const getEventSource = vi.fn(() => eventSource);
    const controller = new OpenCodeThreadController(
      {} as never,
      getEventSource,
      "ses_1",
    );

    const firstListener = vi.fn();
    controller.subscribe(firstListener);

    expect(getEventSource).toHaveBeenCalledTimes(1);
    expect(eventSource.subscribe).toHaveBeenCalledTimes(1);

    controller.dispose();

    expect(eventSource.unsubscribe).toHaveBeenCalledTimes(1);

    eventSource = createEventSource();
    const secondListener = vi.fn();
    controller.subscribe(secondListener);

    eventSource.emit({
      type: "session.updated",
      sessionId: "ses_1",
      properties: {
        info: {
          id: "ses_1",
          title: "Recovered session",
          time: {},
        },
      },
      raw: {},
    });

    expect(getEventSource).toHaveBeenCalledTimes(2);
    expect(eventSource.subscribe).toHaveBeenCalledTimes(1);
    expect(secondListener).toHaveBeenCalledTimes(1);
    expect(controller.getState().session).toMatchObject({
      id: "ses_1",
      title: "Recovered session",
    });
  });

  it("normalizes permission requests missing the always list", () => {
    const eventSource = createEventSource();
    const controller = new OpenCodeThreadController(
      {} as never,
      () => eventSource,
      "ses_1",
    );
    controller.subscribe(vi.fn());

    eventSource.emit({
      type: "permission.asked",
      sessionId: "ses_1",
      properties: {
        id: "permission_1",
        sessionID: "ses_1",
        permission: "bash",
        patterns: [],
        metadata: {},
        tool: { messageID: "assistant-1", callID: "call-1" },
      },
      raw: {},
    });

    expect(
      controller.getState().interactions.permissions.pending["permission_1"],
    ).toMatchObject({ id: "permission_1", always: [] });
  });

  it("detaches from OpenCode events when the last state listener unsubscribes", () => {
    const eventSource = createEventSource();
    const controller = new OpenCodeThreadController(
      {} as never,
      () => eventSource,
      "ses_1",
    );

    const unsubscribeFirstState = controller.subscribe(vi.fn());
    const secondListener = vi.fn();
    const unsubscribeSecondState = controller.subscribe(secondListener);

    expect(eventSource.subscribe).toHaveBeenCalledTimes(1);

    unsubscribeFirstState();

    expect(eventSource.unsubscribe).not.toHaveBeenCalled();

    eventSource.emit({
      type: "session.updated",
      sessionId: "ses_1",
      properties: {
        info: {
          id: "ses_1",
          title: "Still attached",
          time: {},
        },
      },
      raw: {},
    });

    expect(secondListener).toHaveBeenCalledTimes(1);

    unsubscribeSecondState();

    expect(eventSource.unsubscribe).toHaveBeenCalledTimes(1);
  });

  it("supports detached subscribe and getState references", () => {
    const eventSource = createEventSource();
    const controller = new OpenCodeThreadController(
      {} as never,
      () => eventSource,
      "ses_1",
    );

    const { subscribe, getState } = controller;
    const unsubscribe = subscribe(vi.fn());

    expect(eventSource.subscribe).toHaveBeenCalledTimes(1);
    expect(getState().sessionId).toBe("ses_1");

    unsubscribe();

    expect(eventSource.unsubscribe).toHaveBeenCalledTimes(1);
  });

  it("inspects only the updated part during live child-session sync", async () => {
    getOpenCodeTaskSessionIdSpy.mockClear();
    const eventSource = createEventSource();
    const message = {
      ...createTaskMessage("ses_parent", "parent-assistant", []),
      parts: Array.from({ length: 50 }, (_, index) => ({
        id: `parent-text-${index}`,
        sessionID: "ses_parent",
        messageID: "parent-assistant",
        type: "text",
        text: `Part ${index}`,
      })),
    };
    const client = {
      session: {
        get: vi.fn().mockResolvedValue({
          data: { id: "ses_parent", title: "Parent", time: {} },
        }),
        messages: vi.fn().mockResolvedValue({ data: [message] }),
      },
    };
    const controller = new OpenCodeThreadController(
      client as never,
      () => eventSource,
      "ses_parent",
    );
    const unsubscribe = controller.subscribe(vi.fn());

    await controller.load();
    const inspectionsAfterLoad = getOpenCodeTaskSessionIdSpy.mock.calls.length;

    eventSource.emit({
      type: "message.part.updated",
      sessionId: "ses_parent",
      properties: {
        part: {
          ...message.parts[0],
          text: "Updated",
        },
      },
      raw: {},
    });

    expect(getOpenCodeTaskSessionIdSpy).toHaveBeenCalledTimes(
      inspectionsAfterLoad + 1,
    );

    unsubscribe();
  });

  it("defers child-session work until the parent has a listener", async () => {
    const eventSource = createEventSource();
    const messages = vi.fn(({ sessionID }: { sessionID: string }) =>
      Promise.resolve({
        data:
          sessionID === "ses_parent"
            ? [
                createTaskMessage("ses_parent", "parent-assistant", [
                  "ses_child",
                ]),
              ]
            : [],
      }),
    );
    const client = createSessionClient(messages);
    const controller = new OpenCodeThreadController(
      client as never,
      () => eventSource,
      "ses_parent",
    );

    await controller.load();

    expect(messages).toHaveBeenCalledTimes(1);
    expect(eventSource.subscribe).not.toHaveBeenCalled();
    expect(
      controller.getState().childSessionsById.ses_child?.loadState.type,
    ).toBe("idle");

    const unsubscribe = controller.subscribe(vi.fn());

    await waitFor(() => {
      expect(messages).toHaveBeenCalledTimes(2);
      expect(
        controller.getState().childSessionsById.ses_child?.loadState.type,
      ).toBe("ready");
    });
    expect(eventSource.subscribe).toHaveBeenCalledTimes(2);

    unsubscribe();

    expect(eventSource.unsubscribe).toHaveBeenCalledTimes(2);
  });

  it("keeps the global reconnect probes on the root session", async () => {
    const eventSource = createEventSource();
    const status = vi.fn().mockResolvedValue({ data: {} });
    const permissions = vi.fn().mockResolvedValue({ data: [] });
    const questions = vi.fn().mockResolvedValue({ data: [] });
    const sessionMessages = vi.fn(({ sessionID }: { sessionID: string }) =>
      Promise.resolve({
        data:
          sessionID === "ses_parent"
            ? [
                createTaskMessage("ses_parent", "parent-assistant", [
                  "ses_child",
                ]),
              ]
            : [],
      }),
    );
    const client = {
      session: {
        get: vi.fn(({ sessionID }: { sessionID: string }) =>
          Promise.resolve({
            data: { id: sessionID, title: sessionID, time: {} },
          }),
        ),
        messages: sessionMessages,
        status,
      },
      permission: { list: permissions },
      question: { list: questions },
    };
    const controller = new OpenCodeThreadController(
      client as never,
      () => eventSource,
      "ses_parent",
    );
    controller.subscribe(vi.fn());

    await controller.load();
    await waitFor(() => {
      expect(
        controller.getState().childSessionsById.ses_child?.loadState.type,
      ).toBe("ready");
    });
    const callsBeforeReconnect = sessionMessages.mock.calls.length;

    eventSource.emit(streamReconnected);

    await waitFor(() => {
      expect(sessionMessages.mock.calls.length).toBeGreaterThan(
        callsBeforeReconnect + 1,
      );
    });

    expect(status).toHaveBeenCalledTimes(1);
    expect(permissions).toHaveBeenCalledTimes(1);
    expect(questions).toHaveBeenCalledTimes(1);
  });

  it("routes recovered permissions and questions to their child session", async () => {
    const eventSource = createEventSource();
    const sessionMessages = vi.fn(({ sessionID }: { sessionID: string }) =>
      Promise.resolve({
        data:
          sessionID === "ses_parent"
            ? [
                createTaskMessage("ses_parent", "parent-assistant", [
                  "ses_child",
                ]),
              ]
            : [],
      }),
    );
    const client = createReconnectClient({
      messages: sessionMessages,
      permissions: vi.fn().mockResolvedValue({
        data: [
          {
            id: "perm_child",
            sessionID: "ses_child",
            permission: "fs.write",
            metadata: {},
          },
        ],
      }),
      questions: vi.fn().mockResolvedValue({
        data: [{ id: "q_child", sessionID: "ses_child", questions: [] }],
      }),
    });
    const controller = new OpenCodeThreadController(
      client as never,
      () => eventSource,
      "ses_parent",
    );
    controller.subscribe(vi.fn());
    await controller.load();
    await waitFor(() => {
      expect(
        controller.getState().childSessionsById.ses_child?.loadState.type,
      ).toBe("ready");
    });

    eventSource.emit(streamReconnected);

    await waitFor(() => {
      const child = controller.getState().childSessionsById.ses_child;
      expect(child?.interactions.permissions.pending.perm_child).toBeDefined();
      expect(child?.interactions.questions.pending.q_child).toBeDefined();
    });
    expect(
      controller.getState().interactions.permissions.pending.perm_child,
    ).toBeUndefined();
    expect(
      controller.getState().interactions.questions.pending.q_child,
    ).toBeUndefined();
    expect(client.permission.list).toHaveBeenCalledTimes(1);
    expect(client.question.list).toHaveBeenCalledTimes(1);
  });

  it("does not restore child interactions settled while recovery is pending", async () => {
    const eventSource = createEventSource();
    const permissions = createDeferred<{ data: PermissionRequest[] }>();
    const questions = createDeferred<{ data: QuestionRequest[] }>();
    const permission = {
      id: "perm_child",
      sessionID: "ses_child",
      permission: "fs.write",
      metadata: {},
    } as PermissionRequest;
    const question = {
      id: "q_child",
      sessionID: "ses_child",
      questions: [],
    } as QuestionRequest;
    const client = createReconnectClient({
      messages: vi.fn(({ sessionID }: { sessionID: string }) =>
        Promise.resolve({
          data:
            sessionID === "ses_parent"
              ? [
                  createTaskMessage("ses_parent", "parent-assistant", [
                    "ses_child",
                  ]),
                ]
              : [],
        }),
      ),
      permissions: vi.fn(() => permissions.promise),
      questions: vi.fn(() => questions.promise),
    });
    const controller = new OpenCodeThreadController(
      client as never,
      () => eventSource,
      "ses_parent",
    );
    controller.subscribe(vi.fn());
    await controller.load();
    await waitFor(() =>
      expect(
        controller.getState().childSessionsById.ses_child?.loadState.type,
      ).toBe("ready"),
    );

    eventSource.emit({
      type: "permission.asked",
      sessionId: "ses_child",
      properties: permission,
      raw: {},
    });
    eventSource.emit({
      type: "question.asked",
      sessionId: "ses_child",
      properties: question,
      raw: {},
    });
    eventSource.emit(streamReconnected);
    await waitFor(() => {
      expect(client.permission.list).toHaveBeenCalled();
      expect(client.question.list).toHaveBeenCalled();
    });

    eventSource.emit({
      type: "permission.replied",
      sessionId: "ses_child",
      properties: { requestID: permission.id, reply: "once" },
      raw: {},
    });
    eventSource.emit({
      type: "question.rejected",
      sessionId: "ses_child",
      properties: { requestID: question.id },
      raw: {},
    });
    permissions.resolve({ data: [permission] });
    questions.resolve({ data: [question] });
    await new Promise((resolve) => setTimeout(resolve, 0));

    const state = controller.getState();
    const child = state.childSessionsById.ses_child;
    expect(child?.interactions.permissions.pending.perm_child).toBeUndefined();
    expect(child?.interactions.questions.pending.q_child).toBeUndefined();
    expect(state.interactions.permissions.pending.perm_child).toBeUndefined();
    expect(state.interactions.questions.pending.q_child).toBeUndefined();
  });

  it("keeps a request pending while a second reply attempt is in flight", async () => {
    const eventSource = createEventSource();
    const permissions = createDeferred<{ data: unknown[] }>();
    const firstReply = createDeferred<{ data: unknown }>();
    const secondReply = createDeferred<{ data: unknown }>();
    const base = createReconnectClient({
      permissions: vi.fn(() => permissions.promise),
    });
    const client = {
      ...base,
      permission: {
        ...base.permission,
        reply: vi
          .fn()
          .mockReturnValueOnce(firstReply.promise)
          .mockReturnValueOnce(secondReply.promise),
      },
    };
    const controller = new OpenCodeThreadController(
      client as never,
      () => eventSource,
      "ses_parent",
    );
    controller.subscribe(vi.fn());
    eventSource.emit({
      type: "permission.asked",
      sessionId: "ses_parent",
      properties: {
        id: "perm_1",
        sessionID: "ses_parent",
        permission: "fs.write",
        metadata: {},
      },
      raw: {},
    });

    const first = controller.replyToPermission("perm_1", "once" as never);
    const second = controller.replyToPermission("perm_1", "always" as never);
    eventSource.emit(streamReconnected);
    await waitFor(() => expect(client.permission.list).toHaveBeenCalled());

    const firstResult = expect(first).rejects.toThrow("reply failed");
    firstReply.reject(new Error("reply failed"));
    await firstResult;
    permissions.resolve({ data: [] });
    await permissions.promise;
    await new Promise((resolve) => setTimeout(resolve, 0));

    expect(
      controller.getState().interactions.permissions.pending.perm_1,
    ).toBeDefined();

    secondReply.resolve({ data: {} });
    await second;
    expect(
      controller.getState().interactions.permissions.pending.perm_1,
    ).toBeUndefined();
  });

  it("routes recovery snapshots to a child discovered by reconnect history", async () => {
    const eventSource = createEventSource();
    let parentLoads = 0;
    const messages = vi.fn(({ sessionID }: { sessionID: string }) => {
      if (sessionID !== "ses_parent") return Promise.resolve({ data: [] });
      parentLoads += 1;
      return Promise.resolve({
        data:
          parentLoads === 1
            ? []
            : [
                createTaskMessage("ses_parent", "parent-assistant", [
                  "ses_child",
                ]),
              ],
      });
    });
    const permissions = createDeferred<{ data: PermissionRequest[] }>();
    const questions = createDeferred<{ data: QuestionRequest[] }>();
    const client = createReconnectClient({
      messages,
      permissions: vi.fn(() => permissions.promise),
      questions: vi.fn(() => questions.promise),
    });
    const controller = new OpenCodeThreadController(
      client as never,
      () => eventSource,
      "ses_parent",
    );
    controller.subscribe(vi.fn());
    await controller.load();

    eventSource.emit(streamReconnected);
    await waitFor(() =>
      expect(
        controller.getState().childSessionsById.ses_child?.loadState.type,
      ).toBe("ready"),
    );
    permissions.resolve({
      data: [
        {
          id: "perm_child",
          sessionID: "ses_child",
          permission: "fs.write",
          metadata: {},
        } as PermissionRequest,
      ],
    });
    questions.resolve({
      data: [
        {
          id: "q_child",
          sessionID: "ses_child",
          questions: [],
        } as QuestionRequest,
      ],
    });

    await waitFor(() => {
      const child = controller.getState().childSessionsById.ses_child;
      expect(child?.interactions.permissions.pending.perm_child).toBeDefined();
      expect(child?.interactions.questions.pending.q_child).toBeDefined();
    });
  });

  it("replays settled recovery snapshots after reconnect discovers a child", async () => {
    const eventSource = createEventSource();
    const reconnectHistory = createDeferred<{ data: unknown[] }>();
    let parentLoads = 0;
    const messages = vi.fn(({ sessionID }: { sessionID: string }) => {
      if (sessionID !== "ses_parent") return Promise.resolve({ data: [] });
      parentLoads += 1;
      return parentLoads === 1
        ? Promise.resolve({ data: [] })
        : reconnectHistory.promise;
    });
    const permissions = createDeferred<{ data: PermissionRequest[] }>();
    const questions = createDeferred<{ data: QuestionRequest[] }>();
    const client = createReconnectClient({
      messages,
      permissions: vi.fn(() => permissions.promise),
      questions: vi.fn(() => questions.promise),
    });
    const controller = new OpenCodeThreadController(
      client as never,
      () => eventSource,
      "ses_parent",
    );
    controller.subscribe(vi.fn());
    await controller.load();

    eventSource.emit(streamReconnected);
    await waitFor(() => {
      expect(client.permission.list).toHaveBeenCalled();
      expect(client.question.list).toHaveBeenCalled();
      expect(messages).toHaveBeenCalledTimes(2);
    });
    permissions.resolve({
      data: [
        {
          id: "perm_child",
          sessionID: "ses_child",
          permission: "fs.write",
          metadata: {},
        } as PermissionRequest,
      ],
    });
    questions.resolve({
      data: [
        {
          id: "q_child",
          sessionID: "ses_child",
          questions: [],
        } as QuestionRequest,
      ],
    });
    await Promise.all([permissions.promise, questions.promise]);
    await new Promise((resolve) => setTimeout(resolve, 0));
    expect(controller.getState().childSessionsById.ses_child).toBeUndefined();

    reconnectHistory.resolve({
      data: [
        createTaskMessage("ses_parent", "parent-assistant", ["ses_child"]),
      ],
    });
    await waitFor(() => {
      const child = controller.getState().childSessionsById.ses_child;
      expect(child?.interactions.permissions.pending.perm_child).toBeDefined();
      expect(child?.interactions.questions.pending.q_child).toBeDefined();
    });
  });

  it("keeps child interactions settled before reconnect history attaches the child", async () => {
    const eventSource = createEventSource();
    const reconnectHistory = createDeferred<{ data: unknown[] }>();
    let parentLoads = 0;
    const messages = vi.fn(({ sessionID }: { sessionID: string }) => {
      if (sessionID !== "ses_parent") return Promise.resolve({ data: [] });
      parentLoads += 1;
      return parentLoads === 1
        ? Promise.resolve({ data: [] })
        : reconnectHistory.promise;
    });
    const permissions = createDeferred<{ data: PermissionRequest[] }>();
    const questions = createDeferred<{ data: QuestionRequest[] }>();
    const permission = {
      id: "perm_child",
      sessionID: "ses_child",
      permission: "fs.write",
      metadata: {},
    } as PermissionRequest;
    const question = {
      id: "q_child",
      sessionID: "ses_child",
      questions: [],
    } as QuestionRequest;
    const client = createReconnectClient({
      messages,
      permissions: vi.fn(() => permissions.promise),
      questions: vi.fn(() => questions.promise),
    });
    const controller = new OpenCodeThreadController(
      client as never,
      () => eventSource,
      "ses_parent",
    );
    controller.subscribe(vi.fn());
    await controller.load();

    eventSource.emit(streamReconnected);
    await waitFor(() => {
      expect(client.permission.list).toHaveBeenCalled();
      expect(client.question.list).toHaveBeenCalled();
      expect(messages).toHaveBeenCalledTimes(2);
    });
    permissions.resolve({ data: [permission] });
    questions.resolve({ data: [question] });
    await Promise.all([permissions.promise, questions.promise]);
    await new Promise((resolve) => setTimeout(resolve, 0));

    eventSource.emit({
      type: "permission.replied",
      sessionId: "ses_child",
      properties: { requestID: permission.id, reply: "once" },
      raw: {},
    });
    eventSource.emit({
      type: "question.rejected",
      sessionId: "ses_child",
      properties: { requestID: question.id },
      raw: {},
    });
    reconnectHistory.resolve({
      data: [
        createTaskMessage("ses_parent", "parent-assistant", ["ses_child"]),
      ],
    });

    await waitFor(() => {
      expect(
        controller.getState().childSessionsById.ses_child?.loadState.type,
      ).toBe("ready");
    });
    const child = controller.getState().childSessionsById.ses_child;
    expect(child?.interactions.permissions.pending.perm_child).toBeUndefined();
    expect(child?.interactions.questions.pending.q_child).toBeUndefined();
  });

  it.each([
    { kind: "permission", terminal: "permission.replied" },
    { kind: "question", terminal: "question.replied" },
    { kind: "reject", terminal: "question.rejected" },
  ] as const)(
    "settles a $kind when its ask precedes child recovery",
    async ({ kind, terminal }) => {
      const eventSource = createEventSource();
      const reconnectHistory = createDeferred<{ data: unknown[] }>();
      let parentLoads = 0;
      const permission = createPermissionRequest({
        id: "perm_child",
        sessionID: "ses_child",
      });
      const question = createQuestionRequest({
        id: "q_child",
        sessionID: "ses_child",
      });
      const client = createReconnectClient({
        messages: vi.fn(({ sessionID }: { sessionID: string }) => {
          if (sessionID !== "ses_parent") return Promise.resolve({ data: [] });
          parentLoads += 1;
          return parentLoads === 1
            ? Promise.resolve({ data: [] })
            : reconnectHistory.promise;
        }),
        permissions: vi.fn().mockResolvedValue({ data: [permission] }),
        questions: vi.fn().mockResolvedValue({ data: [question] }),
      });
      const controller = new OpenCodeThreadController(
        client as never,
        () => eventSource,
        "ses_parent",
      );
      controller.subscribe(vi.fn());
      await controller.load();

      eventSource.emit(streamReconnected);
      await waitFor(() =>
        expect(client.session.messages).toHaveBeenCalledTimes(2),
      );
      eventSource.emit({
        type: terminal,
        sessionId: "ses_child",
        properties:
          kind === "permission"
            ? { requestID: permission.id, reply: "once" }
            : kind === "question"
              ? { requestID: question.id, answers: [["yes"]] }
              : { requestID: question.id },
        raw: {},
      });
      reconnectHistory.resolve({
        data: [
          createTaskMessage("ses_parent", "parent-assistant", ["ses_child"]),
        ],
      });

      await waitFor(() => {
        const child = controller.getState().childSessionsById.ses_child;
        expect(child?.loadState.type).toBe("ready");
        const interactions = child?.interactions;
        const record =
          kind === "permission"
            ? interactions?.permissions.resolved[permission.id]
            : kind === "question"
              ? interactions?.questions.answered[question.id]
              : interactions?.questions.rejected[question.id];
        expect(record).toBeDefined();
        expect(
          kind === "permission"
            ? interactions?.permissions.pending[permission.id]
            : interactions?.questions.pending[question.id],
        ).toBeUndefined();
      });
    },
  );

  it("keeps an early child settlement when many interactions follow it during recovery", async () => {
    const eventSource = createEventSource();
    const reconnectHistory = createDeferred<{ data: unknown[] }>();
    let parentLoads = 0;
    const permission = createPermissionRequest({
      id: "perm_0",
      sessionID: "ses_child",
    });
    const question = createQuestionRequest({
      id: "q_0",
      sessionID: "ses_child",
    });
    const client = createReconnectClient({
      messages: vi.fn(({ sessionID }: { sessionID: string }) => {
        if (sessionID !== "ses_parent") return Promise.resolve({ data: [] });
        parentLoads += 1;
        return parentLoads === 1
          ? Promise.resolve({ data: [] })
          : reconnectHistory.promise;
      }),
      permissions: vi.fn().mockResolvedValue({ data: [permission] }),
      questions: vi.fn().mockResolvedValue({ data: [question] }),
    });
    const controller = new OpenCodeThreadController(
      client as never,
      () => eventSource,
      "ses_parent",
    );
    controller.subscribe(vi.fn());
    await controller.load();

    eventSource.emit(streamReconnected);
    await waitFor(() =>
      expect(client.session.messages).toHaveBeenCalledTimes(2),
    );
    eventSource.emit({
      type: "permission.replied",
      sessionId: "ses_child",
      properties: { requestID: permission.id, reply: "once" },
      raw: {},
    });
    eventSource.emit({
      type: "question.replied",
      sessionId: "ses_child",
      properties: { requestID: question.id, answers: [["yes"]] },
      raw: {},
    });
    for (let index = 1; index <= 30; index += 1) {
      eventSource.emit({
        type: "permission.asked",
        sessionId: "ses_child",
        properties: createPermissionRequest({
          id: `perm_${index}`,
          sessionID: "ses_child",
        }),
        raw: {},
      });
      eventSource.emit({
        type: "question.asked",
        sessionId: "ses_child",
        properties: createQuestionRequest({
          id: `q_${index}`,
          sessionID: "ses_child",
        }),
        raw: {},
      });
    }
    expect(
      controller["recovery"].permission.events.get("ses_child")?.size,
    ).toBe(31);
    expect(controller["recovery"].question.events.get("ses_child")?.size).toBe(
      31,
    );

    reconnectHistory.resolve({
      data: [
        createTaskMessage("ses_parent", "parent-assistant", ["ses_child"]),
      ],
    });
    await waitFor(() => {
      expect(controller["recovery"].permission.events.size).toBe(0);
      expect(controller["recovery"].question.events.size).toBe(0);
      const interactions =
        controller.getState().childSessionsById.ses_child?.interactions;
      expect(interactions?.permissions.resolved.perm_0).toBeDefined();
      expect(interactions?.questions.answered.q_0).toBeDefined();
      expect(Object.keys(interactions?.permissions.pending ?? {})).toEqual(
        Array.from({ length: 30 }, (_, index) => `perm_${index + 1}`),
      );
      expect(Object.keys(interactions?.questions.pending ?? {})).toEqual(
        Array.from({ length: 30 }, (_, index) => `q_${index + 1}`),
      );
    });
  });

  it.each([
    { kind: "permission", replyShape: "crowded" },
    { kind: "permission", replyShape: "malformed" },
    { kind: "question", replyShape: "crowded" },
    { kind: "question", replyShape: "malformed" },
  ] as const)(
    "does not restore a child $kind after a $replyShape reply",
    async ({ kind, replyShape }) => {
      const eventSource = createEventSource();
      const permission = createPermissionRequest({ sessionID: "ses_child" });
      const question = createQuestionRequest({ sessionID: "ses_child" });
      const list = createDeferred<{ data: unknown[] }>();
      const client = createReconnectClient({
        messages: vi.fn(({ sessionID }: { sessionID: string }) =>
          Promise.resolve({
            data:
              sessionID === "ses_parent"
                ? [
                    createTaskMessage("ses_parent", "parent-assistant", [
                      "ses_child",
                    ]),
                  ]
                : [],
          }),
        ),
        permissions:
          kind === "permission"
            ? vi.fn(() => list.promise)
            : vi.fn().mockResolvedValue({ data: [] }),
        questions:
          kind === "question"
            ? vi.fn(() => list.promise)
            : vi.fn().mockResolvedValue({ data: [] }),
      });
      const controller = new OpenCodeThreadController(
        client as never,
        () => eventSource,
        "ses_parent",
      );
      controller.subscribe(vi.fn());
      await controller.load();
      await waitFor(() =>
        expect(
          controller.getState().childSessionsById.ses_child?.loadState.type,
        ).toBe("ready"),
      );

      eventSource.emit(streamReconnected);
      await waitFor(() =>
        expect(
          kind === "permission" ? client.permission.list : client.question.list,
        ).toHaveBeenCalled(),
      );
      const request = kind === "permission" ? permission : question;
      eventSource.emit({
        type: kind === "permission" ? "permission.replied" : "question.replied",
        sessionId: "ses_child",
        properties: {
          requestID: request.id,
          ...(kind === "permission"
            ? { reply: replyShape === "malformed" ? "invalid" : "once" }
            : { answers: replyShape === "malformed" ? "invalid" : [] }),
        },
        raw: {},
      } as never);
      if (replyShape === "crowded") {
        for (let index = 0; index < 25; index += 1) {
          eventSource.emit({
            type:
              kind === "permission" ? "permission.replied" : "question.replied",
            sessionId: "ses_child",
            properties: {
              requestID: `other_${index}`,
              ...(kind === "permission" ? { reply: "once" } : { answers: [] }),
            },
            raw: {},
          } as never);
        }
      }

      list.resolve({ data: [request] });
      await waitFor(() =>
        expect(controller["recovery"][kind]["token"]).toBeNull(),
      );
      const child = controller.getState().childSessionsById.ses_child;
      expect(
        kind === "permission"
          ? child?.interactions.permissions.pending[request.id]
          : child?.interactions.questions.pending[request.id],
      ).toBeUndefined();
      const record =
        kind === "permission"
          ? child?.interactions.permissions.resolved[request.id]
          : child?.interactions.questions.answered[request.id];
      if (replyShape === "crowded") expect(record).toBeDefined();
      else expect(record).toBeUndefined();
    },
  );

  it.each([
    { kind: "permission", shape: "missing", response: null },
    { kind: "permission", shape: "non-array", response: { data: {} } },
    { kind: "permission", shape: "malformed", response: { data: [{}] } },
    { kind: "question", shape: "missing", response: null },
    { kind: "question", shape: "non-array", response: { data: {} } },
    { kind: "question", shape: "malformed", response: { data: [{}] } },
  ] as const)(
    "retains a child $kind interaction after $shape list response",
    async ({ kind, response }) => {
      const eventSource = createEventSource();
      const reconnectHistory = createDeferred<{ data: unknown[] }>();
      let parentLoads = 0;
      const client = createReconnectClient({
        messages: vi.fn(({ sessionID }: { sessionID: string }) => {
          if (sessionID !== "ses_parent") return Promise.resolve({ data: [] });
          parentLoads += 1;
          return parentLoads === 1
            ? Promise.resolve({ data: [] })
            : reconnectHistory.promise;
        }),
        permissions: vi
          .fn()
          .mockResolvedValue(kind === "permission" ? response : { data: [] }),
        questions: vi
          .fn()
          .mockResolvedValue(kind === "question" ? response : { data: [] }),
      });
      const controller = new OpenCodeThreadController(
        client as never,
        () => eventSource,
        "ses_parent",
      );
      controller.subscribe(vi.fn());
      await controller.load();

      eventSource.emit(streamReconnected);
      await waitFor(() => {
        expect(client.session.messages).toHaveBeenCalledTimes(2);
        expect(
          kind === "permission" ? client.permission.list : client.question.list,
        ).toHaveBeenCalled();
      });
      await new Promise((resolve) => setTimeout(resolve, 0));
      expect(controller["recovery"][kind]["token"]).not.toBeNull();
      const request =
        kind === "permission"
          ? createPermissionRequest({ sessionID: "ses_child" })
          : createQuestionRequest({ sessionID: "ses_child" });
      eventSource.emit({
        type: kind === "permission" ? "permission.asked" : "question.asked",
        sessionId: "ses_child",
        properties: request,
        raw: {},
      } as never);
      eventSource.emit({
        type: kind === "permission" ? "permission.replied" : "question.replied",
        sessionId: "ses_child",
        properties: {
          requestID: request.id,
          ...(kind === "permission" ? { reply: "once" } : { answers: [] }),
        },
        raw: {},
      } as never);
      reconnectHistory.resolve({
        data: [
          createTaskMessage("ses_parent", "parent-assistant", ["ses_child"]),
        ],
      });

      await waitFor(() =>
        expect(
          controller.getState().childSessionsById.ses_child?.loadState.type,
        ).toBe("ready"),
      );
      const child = controller.getState().childSessionsById.ses_child;
      expect(
        kind === "permission"
          ? child?.interactions.permissions.resolved[request.id]
          : child?.interactions.questions.answered[request.id],
      ).toBeDefined();
    },
  );

  it("waits for nested children before replaying recovery snapshots", async () => {
    const eventSource = createEventSource();
    const childHistory = createDeferred<{ data: unknown[] }>();
    let parentLoads = 0;
    const messages = vi.fn(({ sessionID }: { sessionID: string }) => {
      if (sessionID === "ses_parent") {
        parentLoads += 1;
        return Promise.resolve({
          data:
            parentLoads === 1
              ? []
              : [
                  createTaskMessage("ses_parent", "parent-assistant", [
                    "ses_child",
                  ]),
                ],
        });
      }
      if (sessionID === "ses_child") return childHistory.promise;
      return Promise.resolve({ data: [] });
    });
    const client = createReconnectClient({
      messages,
      permissions: vi.fn().mockResolvedValue({
        data: [
          {
            id: "perm_grandchild",
            sessionID: "ses_grandchild",
            permission: "fs.write",
            metadata: {},
          } as PermissionRequest,
        ],
      }),
      questions: vi.fn().mockResolvedValue({
        data: [
          {
            id: "q_grandchild",
            sessionID: "ses_grandchild",
            questions: [],
          } as QuestionRequest,
        ],
      }),
    });
    const controller = new OpenCodeThreadController(
      client as never,
      () => eventSource,
      "ses_parent",
    );
    controller.subscribe(vi.fn());
    await controller.load();

    eventSource.emit(streamReconnected);
    await waitFor(() =>
      expect(messages).toHaveBeenCalledWith(
        { sessionID: "ses_child" },
        expect.anything(),
      ),
    );
    childHistory.resolve({
      data: [
        createTaskMessage("ses_child", "child-assistant", ["ses_grandchild"]),
      ],
    });

    await waitFor(() => {
      const grandchild =
        controller.getState().childSessionsById.ses_child?.childSessionsById
          .ses_grandchild;
      expect(
        grandchild?.interactions.permissions.pending.perm_grandchild,
      ).toBeDefined();
      expect(
        grandchild?.interactions.questions.pending.q_grandchild,
      ).toBeDefined();
    });
  });

  it("waits for a loaded child's reconnect refresh before replaying snapshots", async () => {
    const eventSource = createEventSource();
    const childRefresh = createDeferred<{ data: unknown[] }>();
    let childLoads = 0;
    const messages = vi.fn(({ sessionID }: { sessionID: string }) => {
      if (sessionID === "ses_parent") {
        return Promise.resolve({
          data: [
            createTaskMessage("ses_parent", "parent-assistant", ["ses_child"]),
          ],
        });
      }
      if (sessionID === "ses_child") {
        childLoads += 1;
        return childLoads === 1
          ? Promise.resolve({ data: [] })
          : childRefresh.promise;
      }
      return Promise.resolve({ data: [] });
    });
    const client = createReconnectClient({
      messages,
      permissions: vi.fn().mockResolvedValue({
        data: [
          {
            id: "perm_grandchild",
            sessionID: "ses_grandchild",
            permission: "fs.write",
            metadata: {},
          } as PermissionRequest,
        ],
      }),
      questions: vi.fn().mockResolvedValue({
        data: [
          {
            id: "q_grandchild",
            sessionID: "ses_grandchild",
            questions: [],
          } as QuestionRequest,
        ],
      }),
    });
    const controller = new OpenCodeThreadController(
      client as never,
      () => eventSource,
      "ses_parent",
    );
    controller.subscribe(vi.fn());
    await controller.load();
    await waitFor(() =>
      expect(
        controller.getState().childSessionsById.ses_child?.loadState.type,
      ).toBe("ready"),
    );

    eventSource.emit(streamReconnected);
    await waitFor(() => expect(childLoads).toBe(2));
    childRefresh.resolve({
      data: [
        createTaskMessage("ses_child", "child-assistant", ["ses_grandchild"]),
      ],
    });

    await waitFor(() => {
      const grandchild =
        controller.getState().childSessionsById.ses_child?.childSessionsById
          .ses_grandchild;
      expect(
        grandchild?.interactions.permissions.pending.perm_grandchild,
      ).toBeDefined();
      expect(
        grandchild?.interactions.questions.pending.q_grandchild,
      ).toBeDefined();
    });
  });

  it("recovers a child interaction after an earlier recovery fails", async () => {
    const eventSource = createEventSource();
    let parentLoads = 0;
    const messages = vi.fn(({ sessionID }: { sessionID: string }) => {
      if (sessionID !== "ses_parent") return Promise.resolve({ data: [] });
      parentLoads += 1;
      return Promise.resolve({
        data:
          parentLoads === 1
            ? []
            : [
                createTaskMessage("ses_parent", "parent-assistant", [
                  "ses_child",
                ]),
              ],
      });
    });
    const request = createPermissionRequest({
      id: "perm_child",
      sessionID: "ses_child",
      permission: "fs.write",
    });
    const client = createReconnectClient({
      messages,
      permissions: vi
        .fn()
        .mockRejectedValueOnce(new Error("permissions failed"))
        .mockResolvedValue({ data: [request] }),
      questions: vi
        .fn()
        .mockRejectedValueOnce(new Error("questions failed"))
        .mockResolvedValue({ data: [] }),
    });
    const controller = new OpenCodeThreadController(
      client as never,
      () => eventSource,
      "ses_parent",
    );
    controller.subscribe(vi.fn());
    await controller.load();

    eventSource.emit(streamReconnected);
    await waitFor(() =>
      expect(
        controller.getState().childSessionsById.ses_child?.loadState.type,
      ).toBe("ready"),
    );
    await new Promise((resolve) => setTimeout(resolve, 0));

    eventSource.emit(streamReconnected);

    await waitFor(() => {
      expect(
        controller.getState().childSessionsById.ses_child?.interactions
          .permissions.pending.perm_child,
      ).toMatchObject({ permission: "fs.write" });
    });
  });
  it("restores reconnect interactions to loaded child sessions", async () => {
    const eventSource = createEventSource();
    const permissions = vi.fn().mockResolvedValue({
      data: [
        {
          id: "perm_parent",
          sessionID: "ses_parent",
          permission: "fs.read",
          metadata: {},
        },
        {
          id: "perm_child",
          sessionID: "ses_child",
          permission: "fs.write",
          metadata: {},
        },
        {
          id: "perm_settled",
          sessionID: "ses_child",
          permission: "fs.write",
          metadata: {},
        },
      ],
    });
    const questions = vi.fn().mockResolvedValue({
      data: [
        {
          id: "question_grandchild",
          sessionID: "ses_grandchild",
          questions: [],
        },
        {
          id: "question_settled",
          sessionID: "ses_grandchild",
          questions: [],
        },
      ],
    });
    const messages = vi.fn(({ sessionID }: { sessionID: string }) => {
      if (sessionID === "ses_parent") {
        return Promise.resolve({
          data: [
            createTaskMessage("ses_parent", "parent-assistant", ["ses_child"]),
          ],
        });
      }
      if (sessionID === "ses_child") {
        return Promise.resolve({
          data: [
            createTaskMessage("ses_child", "child-assistant", [
              "ses_grandchild",
            ]),
          ],
        });
      }
      return Promise.resolve({ data: [] });
    });
    const client = createReconnectClient({
      get: vi.fn(({ sessionID }: { sessionID: string }) =>
        Promise.resolve({
          data: { id: sessionID, title: sessionID, time: {} },
        }),
      ),
      messages,
      permissions,
      questions,
    });
    const controller = new OpenCodeThreadController(
      client as never,
      () => eventSource,
      "ses_parent",
    );
    controller.subscribe(vi.fn());

    await controller.load();
    await waitFor(() => {
      expect(
        controller.getState().childSessionsById.ses_child?.childSessionsById
          .ses_grandchild?.loadState.type,
      ).toBe("ready");
    });

    eventSource.emit({
      type: "permission.asked",
      sessionId: "ses_child",
      properties: {
        id: "perm_settled",
        sessionID: "ses_child",
        permission: "fs.write",
        metadata: {},
      },
      raw: {},
    });
    eventSource.emit({
      type: "permission.replied",
      sessionId: "ses_child",
      properties: { requestID: "perm_settled", reply: "once" },
      raw: {},
    });
    eventSource.emit({
      type: "question.asked",
      sessionId: "ses_grandchild",
      properties: {
        id: "question_settled",
        sessionID: "ses_grandchild",
        questions: [],
      },
      raw: {},
    });
    eventSource.emit({
      type: "question.replied",
      sessionId: "ses_grandchild",
      properties: { requestID: "question_settled", answers: [] },
      raw: {},
    });

    eventSource.emit(streamReconnected);

    await waitFor(() => {
      const state = controller.getState();
      const child = state.childSessionsById.ses_child;
      const grandchild = child?.childSessionsById.ses_grandchild;
      expect(Object.keys(state.interactions.permissions.pending)).toEqual([
        "perm_parent",
      ]);
      expect(
        Object.keys(child?.interactions.permissions.pending ?? {}),
      ).toEqual(["perm_child"]);
      expect(
        child?.interactions.permissions.resolved.perm_settled,
      ).toBeDefined();
      expect(
        Object.keys(grandchild?.interactions.questions.pending ?? {}),
      ).toEqual(["question_grandchild"]);
      expect(
        grandchild?.interactions.questions.answered.question_settled,
      ).toBeDefined();
    });

    expect(permissions).toHaveBeenCalledTimes(1);
    expect(questions).toHaveBeenCalledTimes(1);
  });

  it("waits for reconnect history before routing child interactions", async () => {
    const eventSource = createEventSource();
    const reconnectMessages = createDeferred<{ data: unknown[] }>();
    let rootMessageCalls = 0;
    const messages = vi.fn(({ sessionID }: { sessionID: string }) => {
      if (sessionID === "ses_1") {
        rootMessageCalls += 1;
        return rootMessageCalls === 1
          ? Promise.resolve({ data: [] })
          : reconnectMessages.promise;
      }
      if (sessionID === "ses_child") {
        return Promise.resolve({
          data: [
            createTaskMessage("ses_child", "child-assistant", [
              "ses_grandchild",
            ]),
          ],
        });
      }
      return Promise.resolve({ data: [] });
    });
    const permissions = vi.fn().mockResolvedValue({
      data: [
        {
          id: "perm_child",
          sessionID: "ses_child",
          permission: "fs.write",
          metadata: {},
        },
      ],
    });
    const questions = vi.fn().mockResolvedValue({
      data: [
        {
          id: "question_grandchild",
          sessionID: "ses_grandchild",
          questions: [],
        },
      ],
    });
    const client = createReconnectClient({
      messages,
      permissions,
      questions,
    });
    const controller = new OpenCodeThreadController(
      client as never,
      () => eventSource,
      "ses_1",
    );
    controller.subscribe(vi.fn());
    await controller.load();

    eventSource.emit(streamReconnected);
    await waitFor(() => expect(permissions).toHaveBeenCalledTimes(1));

    reconnectMessages.resolve({
      data: [createTaskMessage("ses_1", "parent-assistant", ["ses_child"])],
    });

    await waitFor(() => {
      expect(
        controller.getState().childSessionsById.ses_child?.interactions
          .permissions.pending.perm_child,
      ).toBeDefined();
      expect(
        controller.getState().childSessionsById.ses_child?.childSessionsById
          .ses_grandchild?.interactions.questions.pending.question_grandchild,
      ).toBeDefined();
    });
  });

  it("restores root interactions without waiting for reconnect history", async () => {
    const eventSource = createEventSource();
    const reconnectMessages = createDeferred<{ data: unknown[] }>();
    const client = createReconnectClient({
      messages: vi.fn(() => reconnectMessages.promise),
      permissions: vi.fn().mockResolvedValue({
        data: [
          {
            id: "perm_root",
            sessionID: "ses_1",
            permission: "fs.read",
            metadata: {},
          },
        ],
      }),
    });
    const controller = new OpenCodeThreadController(
      client as never,
      () => eventSource,
      "ses_1",
    );
    controller.subscribe(vi.fn());

    eventSource.emit(streamReconnected);

    await waitFor(() => {
      expect(
        controller.getState().interactions.permissions.pending.perm_root,
      ).toBeDefined();
    });
    reconnectMessages.resolve({ data: [] });
  });

  it.each(["ses_parent", "ses_child"])(
    "settles offline interactions in %s without waiting for history",
    async (sessionId) => {
      const eventSource = createEventSource();
      const parentRefresh = createDeferred<{ data: unknown[] }>();
      const childRefresh = createDeferred<{ data: unknown[] }>();
      const parentMessages = [
        createTaskMessage("ses_parent", "parent-assistant", ["ses_child"]),
      ];
      let parentLoads = 0;
      let childLoads = 0;
      const client = createReconnectClient({
        messages: vi.fn(({ sessionID }: { sessionID: string }) => {
          if (sessionID === "ses_parent") {
            return ++parentLoads === 1
              ? Promise.resolve({ data: parentMessages })
              : parentRefresh.promise;
          }
          return ++childLoads === 1
            ? Promise.resolve({ data: [] })
            : childRefresh.promise;
        }),
      });
      const controller = new OpenCodeThreadController(
        client as never,
        () => eventSource,
        "ses_parent",
      );
      controller.subscribe(vi.fn());
      onTestFinished(() => {
        parentRefresh.resolve({ data: parentMessages });
        childRefresh.resolve({ data: [] });
        controller.dispose();
      });
      await controller.load();
      await waitFor(() =>
        expect(
          controller.getState().childSessionsById.ses_child?.loadState.type,
        ).toBe("ready"),
      );
      eventSource.emit({
        type: "permission.asked",
        sessionId,
        properties: {
          id: "perm_offline",
          sessionID: sessionId,
          permission: "fs.write",
          metadata: {},
        },
        raw: {},
      });
      eventSource.emit({
        type: "question.asked",
        sessionId,
        properties: {
          id: "question_offline",
          sessionID: sessionId,
          questions: [],
        },
        raw: {},
      });
      const state = () =>
        sessionId === "ses_parent"
          ? controller.getState()
          : controller.getState().childSessionsById.ses_child!;
      expect(
        state().interactions.permissions.pending.perm_offline,
      ).toBeDefined();
      expect(
        state().interactions.questions.pending.question_offline,
      ).toBeDefined();

      eventSource.emit(streamReconnected);

      await waitFor(() => {
        expect(
          state().interactions.permissions.pending.perm_offline,
        ).toBeUndefined();
        expect(
          state().interactions.questions.pending.question_offline,
        ).toBeUndefined();
      });
      expect(state().loadState.type).toBe("loading");
    },
  );

  it("preserves equivalent pending interactions across reconnect", async () => {
    const eventSource = createEventSource();
    const permission = {
      id: "perm_1",
      sessionID: "ses_1",
      permission: "fs.read",
      metadata: { title: "Read file" },
    };
    const question = {
      id: "question_1",
      sessionID: "ses_1",
      questions: [{ header: "Continue", question: "Continue?" }],
    };
    const client = createReconnectClient({
      permissions: vi.fn().mockResolvedValue({ data: [permission] }),
      questions: vi.fn().mockResolvedValue({ data: [question] }),
    });
    const controller = new OpenCodeThreadController(
      client as never,
      () => eventSource,
      "ses_1",
    );
    controller.subscribe(vi.fn());
    eventSource.emit({
      type: "permission.asked",
      sessionId: "ses_1",
      properties: permission,
      raw: {},
    });
    eventSource.emit({
      type: "question.asked",
      sessionId: "ses_1",
      properties: question,
      raw: {},
    });
    const pendingPermission =
      controller.getState().interactions.permissions.pending.perm_1;
    const pendingQuestion =
      controller.getState().interactions.questions.pending.question_1;

    eventSource.emit(streamReconnected);
    await waitFor(() => {
      expect(client.permission.list).toHaveBeenCalledTimes(1);
      expect(client.question.list).toHaveBeenCalledTimes(1);
    });

    expect(controller.getState().interactions.permissions.pending.perm_1).toBe(
      pendingPermission,
    );
    expect(
      controller.getState().interactions.questions.pending.question_1,
    ).toBe(pendingQuestion);
  });

  it.each(["constructor", "toString", "__proto__"])(
    "reconciles the prototype-named interaction id %s across reconnect",
    async (id) => {
      const permission = {
        id,
        sessionID: "ses_1",
        permission: "fs.read",
        metadata: { title: "Read file" },
      };
      const question = {
        id,
        sessionID: "ses_1",
        questions: [{ header: "Continue", question: "Continue?" }],
      };
      const createSubject = () => {
        const eventSource = createEventSource();
        const client = createReconnectClient({
          permissions: vi.fn().mockResolvedValue({ data: [permission] }),
          questions: vi.fn().mockResolvedValue({ data: [question] }),
        });
        const controller = new OpenCodeThreadController(
          client as never,
          () => eventSource,
          "ses_1",
        );
        controller.subscribe(vi.fn());
        return { client, controller, eventSource };
      };
      const reconnect = async (
        subject: ReturnType<typeof createSubject>,
      ): Promise<void> => {
        subject.eventSource.emit(streamReconnected);
        await waitFor(() => {
          expect(subject.client.permission.list).toHaveBeenCalledTimes(1);
          expect(subject.client.question.list).toHaveBeenCalledTimes(1);
        });
      };
      const askPermission = (subject: ReturnType<typeof createSubject>) => {
        subject.eventSource.emit({
          type: "permission.asked",
          sessionId: "ses_1",
          properties: permission,
          raw: {},
        });
      };
      const askQuestion = (subject: ReturnType<typeof createSubject>) => {
        subject.eventSource.emit({
          type: "question.asked",
          sessionId: "ses_1",
          properties: question,
          raw: {},
        });
      };

      const active = createSubject();
      await reconnect(active);
      expect(
        Object.hasOwn(
          active.controller.getState().interactions.permissions.pending,
          id,
        ),
      ).toBe(true);
      expect(
        Object.hasOwn(
          active.controller.getState().interactions.questions.pending,
          id,
        ),
      ).toBe(true);

      const pending = createSubject();
      askPermission(pending);
      askQuestion(pending);
      const pendingPermission =
        pending.controller.getState().interactions.permissions.pending[id];
      const pendingQuestion =
        pending.controller.getState().interactions.questions.pending[id];
      await reconnect(pending);
      expect(
        pending.controller.getState().interactions.permissions.pending[id],
      ).toBe(pendingPermission);
      expect(
        pending.controller.getState().interactions.questions.pending[id],
      ).toBe(pendingQuestion);

      const resolved = createSubject();
      askPermission(resolved);
      resolved.eventSource.emit({
        type: "permission.replied",
        sessionId: "ses_1",
        properties: { requestID: id, reply: "once" },
        raw: {},
      });
      await reconnect(resolved);
      expect(
        Object.hasOwn(
          resolved.controller.getState().interactions.permissions.pending,
          id,
        ),
      ).toBe(false);
      expect(
        Object.hasOwn(
          resolved.controller.getState().interactions.permissions.resolved,
          id,
        ),
      ).toBe(true);

      const answered = createSubject();
      askQuestion(answered);
      answered.eventSource.emit({
        type: "question.replied",
        sessionId: "ses_1",
        properties: { requestID: id, answers: [] },
        raw: {},
      });
      await reconnect(answered);
      expect(
        Object.hasOwn(
          answered.controller.getState().interactions.questions.pending,
          id,
        ),
      ).toBe(false);
      expect(
        Object.hasOwn(
          answered.controller.getState().interactions.questions.answered,
          id,
        ),
      ).toBe(true);

      const rejected = createSubject();
      askQuestion(rejected);
      rejected.eventSource.emit({
        type: "question.rejected",
        sessionId: "ses_1",
        properties: { requestID: id },
        raw: {},
      });
      await reconnect(rejected);
      expect(
        Object.hasOwn(
          rejected.controller.getState().interactions.questions.pending,
          id,
        ),
      ).toBe(false);
      expect(
        Object.hasOwn(
          rejected.controller.getState().interactions.questions.rejected,
          id,
        ),
      ).toBe(true);
    },
  );

  it("refreshes pending reconnect interactions with the latest payload", async () => {
    const eventSource = createEventSource();
    const client = createReconnectClient({
      permissions: vi.fn().mockResolvedValue({
        data: [
          {
            id: "perm_1",
            sessionID: "ses_1",
            permission: "fs.write",
            metadata: { title: "Current permission" },
          },
        ],
      }),
      questions: vi.fn().mockResolvedValue({
        data: [
          {
            id: "question_1",
            sessionID: "ses_1",
            questions: [{ header: "Current question", question: "Continue?" }],
          },
        ],
      }),
    });
    const controller = new OpenCodeThreadController(
      client as never,
      () => eventSource,
      "ses_1",
    );
    controller.subscribe(vi.fn());
    eventSource.emit({
      type: "permission.asked",
      sessionId: "ses_1",
      properties: {
        id: "perm_1",
        sessionID: "ses_1",
        permission: "fs.read",
        metadata: { title: "Stale permission" },
      },
      raw: {},
    });
    eventSource.emit({
      type: "question.asked",
      sessionId: "ses_1",
      properties: {
        id: "question_1",
        sessionID: "ses_1",
        questions: [{ header: "Stale question", question: "Wait?" }],
      },
      raw: {},
    });

    eventSource.emit(streamReconnected);

    await waitFor(() => {
      expect(
        controller.getState().interactions.permissions.pending.perm_1?.title,
      ).toBe("Current permission");
      expect(
        controller.getState().interactions.questions.pending.question_1
          ?.questions[0]?.header,
      ).toBe("Current question");
    });
  });

  it("does not refetch a loaded child when the parent re-attaches", async () => {
    const eventSource = createEventSource();
    const messages = vi.fn(({ sessionID }: { sessionID: string }) =>
      Promise.resolve({
        data:
          sessionID === "ses_parent"
            ? [
                createTaskMessage("ses_parent", "parent-assistant", [
                  "ses_child",
                ]),
              ]
            : [],
      }),
    );
    const client = createSessionClient(messages);
    const controller = new OpenCodeThreadController(
      client as never,
      () => eventSource,
      "ses_parent",
    );

    await controller.load();
    const unsubscribe = controller.subscribe(vi.fn());
    await waitFor(() => {
      expect(
        controller.getState().childSessionsById.ses_child?.loadState.type,
      ).toBe("ready");
    });

    const callsAfterFirstAttach = messages.mock.calls.length;

    unsubscribe();
    const resubscribe = controller.subscribe(vi.fn());

    expect(messages.mock.calls.length).toBe(callsAfterFirstAttach);
    expect(
      controller.getState().childSessionsById.ses_child?.loadState.type,
    ).toBe("ready");

    resubscribe();
  });

  it("reports a child discovered on a live thread as loading before its history resolves", async () => {
    const eventSource = createEventSource();
    let resolveChildMessages: ((value: unknown) => void) | undefined;
    const messages = vi.fn(({ sessionID }: { sessionID: string }) => {
      if (sessionID === "ses_parent") return Promise.resolve({ data: [] });
      return new Promise((resolve) => {
        resolveChildMessages = resolve;
      });
    });
    const client = createSessionClient(messages);
    const controller = new OpenCodeThreadController(
      client as never,
      () => eventSource,
      "ses_parent",
    );
    const unsubscribe = controller.subscribe(vi.fn());

    await controller.load();

    eventSource.emit({
      type: "message.updated",
      sessionId: "ses_parent",
      properties: {
        info: {
          id: "parent-assistant",
          role: "assistant",
          sessionID: "ses_parent",
          parentID: "parent-user",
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
        },
      },
      raw: {},
    });
    eventSource.emit({
      type: "message.part.updated",
      sessionId: "ses_parent",
      properties: {
        part: {
          id: "parent-task",
          callID: "parent-call",
          sessionID: "ses_parent",
          messageID: "parent-assistant",
          type: "tool",
          tool: "task",
          state: {
            status: "running",
            input: { description: "Inspect" },
            metadata: { sessionId: "ses_child" },
            time: { start: 1 },
          },
        },
      },
      raw: {},
    });

    expect(
      controller.getState().childSessionsById.ses_child?.loadState.type,
    ).toBe("loading");

    resolveChildMessages?.({ data: [] });

    await waitFor(() => {
      expect(
        controller.getState().childSessionsById.ses_child?.loadState.type,
      ).toBe("ready");
    });

    unsubscribe();
  });

  it("loads parallel and recursive Task child sessions without following ancestor cycles", async () => {
    const eventSource = createEventSource();
    const messagesBySessionId: Record<string, unknown[]> = {
      ses_parent: [
        createTaskMessage("ses_parent", "parent-assistant", [
          "ses_child_a",
          "ses_child_b",
        ]),
      ],
      ses_child_a: [
        createTaskMessage("ses_child_a", "child-a-assistant", [
          "ses_grandchild",
        ]),
      ],
      ses_child_b: [],
      ses_grandchild: [
        createTaskMessage("ses_grandchild", "grandchild-assistant", [
          "ses_parent",
        ]),
      ],
    };
    const client = {
      session: {
        get: vi.fn(({ sessionID }: { sessionID: string }) =>
          Promise.resolve({
            data: { id: sessionID, title: sessionID, time: {} },
          }),
        ),
        messages: vi.fn(({ sessionID }: { sessionID: string }) =>
          Promise.resolve({ data: messagesBySessionId[sessionID] ?? [] }),
        ),
      },
    };
    const controller = new OpenCodeThreadController(
      client as never,
      () => eventSource,
      "ses_parent",
    );
    const unsubscribe = controller.subscribe(vi.fn());

    await controller.load();

    await waitFor(() => {
      expect(client.session.messages).toHaveBeenCalledTimes(4);
      expect(
        controller.getState().childSessionsById.ses_child_a?.childSessionsById
          .ses_grandchild?.loadState.type,
      ).toBe("ready");
    });
    expect(Object.keys(controller.getState().childSessionsById).sort()).toEqual(
      ["ses_child_a", "ses_child_b"],
    );
    expect(
      client.session.messages.mock.calls.map(([request]) => request.sessionID),
    ).toEqual(
      expect.arrayContaining([
        "ses_parent",
        "ses_child_a",
        "ses_child_b",
        "ses_grandchild",
      ]),
    );
    expect(
      controller.getState().childSessionsById.ses_child_a?.childSessionsById
        .ses_grandchild?.childSessionsById,
    ).toEqual({});
    expect(eventSource.subscribe).toHaveBeenCalledTimes(4);

    unsubscribe();

    expect(eventSource.unsubscribe).toHaveBeenCalledTimes(4);
  });

  const createRunningTaskController = () => {
    const eventSource = createEventSource();
    const taskMessage = createTaskMessage("ses_parent", "parent-assistant", []);
    const { finish: _finish, ...info } = taskMessage.info;
    const parentMessage = {
      info,
      parts: [
        {
          id: "parent-task",
          callID: "parent-call",
          sessionID: "ses_parent",
          messageID: "parent-assistant",
          type: "tool",
          tool: "task",
          state: {
            status: "running",
            input: { description: "Inspect" },
            metadata: { sessionId: "ses_child" },
            time: { start: 1 },
          },
        },
      ],
    };
    const client = {
      session: {
        get: vi.fn(({ sessionID }: { sessionID: string }) =>
          Promise.resolve({
            data: { id: sessionID, title: sessionID, time: {} },
          }),
        ),
        messages: vi.fn(({ sessionID }: { sessionID: string }) =>
          Promise.resolve({
            data: sessionID === "ses_parent" ? [parentMessage] : [],
          }),
        ),
      },
    };
    const controller = new OpenCodeThreadController(
      client as never,
      () => eventSource,
      "ses_parent",
    );
    return { eventSource, controller };
  };

  it("routes live child-session events into the nested state", async () => {
    const { eventSource, controller } = createRunningTaskController();
    const listener = vi.fn();
    const unsubscribe = controller.subscribe(listener);

    await controller.load();
    await waitFor(() => {
      expect(
        controller.getState().childSessionsById.ses_child?.loadState.type,
      ).toBe("ready");
    });
    expect(Object.getPrototypeOf(controller.getState().childSessionsById)).toBe(
      null,
    );
    listener.mockClear();

    eventSource.emit({
      type: "message.updated",
      sessionId: "ses_child",
      properties: {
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
        },
      },
      raw: {},
    });
    eventSource.emit({
      type: "message.part.updated",
      sessionId: "ses_child",
      properties: {
        part: {
          id: "child-text",
          sessionID: "ses_child",
          messageID: "child-assistant",
          type: "text",
          text: "Live child output",
        },
      },
      raw: {},
    });

    expect(
      controller.getState().childSessionsById.ses_child?.messagesById[
        "child-assistant"
      ]?.parts,
    ).toMatchObject([{ type: "text", text: "Live child output" }]);
    expect(listener).toHaveBeenCalled();

    unsubscribe();
  });

  it("removes a child controller when its Task part is removed", async () => {
    const { eventSource, controller } = createRunningTaskController();
    const unsubscribe = controller.subscribe(vi.fn());

    await controller.load();
    await waitFor(() => {
      expect(
        controller.getState().childSessionsById.ses_child?.loadState.type,
      ).toBe("ready");
    });

    eventSource.emit({
      type: "message.part.removed",
      sessionId: "ses_parent",
      properties: {
        messageID: "parent-assistant",
        partID: "parent-task",
      },
      raw: {},
    });

    expect(controller.getState().childSessionsById).toEqual({});
    expect(Object.getPrototypeOf(controller.getState().childSessionsById)).toBe(
      null,
    );
    expect(eventSource.unsubscribe).toHaveBeenCalledTimes(1);

    unsubscribe();

    expect(eventSource.unsubscribe).toHaveBeenCalledTimes(2);
  });

  it("keeps a child controller while another Task part references it", async () => {
    const eventSource = createEventSource();
    const client = {
      session: {
        get: vi.fn(({ sessionID }: { sessionID: string }) =>
          Promise.resolve({
            data: { id: sessionID, title: sessionID, time: {} },
          }),
        ),
        messages: vi.fn(({ sessionID }: { sessionID: string }) =>
          Promise.resolve({
            data:
              sessionID === "ses_parent"
                ? [
                    createTaskMessage("ses_parent", "parent-assistant", [
                      "ses_child",
                      "ses_child",
                    ]),
                  ]
                : [],
          }),
        ),
      },
    };
    const controller = new OpenCodeThreadController(
      client as never,
      () => eventSource,
      "ses_parent",
    );
    const unsubscribe = controller.subscribe(vi.fn());

    await controller.load();
    await waitFor(() => {
      expect(
        controller.getState().childSessionsById.ses_child?.loadState.type,
      ).toBe("ready");
    });

    eventSource.emit({
      type: "message.part.removed",
      sessionId: "ses_parent",
      properties: {
        messageID: "parent-assistant",
        partID: "parent-assistant-task-0",
      },
      raw: {},
    });

    expect(controller.getState().childSessionsById.ses_child).toBeDefined();
    expect(eventSource.unsubscribe).not.toHaveBeenCalled();

    eventSource.emit({
      type: "message.part.removed",
      sessionId: "ses_parent",
      properties: {
        messageID: "parent-assistant",
        partID: "parent-assistant-task-1",
      },
      raw: {},
    });

    expect(controller.getState().childSessionsById).toEqual({});
    expect(eventSource.unsubscribe).toHaveBeenCalledTimes(1);

    unsubscribe();
  });

  it("does not attach descendants from a removed Task's in-flight history", async () => {
    const eventSource = createEventSource();
    const childMessages = createDeferred<{ data: unknown[] }>();
    const messages = vi.fn(({ sessionID }: { sessionID: string }) => {
      if (sessionID === "ses_parent") {
        return Promise.resolve({
          data: [
            createTaskMessage("ses_parent", "parent-assistant", ["ses_child"]),
          ],
        });
      }
      if (sessionID === "ses_child") return childMessages.promise;
      return Promise.resolve({ data: [] });
    });
    const client = createSessionClient(messages);
    const controller = new OpenCodeThreadController(
      client as never,
      () => eventSource,
      "ses_parent",
    );
    const unsubscribe = controller.subscribe(vi.fn());

    await controller.load();
    await waitFor(() => {
      expect(messages).toHaveBeenCalledTimes(2);
      expect(eventSource.subscribe).toHaveBeenCalledTimes(2);
    });

    eventSource.emit({
      type: "message.part.removed",
      sessionId: "ses_parent",
      properties: {
        messageID: "parent-assistant",
        partID: "parent-assistant-task-0",
      },
      raw: {},
    });

    childMessages.resolve({
      data: [
        createTaskMessage("ses_child", "child-assistant", ["ses_grandchild"]),
      ],
    });
    await new Promise((resolve) => setTimeout(resolve, 0));

    expect(messages).toHaveBeenCalledTimes(2);
    expect(eventSource.subscribe).toHaveBeenCalledTimes(2);
    expect(eventSource.unsubscribe).toHaveBeenCalledTimes(1);

    unsubscribe();

    expect(eventSource.unsubscribe).toHaveBeenCalledTimes(2);
  });

  const createReconnectingController = () => {
    const eventSource = createEventSource();
    const client = createReconnectClient();
    const controller = new OpenCodeThreadController(
      client as never,
      () => eventSource,
      "ses_1",
    );
    controller.subscribe(vi.fn());
    return { eventSource, client, controller };
  };

  it("re-syncs history and status when the stream reconnects", async () => {
    const { eventSource, client, controller } = createReconnectingController();

    eventSource.emit({
      type: "session.status",
      sessionId: "ses_1",
      properties: { status: { type: "busy" } },
      raw: {},
    });

    expect(controller.getState().sessionStatus).toMatchObject({
      type: "busy",
    });

    eventSource.emit(streamReconnected);

    await waitFor(() => {
      expect(controller.getState().sessionStatus).toMatchObject({
        type: "idle",
      });
    });
    expect(controller.getState().runState).toMatchObject({ type: "idle" });
    expect(client.session.status).toHaveBeenCalledTimes(1);
    expect(client.session.get).toHaveBeenCalledTimes(1);
    expect(client.session.messages).toHaveBeenCalledTimes(1);
  });

  it("keeps a busy status the server still reports after reconnect", async () => {
    const eventSource = createEventSource();
    const client = createReconnectClient({
      status: vi.fn().mockResolvedValue({ data: { ses_1: { type: "busy" } } }),
    });
    const controller = new OpenCodeThreadController(
      client as never,
      () => eventSource,
      "ses_1",
    );
    controller.subscribe(vi.fn());

    eventSource.emit(streamReconnected);

    await waitFor(() => {
      expect(controller.getState().sessionStatus).toMatchObject({
        type: "busy",
      });
    });
    expect(controller.getState().runState).toMatchObject({
      type: "streaming",
    });
  });

  it("keeps the active run when a background history refresh fails", async () => {
    const eventSource = createEventSource();
    const get = vi.fn().mockRejectedValue(new Error("history unavailable"));
    const client = createReconnectClient({ get });
    const controller = new OpenCodeThreadController(
      client as never,
      () => eventSource,
      "ses_1",
    );
    controller.subscribe(vi.fn());

    eventSource.emit({
      type: "session.status",
      sessionId: "ses_1",
      properties: { status: { type: "busy" } },
      raw: {},
    });
    eventSource.emit({
      type: "session.compacted",
      sessionId: "ses_1",
      properties: {},
      raw: {},
    });

    await waitFor(() => expect(get).toHaveBeenCalledOnce());
    await new Promise((resolve) => setTimeout(resolve, 0));

    expect(controller.getState().loadState).toMatchObject({ type: "error" });
    expect(controller.getState().runState).toMatchObject({ type: "streaming" });
  });

  it("coalesces background history refreshes", async () => {
    const eventSource = createEventSource();
    const firstSession = createDeferred<{ data: unknown }>();
    const firstMessages = createDeferred<{ data: unknown[] }>();
    const secondSession = createDeferred<{ data: unknown }>();
    const secondMessages = createDeferred<{ data: unknown[] }>();
    const get = vi
      .fn()
      .mockReturnValueOnce(firstSession.promise)
      .mockReturnValueOnce(secondSession.promise);
    const listMessages = vi
      .fn()
      .mockReturnValueOnce(firstMessages.promise)
      .mockReturnValueOnce(secondMessages.promise);
    const client = createReconnectClient({
      get,
      messages: listMessages,
    });
    const controller = new OpenCodeThreadController(
      client as never,
      () => eventSource,
      "ses_1",
    );
    controller.subscribe(vi.fn());

    const compacted: OpenCodeServerEvent = {
      type: "session.compacted",
      sessionId: "ses_1",
      properties: {},
      raw: {},
    };
    eventSource.emit(compacted);
    eventSource.emit(compacted);

    expect(get).toHaveBeenCalledOnce();
    expect(listMessages).toHaveBeenCalledOnce();

    firstSession.resolve({ data: { id: "stale_session", time: {} } });
    firstMessages.resolve({ data: [] });
    await waitFor(() => expect(get).toHaveBeenCalledTimes(2));
    expect(listMessages).toHaveBeenCalledTimes(2);
    expect(controller.getState().loadState).toMatchObject({ type: "loading" });
    expect(controller.getState().session).toBeNull();

    secondSession.resolve({ data: { id: "fresh_session", time: {} } });
    secondMessages.resolve({ data: [] });
    await waitFor(() =>
      expect(controller.getState().loadState).toMatchObject({ type: "ready" }),
    );
    expect(controller.getState().session).toMatchObject({
      id: "fresh_session",
    });
  });

  it("uses an explicit refresh to satisfy a queued background refresh", async () => {
    const eventSource = createEventSource();
    const firstSession = createDeferred<{ data: unknown }>();
    const firstMessages = createDeferred<{ data: unknown[] }>();
    const secondSession = createDeferred<{ data: unknown }>();
    const secondMessages = createDeferred<{ data: unknown[] }>();
    const get = vi
      .fn()
      .mockReturnValueOnce(firstSession.promise)
      .mockReturnValueOnce(secondSession.promise);
    const listMessages = vi
      .fn()
      .mockReturnValueOnce(firstMessages.promise)
      .mockReturnValueOnce(secondMessages.promise);
    const controller = new OpenCodeThreadController(
      createReconnectClient({ get, messages: listMessages }) as never,
      () => eventSource,
      "ses_1",
    );
    controller.subscribe(vi.fn());

    const compacted: OpenCodeServerEvent = {
      type: "session.compacted",
      sessionId: "ses_1",
      properties: {},
      raw: {},
    };
    eventSource.emit(compacted);
    eventSource.emit(compacted);
    const refresh = controller.refresh();

    firstSession.resolve({ data: { id: "stale_session", time: {} } });
    firstMessages.resolve({ data: [] });
    secondSession.resolve({ data: { id: "fresh_session", time: {} } });
    secondMessages.resolve({ data: [] });
    await refresh;

    expect(get).toHaveBeenCalledTimes(2);
    expect(listMessages).toHaveBeenCalledTimes(2);
    expect(controller.getState().loadState).toMatchObject({ type: "ready" });
    expect(controller.getState().session).toMatchObject({
      id: "fresh_session",
    });
  });

  it("keeps current state when the status endpoint is unavailable", async () => {
    const eventSource = createEventSource();
    const client = createReconnectClient({
      status: vi.fn().mockRejectedValue(new Error("404")),
    });
    const controller = new OpenCodeThreadController(
      client as never,
      () => eventSource,
      "ses_1",
    );
    controller.subscribe(vi.fn());

    eventSource.emit({
      type: "session.status",
      sessionId: "ses_1",
      properties: { status: { type: "busy" } },
      raw: {},
    });

    eventSource.emit(streamReconnected);

    await waitFor(() => {
      expect(client.session.get).toHaveBeenCalledTimes(1);
      expect(client.session.status).toHaveBeenCalledTimes(1);
    });
    await new Promise((resolve) => setTimeout(resolve, 0));

    expect(controller.getState().sessionStatus).toMatchObject({
      type: "busy",
    });
  });

  it("keeps current state when reconnect probes fail via throwOnError", async () => {
    const eventSource = createEventSource();
    const status = rejectWhenThrowing(new Error("boom"));
    const permissions = rejectWhenThrowing(new Error("boom"));
    const questions = rejectWhenThrowing(new Error("boom"));
    const client = createReconnectClient({ status, permissions, questions });
    const controller = new OpenCodeThreadController(
      client as never,
      () => eventSource,
      "ses_1",
    );
    controller.subscribe(vi.fn());

    eventSource.emit({
      type: "session.status",
      sessionId: "ses_1",
      properties: { status: { type: "busy" } },
      raw: {},
    });

    eventSource.emit(streamReconnected);

    await waitFor(() => {
      expect(status).toHaveBeenCalledWith(undefined, { throwOnError: true });
      expect(permissions).toHaveBeenCalledWith(undefined, {
        throwOnError: true,
      });
      expect(questions).toHaveBeenCalledWith(undefined, {
        throwOnError: true,
      });
    });
    await new Promise((resolve) => setTimeout(resolve, 0));

    expect(controller.getState().sessionStatus).toMatchObject({
      type: "busy",
    });
  });

  it("re-surfaces pending permissions and questions after reconnect", async () => {
    const eventSource = createEventSource();
    const client = createReconnectClient({
      permissions: vi.fn().mockResolvedValue({
        data: [
          {
            id: "perm_1",
            sessionID: "ses_1",
            permission: "fs.write",
            metadata: {},
          },
          {
            id: "perm_2",
            sessionID: "ses_other",
            permission: "fs.write",
            metadata: {},
          },
        ],
      }),
      questions: vi.fn().mockResolvedValue({
        data: [
          { id: "q_1", sessionID: "ses_1", questions: [] },
          { id: "q_2", sessionID: "ses_other", questions: [] },
        ],
      }),
    });
    const controller = new OpenCodeThreadController(
      client as never,
      () => eventSource,
      "ses_1",
    );
    controller.subscribe(vi.fn());

    eventSource.emit(streamReconnected);

    await waitFor(() => {
      expect(
        Object.keys(controller.getState().interactions.permissions.pending),
      ).toEqual(["perm_1"]);
      expect(
        Object.keys(controller.getState().interactions.questions.pending),
      ).toEqual(["q_1"]);
    });
  });

  it("does not restore a permission answered while reconnect recovery is pending", async () => {
    const eventSource = createEventSource();
    const permissions = createDeferred<{ data: PermissionRequest[] }>();
    const request = {
      id: "perm_1",
      sessionID: "ses_1",
      permission: "fs.write",
      metadata: {},
    } as PermissionRequest;
    const client = createReconnectClient({
      permissions: vi.fn(() => permissions.promise),
    });
    const controller = new OpenCodeThreadController(
      client as never,
      () => eventSource,
      "ses_1",
    );
    controller.subscribe(vi.fn());
    eventSource.emit({
      type: "permission.asked",
      sessionId: "ses_1",
      properties: request,
      raw: {},
    });

    eventSource.emit(streamReconnected);
    eventSource.emit({
      type: "permission.replied",
      sessionId: "ses_1",
      properties: { requestID: "perm_1", reply: "once" },
      raw: {},
    });
    permissions.resolve({ data: [request] });
    await new Promise((resolve) => setTimeout(resolve, 0));

    expect(
      controller.getState().interactions.permissions.pending.perm_1,
    ).toBeUndefined();
  });

  it("keeps answer positions when a question reply contains invalid values", async () => {
    const eventSource = createEventSource();
    const { info } = createTaskMessage("ses_1", "assistant-1", []);
    const part = {
      id: "part-1",
      callID: "call-1",
      sessionID: "ses_1",
      messageID: info.id,
      type: "tool",
      tool: "request_user_input",
      state: { status: "pending", input: {}, raw: "" },
    };
    const client = createReconnectClient({
      messages: vi.fn().mockResolvedValue({ data: [{ info, parts: [part] }] }),
    });
    const controller = new OpenCodeThreadController(
      client as never,
      () => eventSource,
      "ses_1",
    );
    onTestFinished(controller.subscribe(vi.fn()));
    await controller.load();
    const request = createQuestionRequest({
      tool: { messageID: info.id, callID: part.callID },
      questions: [
        { question: "Files?", header: "Files", options: [] },
        {
          question: "Continue?",
          header: "Confirm",
          options: [{ label: "Yes", description: "Proceed" }],
        },
      ],
    });
    eventSource.emit({
      type: "question.asked",
      sessionId: "ses_1",
      properties: request,
      raw: {},
    });
    eventSource.emit({
      type: "question.replied",
      sessionId: "ses_1",
      properties: {
        requestID: request.id,
        answers: ["bad", [null, 42, "Yes", "notes"]],
      },
      raw: {},
    });
    const state = controller.getState();
    expect(state.interactions.questions.answered[request.id]?.answers).toEqual([
      [],
      ["Yes", "notes"],
    ]);
    expect(projectOpenCodeThreadMessages(state)[0]?.content[0]).toMatchObject({
      approval: {
        approved: true,
        answers: { "1": { optionIds: ["Yes"], text: "notes" } },
      },
    });
  });

  it("does not restore a question answered while reconnect recovery is pending", async () => {
    const eventSource = createEventSource();
    const questions = createDeferred<{ data: QuestionRequest[] }>();
    const request = {
      id: "q_1",
      sessionID: "ses_1",
      questions: [],
    } as QuestionRequest;
    const client = createReconnectClient({
      questions: vi.fn(() => questions.promise),
    });
    const controller = new OpenCodeThreadController(
      client as never,
      () => eventSource,
      "ses_1",
    );
    controller.subscribe(vi.fn());
    eventSource.emit({
      type: "question.asked",
      sessionId: "ses_1",
      properties: request,
      raw: {},
    });

    eventSource.emit(streamReconnected);
    eventSource.emit({
      type: "question.replied",
      sessionId: "ses_1",
      properties: { requestID: "q_1", answers: [] },
      raw: {},
    });
    questions.resolve({ data: [request] });
    await new Promise((resolve) => setTimeout(resolve, 0));

    expect(
      controller.getState().interactions.questions.pending.q_1,
    ).toBeUndefined();
  });

  it.each(["permission", "question"] as const)(
    "does not restore a $kind after a malformed terminal event during recovery",
    async (kind) => {
      const eventSource = createEventSource();
      const list = createDeferred<{ data: unknown[] }>();
      const isPermission = kind === "permission";
      const request = isPermission
        ? {
            id: "perm_1",
            sessionID: "ses_1",
            permission: "fs.write",
            metadata: {},
          }
        : { id: "q_1", sessionID: "ses_1", questions: [] };
      const client = createReconnectClient(
        isPermission
          ? { permissions: vi.fn(() => list.promise) }
          : { questions: vi.fn(() => list.promise) },
      );
      const controller = new OpenCodeThreadController(
        client as never,
        () => eventSource,
        "ses_1",
      );
      controller.subscribe(vi.fn());
      eventSource.emit({
        type: isPermission ? "permission.asked" : "question.asked",
        sessionId: "ses_1",
        properties: request,
        raw: {},
      } as never);

      eventSource.emit(streamReconnected);
      eventSource.emit({
        type: isPermission ? "permission.replied" : "question.replied",
        sessionId: "ses_1",
        properties: isPermission
          ? { requestID: request.id, reply: "unsupported" }
          : { requestID: request.id, answers: null },
        raw: {},
      } as never);
      list.resolve({ data: [request] });
      await new Promise((resolve) => setTimeout(resolve, 0));

      const pending = isPermission
        ? controller.getState().interactions.permissions.pending
        : controller.getState().interactions.questions.pending;
      expect(pending[request.id]).toBeUndefined();
    },
  );

  it.each(["permission", "question"] as const)(
    "keeps a pending $kind when reconnect recovery has no array body",
    async (kind) => {
      const eventSource = createEventSource();
      const list = createDeferred<{ data: unknown }>();
      const isPermission = kind === "permission";
      const request = isPermission
        ? {
            id: "perm_1",
            sessionID: "ses_1",
            permission: "fs.write",
            metadata: {},
          }
        : { id: "q_1", sessionID: "ses_1", questions: [] };
      const client = createReconnectClient(
        isPermission
          ? { permissions: vi.fn(() => list.promise) }
          : { questions: vi.fn(() => list.promise) },
      );
      const controller = new OpenCodeThreadController(
        client as never,
        () => eventSource,
        "ses_1",
      );
      controller.subscribe(vi.fn());
      eventSource.emit({
        type: isPermission ? "permission.asked" : "question.asked",
        sessionId: "ses_1",
        properties: request,
        raw: {},
      } as never);

      eventSource.emit(streamReconnected);
      list.resolve({ data: undefined });
      await new Promise((resolve) => setTimeout(resolve, 0));

      const pending = isPermission
        ? controller.getState().interactions.permissions.pending
        : controller.getState().interactions.questions.pending;
      expect(pending[request.id]).toBeDefined();
    },
  );

  it.each(["permission", "question"] as const)(
    "keeps all pending $kind interactions when a recovery item is malformed",
    async (kind) => {
      const eventSource = createEventSource();
      const list = createDeferred<{ data: unknown[] }>();
      const isPermission = kind === "permission";
      const first = isPermission
        ? createPermissionRequest({ id: "first" })
        : createQuestionRequest({ id: "first" });
      const second = isPermission
        ? createPermissionRequest({ id: "second" })
        : createQuestionRequest({ id: "second" });
      const client = createReconnectClient(
        isPermission
          ? { permissions: vi.fn(() => list.promise) }
          : { questions: vi.fn(() => list.promise) },
      );
      const controller = new OpenCodeThreadController(
        client as never,
        () => eventSource,
        "ses_1",
      );
      controller.subscribe(vi.fn());
      for (const request of [first, second]) {
        eventSource.emit({
          type: isPermission ? "permission.asked" : "question.asked",
          sessionId: "ses_1",
          properties: { ...request },
          raw: {},
        });
      }
      const before = isPermission
        ? controller.getState().interactions.permissions.pending
        : controller.getState().interactions.questions.pending;

      eventSource.emit(streamReconnected);
      list.resolve({ data: [first, { id: "malformed" }] });
      await list.promise;
      await new Promise((resolve) => setTimeout(resolve, 0));

      const after = isPermission
        ? controller.getState().interactions.permissions.pending
        : controller.getState().interactions.questions.pending;
      expect(after).toBe(before);
      expect(Object.keys(after)).toEqual(["first", "second"]);
    },
  );

  it("ignores a deferred recovery response after disposal", async () => {
    const eventSource = createEventSource();
    const permissions = createDeferred<{ data: PermissionRequest[] }>();
    const client = createReconnectClient({
      permissions: vi.fn(() => permissions.promise),
    });
    const controller = new OpenCodeThreadController(
      client as never,
      () => eventSource,
      "ses_1",
    );
    controller.subscribe(vi.fn());

    eventSource.emit(streamReconnected);
    await waitFor(() => expect(client.permission.list).toHaveBeenCalled());
    controller.dispose();
    permissions.resolve({ data: [createPermissionRequest()] });
    await permissions.promise;
    await new Promise((resolve) => setTimeout(resolve, 0));

    expect(
      controller.getState().interactions.permissions.pending.perm_1,
    ).toBeUndefined();
  });

  it.each([
    { kind: "permission", id: "perm_1" },
    { kind: "question", id: "q_1" },
    { kind: "reject", id: "q_2" },
  ] as const)(
    "does not restore a missed $kind ask settled by a live event",
    async ({ kind, id }) => {
      const eventSource = createEventSource();
      const list = createDeferred<{ data: unknown[] }>();
      const isPermission = kind === "permission";
      const request = isPermission
        ? {
            id,
            sessionID: "ses_1",
            permission: "fs.write",
            metadata: {},
          }
        : { id, sessionID: "ses_1", questions: [] };
      const client = createReconnectClient(
        isPermission
          ? { permissions: vi.fn(() => list.promise) }
          : { questions: vi.fn(() => list.promise) },
      );
      const controller = new OpenCodeThreadController(
        client as never,
        () => eventSource,
        "ses_1",
      );
      controller.subscribe(vi.fn());

      eventSource.emit(streamReconnected);
      await waitFor(() =>
        expect(
          isPermission ? client.permission.list : client.question.list,
        ).toHaveBeenCalled(),
      );
      eventSource.emit(
        (kind === "permission"
          ? {
              type: "permission.replied",
              sessionId: "ses_1",
              properties: { requestID: id, reply: "once" },
              raw: {},
            }
          : kind === "question"
            ? {
                type: "question.replied",
                sessionId: "ses_1",
                properties: { requestID: id, answers: [] },
                raw: {},
              }
            : {
                type: "question.rejected",
                sessionId: "ses_1",
                properties: { requestID: id },
                raw: {},
              }) as never,
      );

      list.resolve({ data: [request] });
      await new Promise((resolve) => setTimeout(resolve, 0));

      expect(
        isPermission
          ? controller.getState().interactions.permissions.pending[id]
          : controller.getState().interactions.questions.pending[id],
      ).toBeUndefined();
    },
  );

  it.each([
    { kind: "permission", terminal: "permission.replied" },
    { kind: "question", terminal: "question.replied" },
    { kind: "reject", terminal: "question.rejected" },
  ] as const)(
    "settles a root $kind asked before recovery without surfacing it as pending",
    async ({ kind, terminal }) => {
      const eventSource = createEventSource();
      const list = createDeferred<{ data: unknown[] }>();
      const permission = createPermissionRequest();
      const question = createQuestionRequest();
      const isPermission = kind === "permission";
      const request = isPermission ? permission : question;
      const client = createReconnectClient(
        isPermission
          ? { permissions: vi.fn(() => list.promise) }
          : { questions: vi.fn(() => list.promise) },
      );
      const controller = new OpenCodeThreadController(
        client as never,
        () => eventSource,
        "ses_1",
      );
      let surfacedAsPending = false;
      controller.subscribe(() => {
        const { permissions, questions } = controller.getState().interactions;
        if ((isPermission ? permissions : questions).pending[request.id]) {
          surfacedAsPending = true;
        }
      });
      await controller.load();

      eventSource.emit(streamReconnected);
      await waitFor(() =>
        expect(
          isPermission ? client.permission.list : client.question.list,
        ).toHaveBeenCalled(),
      );
      eventSource.emit({
        type: terminal,
        sessionId: "ses_1",
        properties: isPermission
          ? { requestID: request.id, reply: "once" }
          : kind === "question"
            ? { requestID: request.id, answers: [["yes"]] }
            : { requestID: request.id },
        raw: {},
      });
      list.resolve({ data: [request] });

      await waitFor(() => {
        const interactions = controller.getState().interactions;
        const record = isPermission
          ? interactions.permissions.resolved[request.id]
          : kind === "question"
            ? interactions.questions.answered[request.id]
            : interactions.questions.rejected[request.id];
        expect(record).toBeDefined();
        expect(
          isPermission
            ? interactions.permissions.pending[request.id]
            : interactions.questions.pending[request.id],
        ).toBeUndefined();
      });
      expect(surfacedAsPending).toBe(false);
    },
  );

  it.each(["permission", "question"] as const)(
    "preserves an unchanged $kind request during recovery",
    async (kind) => {
      const eventSource = createEventSource();
      const isPermission = kind === "permission";
      const request = isPermission
        ? {
            id: "perm_1",
            sessionID: "ses_1",
            permission: "fs.write",
            metadata: {},
          }
        : { id: "q_1", sessionID: "ses_1", questions: [] };
      const client = createReconnectClient(
        isPermission
          ? { permissions: vi.fn().mockResolvedValue({ data: [request] }) }
          : { questions: vi.fn().mockResolvedValue({ data: [request] }) },
      );
      const controller = new OpenCodeThreadController(
        client as never,
        () => eventSource,
        "ses_1",
      );
      controller.subscribe(vi.fn());
      eventSource.emit({
        type: isPermission ? "permission.asked" : "question.asked",
        sessionId: "ses_1",
        properties: request,
        raw: {},
      } as never);
      const before = isPermission
        ? controller.getState().interactions.permissions.pending[request.id]
        : controller.getState().interactions.questions.pending[request.id];

      eventSource.emit(streamReconnected);
      await waitFor(() =>
        expect(
          isPermission ? client.permission.list : client.question.list,
        ).toHaveBeenCalled(),
      );
      await new Promise((resolve) => setTimeout(resolve, 0));

      const after = isPermission
        ? controller.getState().interactions.permissions.pending[request.id]
        : controller.getState().interactions.questions.pending[request.id];
      expect(after).toBe(before);
    },
  );

  it.each([
    { kind: "permission", id: "perm_1" },
    { kind: "question", id: "q_1" },
    { kind: "reject", id: "q_2" },
  ] as const)(
    "does not restore a $kind settled through the controller during recovery",
    async ({ kind, id }) => {
      const eventSource = createEventSource();
      const list = createDeferred<{ data: unknown[] }>();
      const isPermission = kind === "permission";
      const base = createReconnectClient(
        isPermission
          ? { permissions: vi.fn(() => list.promise) }
          : { questions: vi.fn(() => list.promise) },
      );
      const client = {
        ...base,
        permission: {
          ...base.permission,
          reply: vi.fn().mockResolvedValue({ data: {} }),
        },
        question: {
          ...base.question,
          reply: vi.fn().mockResolvedValue({ data: {} }),
          reject: vi.fn().mockResolvedValue({ data: {} }),
        },
      };
      const controller = new OpenCodeThreadController(
        client as never,
        () => eventSource,
        "ses_1",
      );
      controller.subscribe(vi.fn());
      const request = isPermission
        ? {
            id,
            sessionID: "ses_1",
            permission: "fs.write",
            metadata: {},
          }
        : { id, sessionID: "ses_1", questions: [] };
      eventSource.emit({
        type: isPermission ? "permission.asked" : "question.asked",
        sessionId: "ses_1",
        properties: request,
        raw: {},
      } as never);

      eventSource.emit(streamReconnected);
      await waitFor(() =>
        expect(
          isPermission ? client.permission.list : client.question.list,
        ).toHaveBeenCalled(),
      );

      if (kind === "permission") {
        await controller.replyToPermission(id, "once" as never);
      } else if (kind === "question") {
        await controller.replyToQuestion(id, [] as never);
      } else {
        await controller.rejectQuestion(id);
      }

      list.resolve({ data: [request] });
      await new Promise((resolve) => setTimeout(resolve, 0));

      const pending = isPermission
        ? controller.getState().interactions.permissions.pending
        : controller.getState().interactions.questions.pending;
      expect(pending[id]).toBeUndefined();
    },
  );
  it("removes a permission settled while the event stream was disconnected", async () => {
    const { eventSource, controller } = createReconnectingController();
    eventSource.emit(createPermissionAskedEvent());

    eventSource.emit(streamReconnected);

    await waitFor(() => {
      expect(
        controller.getState().interactions.permissions.pending.perm_1,
      ).toBeUndefined();
    });
  });

  it.each([
    { kind: "permission", id: "perm_1", snapshotFirst: true },
    { kind: "question", id: "q_1", snapshotFirst: true },
    { kind: "reject", id: "q_2", snapshotFirst: true },
    { kind: "permission", id: "perm_1", snapshotFirst: false },
    { kind: "question", id: "q_1", snapshotFirst: false },
    { kind: "reject", id: "q_2", snapshotFirst: false },
  ] as const)(
    "keeps a $kind answer when snapshotFirst is $snapshotFirst",
    async ({ kind, id, snapshotFirst }) => {
      const eventSource = createEventSource();
      const list = createDeferred<{ data: unknown[] }>();
      const answer = createDeferred<unknown>();
      const isPermission = kind === "permission";
      const base = createReconnectClient(
        isPermission
          ? { permissions: vi.fn().mockReturnValue(list.promise) }
          : { questions: vi.fn().mockReturnValue(list.promise) },
      );
      const client = {
        ...base,
        permission: {
          ...base.permission,
          reply: vi.fn().mockReturnValue(answer.promise),
        },
        question: {
          ...base.question,
          reply: vi.fn().mockReturnValue(answer.promise),
          reject: vi.fn().mockReturnValue(answer.promise),
        },
      };
      const controller = new OpenCodeThreadController(
        client as never,
        () => eventSource,
        "ses_1",
      );
      controller.subscribe(vi.fn());

      const request = isPermission
        ? {
            id,
            sessionID: "ses_1",
            permission: "fs.write",
            metadata: {},
          }
        : { id, sessionID: "ses_1", questions: [] };
      eventSource.emit({
        type: isPermission ? "permission.asked" : "question.asked",
        sessionId: "ses_1",
        properties: request,
        raw: {},
      } as never);

      eventSource.emit(streamReconnected);
      await waitFor(() =>
        expect(
          isPermission ? client.permission.list : client.question.list,
        ).toHaveBeenCalled(),
      );

      // The user answers while the snapshot request is still in flight.
      const answering =
        kind === "permission"
          ? controller.replyToPermission(id, "once" as never)
          : kind === "question"
            ? controller.replyToQuestion(id, [] as never)
            : controller.rejectQuestion(id);

      if (snapshotFirst) {
        list.resolve({ data: [] });
        await new Promise((resolve) => setTimeout(resolve, 0));
        answer.resolve({ data: {} });
        await answering;
      } else {
        answer.resolve({ data: {} });
        await answering;
        list.resolve({ data: [request] });
        await new Promise((resolve) => setTimeout(resolve, 0));
      }

      const interactions = controller.getState().interactions;
      const settled =
        kind === "permission"
          ? interactions.permissions.resolved
          : kind === "question"
            ? interactions.questions.answered
            : interactions.questions.rejected;
      expect(settled[id]).toBeDefined();
      const pending = isPermission
        ? interactions.permissions.pending
        : interactions.questions.pending;
      expect(pending[id]).toBeUndefined();
    },
  );

  it("keeps an in-flight permission across question recovery", async () => {
    const eventSource = createEventSource();
    const permissions = createDeferred<{ data: PermissionRequest[] }>();
    const answer = createDeferred<unknown>();
    const base = createReconnectClient({
      permissions: vi.fn(() => permissions.promise),
    });
    const client = {
      ...base,
      permission: {
        ...base.permission,
        reply: vi.fn(() => answer.promise),
      },
    };
    const controller = new OpenCodeThreadController(
      client as never,
      () => eventSource,
      "ses_1",
    );
    controller.subscribe(vi.fn());
    eventSource.emit(createPermissionAskedEvent());

    const replying = controller.replyToPermission("perm_1", "once" as never);
    eventSource.emit({
      type: "question.asked",
      sessionId: "ses_1",
      properties: {
        id: "q_1",
        sessionID: "ses_1",
        questions: [],
      },
      raw: {},
    });
    eventSource.emit(streamReconnected);
    await waitFor(() => expect(client.permission.list).toHaveBeenCalled());

    permissions.resolve({ data: [] });
    await permissions.promise;
    await new Promise((resolve) => setTimeout(resolve, 0));
    expect(
      controller.getState().interactions.permissions.pending.perm_1,
    ).toBeDefined();

    answer.resolve({ data: {} });
    await replying;
    expect(
      controller.getState().interactions.permissions.resolved.perm_1,
    ).toBeDefined();
  });

  it.each([
    { kind: "permission", id: "perm_1" },
    { kind: "question", id: "q_1" },
    { kind: "reject", id: "q_2" },
  ] as const)(
    "does not re-add a $kind the user answered before the snapshot lands",
    async ({ kind, id }) => {
      const eventSource = createEventSource();
      const list = createDeferred<{ data: unknown[] }>();
      const isPermission = kind === "permission";
      const base = createReconnectClient(
        isPermission
          ? { permissions: vi.fn().mockReturnValue(list.promise) }
          : { questions: vi.fn().mockReturnValue(list.promise) },
      );
      const client = {
        ...base,
        permission: {
          ...base.permission,
          reply: vi.fn().mockResolvedValue({ data: {} }),
        },
        question: {
          ...base.question,
          reply: vi.fn().mockResolvedValue({ data: {} }),
          reject: vi.fn().mockResolvedValue({ data: {} }),
        },
      };
      const controller = new OpenCodeThreadController(
        client as never,
        () => eventSource,
        "ses_1",
      );
      controller.subscribe(vi.fn());

      const snapshotItem = isPermission
        ? { id, sessionID: "ses_1", permission: "fs.write", metadata: {} }
        : { id, sessionID: "ses_1", questions: [] };
      eventSource.emit(
        (isPermission
          ? {
              type: "permission.asked",
              sessionId: "ses_1",
              properties: snapshotItem,
              raw: {},
            }
          : {
              type: "question.asked",
              sessionId: "ses_1",
              properties: snapshotItem,
              raw: {},
            }) as never,
      );

      eventSource.emit(streamReconnected);
      await waitFor(() =>
        expect(
          isPermission ? client.permission.list : client.question.list,
        ).toHaveBeenCalled(),
      );

      if (kind === "permission") {
        await controller.replyToPermission(id, "once" as never);
      } else if (kind === "question") {
        await controller.replyToQuestion(id, [] as never);
      } else {
        await controller.rejectQuestion(id);
      }

      const settledOf = () => {
        const interactions = controller.getState().interactions;
        return kind === "permission"
          ? interactions.permissions.resolved
          : kind === "question"
            ? interactions.questions.answered
            : interactions.questions.rejected;
      };
      expect(settledOf()[id]).toBeDefined();

      // The snapshot was taken before the answer reached the server, so it
      // still lists the request. It must not resurrect an answered one.
      list.resolve({ data: [snapshotItem] });
      await list.promise;
      await waitFor(() => expect(client.session.get).toHaveBeenCalled());

      expect(settledOf()[id]).toBeDefined();
      const interactions = controller.getState().interactions;
      const pending = isPermission
        ? interactions.permissions.pending
        : interactions.questions.pending;
      expect(pending[id]).toBeUndefined();
    },
  );

  it("keeps the second of two overlapping replies for one request", async () => {
    const eventSource = createEventSource();
    const list = createDeferred<{ data: unknown[] }>();
    const firstReply = createDeferred<unknown>();
    const secondReply = createDeferred<unknown>();
    const reply = vi
      .fn()
      .mockReturnValueOnce(firstReply.promise)
      .mockReturnValueOnce(secondReply.promise);
    const base = createReconnectClient({
      permissions: vi.fn().mockReturnValue(list.promise),
    });
    const client = {
      ...base,
      permission: { ...base.permission, reply },
    };
    const controller = new OpenCodeThreadController(
      client as never,
      () => eventSource,
      "ses_1",
    );
    controller.subscribe(vi.fn());
    eventSource.emit(createPermissionAskedEvent());

    eventSource.emit(streamReconnected);
    await waitFor(() => expect(client.permission.list).toHaveBeenCalled());

    const first = controller
      .replyToPermission("perm_1", "once" as never)
      .catch(() => {});
    const second = controller.replyToPermission("perm_1", "once" as never);

    // The first attempt fails while the second is still in flight, so the
    // shared marker must not be cleared yet.
    firstReply.reject(new Error("network down"));
    await first;

    list.resolve({ data: [] });
    await list.promise;

    secondReply.resolve({ data: {} });
    await second;

    expect(
      controller.getState().interactions.permissions.resolved["perm_1"],
    ).toBeDefined();
  });

  it("removes a question settled while the event stream was disconnected", async () => {
    const { eventSource, controller } = createReconnectingController();
    eventSource.emit({
      type: "question.asked",
      sessionId: "ses_1",
      properties: { id: "q_1", sessionID: "ses_1", questions: [] },
      raw: {},
    });

    eventSource.emit(streamReconnected);

    await waitFor(() => {
      expect(
        controller.getState().interactions.questions.pending.q_1,
      ).toBeUndefined();
    });
  });

  it.each([
    { kind: "permission", id: "perm_1" },
    { kind: "question", id: "q_1" },
    { kind: "reject", id: "q_2" },
  ] as const)(
    "does not restore a $kind while an overlapping reply remains in flight",
    async ({ kind, id }) => {
      const eventSource = createEventSource();
      const list = createDeferred<{ data: unknown[] }>();
      const firstReply = createDeferred<unknown>();
      const secondReply = createDeferred<unknown>();
      const reply = vi
        .fn()
        .mockReturnValueOnce(firstReply.promise)
        .mockReturnValueOnce(secondReply.promise);
      const isPermission = kind === "permission";
      const base = createReconnectClient(
        isPermission
          ? { permissions: vi.fn(() => list.promise) }
          : { questions: vi.fn(() => list.promise) },
      );
      const client = {
        ...base,
        permission: {
          ...base.permission,
          reply: isPermission ? reply : vi.fn(),
        },
        question: {
          ...base.question,
          reply: kind === "question" ? reply : vi.fn(),
          reject: kind === "reject" ? reply : vi.fn(),
        },
      };
      const controller = new OpenCodeThreadController(
        client as never,
        () => eventSource,
        "ses_1",
      );
      controller.subscribe(vi.fn());
      const request = isPermission
        ? {
            id,
            sessionID: "ses_1",
            permission: "fs.write",
            metadata: {},
          }
        : { id, sessionID: "ses_1", questions: [] };
      eventSource.emit({
        type: isPermission ? "permission.asked" : "question.asked",
        sessionId: "ses_1",
        properties: request,
        raw: {},
      } as never);

      const first =
        kind === "permission"
          ? controller.replyToPermission(id, "once" as never)
          : kind === "question"
            ? controller.replyToQuestion(id, [] as never)
            : controller.rejectQuestion(id);
      const second =
        kind === "permission"
          ? controller.replyToPermission(id, "once" as never)
          : kind === "question"
            ? controller.replyToQuestion(id, [] as never)
            : controller.rejectQuestion(id);

      firstReply.resolve({ data: {} });
      await first;

      eventSource.emit(streamReconnected);
      await waitFor(() =>
        expect(
          isPermission ? client.permission.list : client.question.list,
        ).toHaveBeenCalled(),
      );

      list.resolve({ data: [request] });
      await list.promise;
      await new Promise((resolve) => setTimeout(resolve, 0));

      secondReply.reject(new Error("network down"));
      await expect(second).rejects.toThrow("network down");

      const interactions = controller.getState().interactions;
      const settled =
        kind === "permission"
          ? interactions.permissions.resolved
          : kind === "question"
            ? interactions.questions.answered
            : interactions.questions.rejected;
      const pending = isPermission
        ? interactions.permissions.pending
        : interactions.questions.pending;
      expect(settled[id]).toBeDefined();
      expect(pending[id]).toBeUndefined();
    },
  );

  it("still settles a reply when an unrelated permission is asked mid-flight", async () => {
    const eventSource = createEventSource();
    const firstReply = createDeferred<unknown>();
    const secondReply = createDeferred<unknown>();
    const reply = vi
      .fn()
      .mockReturnValueOnce(firstReply.promise)
      .mockReturnValueOnce(secondReply.promise);
    const base = createReconnectClient();
    const client = { ...base, permission: { ...base.permission, reply } };
    const controller = new OpenCodeThreadController(
      client as never,
      () => eventSource,
      "ses_1",
    );
    controller.subscribe(vi.fn());
    const ask = (id: string) =>
      eventSource.emit({
        type: "permission.asked",
        sessionId: "ses_1",
        properties: {
          id,
          sessionID: "ses_1",
          permission: "fs.write",
          metadata: {},
        },
        raw: {},
      });

    ask("perm_1");
    const first = controller.replyToPermission("perm_1", "once" as never);

    ask("perm_2");
    const second = controller
      .replyToPermission("perm_1", "once" as never)
      .catch(() => {});

    firstReply.resolve({ data: {} });
    await first;

    expect(
      controller.getState().interactions.permissions.resolved["perm_1"],
    ).toBeDefined();

    secondReply.reject(new Error("network down"));
    await second;
  });
  it.each(["permission", "question"] as const)(
    "keeps a same-ID snapshot independent from an in-flight $kind reply",
    async (replyKind) => {
      const eventSource = createEventSource();
      const completion = createDeferred<unknown>();
      const permission = {
        id: "shared_id",
        sessionID: "ses_1",
        permission: "fs.write",
        metadata: {},
      };
      const question = {
        id: "shared_id",
        sessionID: "ses_1",
        questions: [],
      };
      const base = createReconnectClient(
        replyKind === "permission"
          ? { questions: vi.fn().mockResolvedValue({ data: [question] }) }
          : { permissions: vi.fn().mockResolvedValue({ data: [permission] }) },
      );
      const client = {
        ...base,
        permission: {
          ...base.permission,
          reply: vi.fn(() => completion.promise),
        },
        question: {
          ...base.question,
          reply: vi.fn(() => completion.promise),
        },
      };
      const controller = new OpenCodeThreadController(
        client as never,
        () => eventSource,
        "ses_1",
      );
      controller.subscribe(vi.fn());
      eventSource.emit({
        type:
          replyKind === "permission" ? "permission.asked" : "question.asked",
        sessionId: "ses_1",
        properties: replyKind === "permission" ? permission : question,
        raw: {},
      } as never);
      const replying =
        replyKind === "permission"
          ? controller.replyToPermission("shared_id", "once" as never)
          : controller.replyToQuestion("shared_id", []);

      eventSource.emit(streamReconnected);
      await waitFor(() => {
        const recovered =
          replyKind === "permission"
            ? controller.getState().interactions.questions.pending.shared_id
            : controller.getState().interactions.permissions.pending.shared_id;
        expect(recovered).toBeDefined();
      });

      completion.resolve({ data: {} });
      await replying;
    },
  );

  it.each([
    { kind: "permission", id: "perm_1" },
    { kind: "question", id: "q_1" },
    { kind: "reject", id: "q_2" },
  ] as const)(
    "does not restore a missed $kind ask while its reply is in flight",
    async ({ kind, id }) => {
      const eventSource = createEventSource();
      const list = createDeferred<{ data: unknown[] }>();
      const completion = createDeferred<unknown>();
      const isPermission = kind === "permission";
      const request = isPermission
        ? {
            id,
            sessionID: "ses_1",
            permission: "fs.write",
            metadata: {},
          }
        : { id, sessionID: "ses_1", questions: [] };
      const base = createReconnectClient(
        isPermission
          ? { permissions: vi.fn(() => list.promise) }
          : { questions: vi.fn(() => list.promise) },
      );
      const client = {
        ...base,
        permission: {
          ...base.permission,
          reply: vi.fn(() => completion.promise),
        },
        question: {
          ...base.question,
          reply: vi.fn(() => completion.promise),
          reject: vi.fn(() => completion.promise),
        },
      };
      const controller = new OpenCodeThreadController(
        client as never,
        () => eventSource,
        "ses_1",
      );
      controller.subscribe(vi.fn());
      eventSource.emit(streamReconnected);
      await waitFor(() =>
        expect(
          isPermission ? client.permission.list : client.question.list,
        ).toHaveBeenCalled(),
      );

      const replying =
        kind === "permission"
          ? controller.replyToPermission(id, "once" as never)
          : kind === "question"
            ? controller.replyToQuestion(id, [])
            : controller.rejectQuestion(id);
      list.resolve({ data: [request] });
      await new Promise((resolve) => setTimeout(resolve, 0));
      const pending = isPermission
        ? controller.getState().interactions.permissions.pending
        : controller.getState().interactions.questions.pending;
      expect(pending[id]).toBeUndefined();

      completion.resolve({ data: {} });
      await replying;
    },
  );
  it("ignores stale status responses from a superseded reconnect", async () => {
    const eventSource = createEventSource();
    const firstStatus = createDeferred<{ data: Record<string, unknown> }>();
    const secondStatus = createDeferred<{ data: Record<string, unknown> }>();
    const client = createReconnectClient({
      status: vi
        .fn()
        .mockImplementationOnce(() => firstStatus.promise)
        .mockImplementationOnce(() => secondStatus.promise),
    });
    const controller = new OpenCodeThreadController(
      client as never,
      () => eventSource,
      "ses_1",
    );
    controller.subscribe(vi.fn());

    eventSource.emit(streamReconnected);
    eventSource.emit(streamReconnected);

    secondStatus.resolve({ data: {} });

    await waitFor(() => {
      expect(controller.getState().sessionStatus).toMatchObject({
        type: "idle",
      });
    });

    firstStatus.resolve({ data: { ses_1: { type: "busy" } } });
    await new Promise((resolve) => setTimeout(resolve, 0));

    expect(controller.getState().sessionStatus).toMatchObject({
      type: "idle",
    });
  });

  it("shows what the server was already waiting on when a session opens", async () => {
    const eventSource = createEventSource();
    const client = createReconnectClient({
      messages: vi.fn(({ sessionID }: { sessionID: string }) =>
        Promise.resolve({
          data:
            sessionID === "ses_1"
              ? [createTaskMessage("ses_1", "message_1", ["ses_child"])]
              : [],
        }),
      ),
      status: vi.fn().mockResolvedValue({ data: { ses_1: { type: "busy" } } }),
      permissions: vi.fn().mockResolvedValue({
        data: [
          createPermissionRequest(),
          createPermissionRequest({ id: "child", sessionID: "ses_child" }),
          createPermissionRequest({ id: "other", sessionID: "ses_other" }),
        ],
      }),
      questions: vi.fn().mockResolvedValue({ data: [createQuestionRequest()] }),
    });
    const controller = new OpenCodeThreadController(
      client as never,
      () => eventSource,
      "ses_1",
    );
    controller.subscribe(vi.fn());
    void controller.load();

    eventSource.emit(serverConnected);

    await waitFor(() => {
      const { interactions, childSessionsById } = controller.getState();
      expect(Object.keys(interactions.permissions.pending)).toEqual(["perm_1"]);
      expect(Object.keys(interactions.questions.pending)).toEqual(["q_1"]);
      expect(
        Object.keys(
          childSessionsById.ses_child!.interactions.permissions.pending,
        ),
      ).toEqual(["child"]);
    });
    expect(controller.getState().sessionStatus).toEqual({ type: "busy" });
  });

  it("keeps live answers and newer requests over an older opening response", async () => {
    const eventSource = createEventSource();
    const permissions = createDeferred<{ data: PermissionRequest[] }>();
    const questions = createDeferred<{ data: QuestionRequest[] }>();
    const client = createReconnectClient({
      permissions: vi.fn(() => permissions.promise),
      questions: vi.fn(() => questions.promise),
    });
    const controller = new OpenCodeThreadController(
      client as never,
      () => eventSource,
      "ses_1",
    );
    controller.subscribe(vi.fn());

    eventSource.emit(serverConnected);
    const emit = (type: string, properties: object) =>
      eventSource.emit({
        type,
        sessionId: "ses_1",
        properties: { ...properties },
        raw: {},
      });
    emit("permission.replied", { requestID: "perm_1", reply: "once" });
    emit("question.rejected", { requestID: "q_1" });
    emit("permission.asked", createPermissionRequest({ id: "perm_new" }));
    emit("question.asked", createQuestionRequest({ id: "q_new" }));
    permissions.resolve({ data: [createPermissionRequest()] });
    questions.resolve({ data: [createQuestionRequest()] });
    await new Promise((resolve) => setTimeout(resolve, 0));

    const { interactions } = controller.getState();
    expect(Object.keys(interactions.permissions.pending)).toEqual(["perm_new"]);
    expect(Object.keys(interactions.questions.pending)).toEqual(["q_new"]);
  });

  it.each(["disposal", "a reconnect"])(
    "ignores opening responses that arrive after %s",
    async (interruption) => {
      const eventSource = createEventSource();
      const status = createDeferred<{ data: Record<string, unknown> }>();
      const permissions = createDeferred<{ data: PermissionRequest[] }>();
      const client = createReconnectClient({
        status: vi
          .fn()
          .mockReturnValueOnce(status.promise)
          .mockRejectedValue(new Error("unavailable")),
        permissions: vi
          .fn()
          .mockReturnValueOnce(permissions.promise)
          .mockResolvedValue({ data: [] }),
      });
      const controller = new OpenCodeThreadController(
        client as never,
        () => eventSource,
        "ses_1",
      );
      controller.subscribe(vi.fn());

      eventSource.emit(serverConnected);
      expect(client.permission.list).toHaveBeenCalledOnce();
      if (interruption === "disposal") controller.dispose();
      else eventSource.emit(streamReconnected);
      status.resolve({ data: { ses_1: { type: "busy" } } });
      permissions.resolve({ data: [createPermissionRequest()] });
      await new Promise((resolve) => setTimeout(resolve, 0));

      expect(controller.getState().sessionStatus).toBeNull();
      expect(controller.getState().interactions.permissions.pending).toEqual(
        {},
      );
    },
  );

  it("still opens a session on a server without the recovery endpoints", async () => {
    const eventSource = createEventSource();
    const missing = () => rejectWhenThrowing(new Error("404"));
    const client = createReconnectClient({
      status: missing(),
      permissions: missing(),
      questions: missing(),
    });
    const controller = new OpenCodeThreadController(
      client as never,
      () => eventSource,
      "ses_1",
    );
    controller.subscribe(vi.fn());
    const load = controller.load();

    eventSource.emit(serverConnected);
    expect(client.question.list).toHaveBeenCalledOnce();
    eventSource.emit(createPermissionAskedEvent());
    await load;
    await new Promise((resolve) => setTimeout(resolve, 0));

    const { loadState, sessionStatus, interactions } = controller.getState();
    expect(loadState.type).toBe("ready");
    expect(sessionStatus).toBeNull();
    expect(Object.keys(interactions.permissions.pending)).toEqual(["perm_1"]);
  });

  it("asks for pending work once when a reconnect is followed by the greeting", () => {
    const eventSource = createEventSource();
    const client = createReconnectClient();
    const controller = new OpenCodeThreadController(
      client as never,
      () => eventSource,
      "ses_1",
    );
    controller.subscribe(vi.fn());

    eventSource.emit(streamReconnected);
    eventSource.emit(serverConnected);

    expect(client.session.status).toHaveBeenCalledOnce();
    expect(client.permission.list).toHaveBeenCalledOnce();
    expect(client.question.list).toHaveBeenCalledOnce();
  });

  it.each([
    { reported: "no status", data: {} },
    { reported: "idle", data: { ses_1: { type: "idle" } } },
  ])(
    "keeps a prompt sent before the first connection running when the server reports $reported",
    async ({ data }) => {
      const eventSource = createEventSource();
      const status = vi.fn().mockResolvedValue({ data });
      const client = createReconnectClient({ status });
      Object.assign(client.session, {
        promptAsync: vi.fn().mockResolvedValue({}),
      });
      const controller = new OpenCodeThreadController(
        client as never,
        () => eventSource,
        "ses_1",
      );
      await controller.sendMessage(createUserMessage("Hello"));
      controller.subscribe(vi.fn());

      eventSource.emit(serverConnected);
      expect(status).toHaveBeenCalledOnce();
      await new Promise((resolve) => setTimeout(resolve, 0));

      expect(controller.getState().runState.type).toBe("streaming");
    },
  );

  it("keeps a cancelled run idle when an older opening status arrives", async () => {
    const eventSource = createEventSource();
    const status = createDeferred<{ data: Record<string, unknown> }>();
    const client = createReconnectClient({
      status: vi.fn(() => status.promise),
    });
    Object.assign(client.session, {
      promptAsync: vi.fn().mockResolvedValue({}),
      abort: vi.fn().mockResolvedValue({}),
    });
    const controller = new OpenCodeThreadController(
      client as never,
      () => eventSource,
      "ses_1",
    );
    await controller.sendMessage(createUserMessage("Hello"));
    controller.subscribe(vi.fn());

    eventSource.emit(serverConnected);
    await controller.cancel();
    eventSource.emit({
      type: "session.idle",
      sessionId: "ses_1",
      properties: { sessionID: "ses_1" },
      raw: {},
    });
    status.resolve({ data: { ses_1: { type: "busy" } } });
    await new Promise((resolve) => setTimeout(resolve, 0));

    expect(controller.getState().sessionStatus).toEqual({ type: "idle" });
    expect(controller.getState().runState).toEqual({ type: "idle" });
  });

  it("asks for pending work once per session opened on a live stream", async () => {
    const client = {
      ...createReconnectClient({
        permissions: vi.fn().mockResolvedValue({
          data: [createPermissionRequest({ sessionID: "ses_2" })],
        }),
      }),
      event: {
        subscribe: async (_: unknown, options: { signal: AbortSignal }) => ({
          stream: (async function* () {
            yield { type: "server.connected", properties: {} };
            await new Promise<void>((resolve) =>
              options.signal.addEventListener("abort", () => resolve(), {
                once: true,
              }),
            );
          })(),
        }),
      },
    };
    const eventSource = new OpenCodeEventSource(client as never);
    onTestFinished(() => eventSource.dispose());
    const open = (sessionId: string) =>
      new OpenCodeThreadController(
        client as never,
        () => eventSource,
        sessionId,
      );
    open("ses_1").subscribe(vi.fn());
    await waitFor(() => expect(client.permission.list).toHaveBeenCalledOnce());

    const second = open("ses_2");
    // StrictMode subscribes, unsubscribes, and subscribes again in one tick.
    second.subscribe(vi.fn())();
    second.subscribe(vi.fn());

    await waitFor(() =>
      expect(
        second.getState().interactions.permissions.pending.perm_1,
      ).toBeDefined(),
    );
    expect(client.session.status).toHaveBeenCalledTimes(2);
    expect(client.permission.list).toHaveBeenCalledTimes(2);
    expect(client.question.list).toHaveBeenCalledTimes(2);
  });

  it("ignores a reconnect status response older than a live status event", async () => {
    const eventSource = createEventSource();
    const status = createDeferred<{ data: Record<string, unknown> }>();
    const client = createReconnectClient({
      status: vi.fn(() => status.promise),
    });
    const controller = new OpenCodeThreadController(
      client as never,
      () => eventSource,
      "ses_1",
    );
    controller.subscribe(vi.fn());

    eventSource.emit(streamReconnected);
    eventSource.emit({
      type: "session.status",
      sessionId: "ses_1",
      properties: { status: { type: "busy" } },
      raw: {},
    });

    status.resolve({ data: {} });
    await new Promise((resolve) => setTimeout(resolve, 0));

    expect(controller.getState().sessionStatus).toMatchObject({
      type: "busy",
    });
  });

  it("ignores a reconnect status response older than a live part update", async () => {
    const eventSource = createEventSource();
    const status = createDeferred<{ data: Record<string, unknown> }>();
    const message = createTaskMessage("ses_1", "message_1", []);
    const part = {
      id: "part_1",
      messageID: "message_1",
      sessionID: "ses_1",
      type: "text",
      text: "Initial",
    };
    const client = createReconnectClient({
      messages: vi.fn().mockResolvedValue({
        data: [{ ...message, parts: [part] }],
      }),
      status: vi.fn(() => status.promise),
    });
    const controller = new OpenCodeThreadController(
      client as never,
      () => eventSource,
      "ses_1",
    );
    controller.subscribe(vi.fn());
    await controller.load();

    eventSource.emit(streamReconnected);
    eventSource.emit({
      type: "message.part.updated",
      sessionId: "ses_1",
      properties: { part: { ...part, text: "Live output" } },
      raw: {},
    });

    status.resolve({ data: {} });
    await new Promise((resolve) => setTimeout(resolve, 0));

    expect(controller.getState().sessionStatus).toMatchObject({
      type: "busy",
    });
    expect(controller.getState().runState).toMatchObject({
      type: "streaming",
    });
  });

  it("ignores a reconnect status response older than a locally started run", async () => {
    const eventSource = createEventSource();
    const status = createDeferred<{ data: Record<string, unknown> }>();
    const prompt = createDeferred<unknown>();
    const client = createReconnectClient({
      status: vi.fn(() => status.promise),
    });
    Object.assign(client.session, {
      promptAsync: vi.fn(() => prompt.promise),
    });
    const controller = new OpenCodeThreadController(
      client as never,
      () => eventSource,
      "ses_1",
    );
    controller.subscribe(vi.fn());

    eventSource.emit(streamReconnected);
    const send = controller.sendMessage({
      role: "user",
      parentId: null,
      sourceId: null,
      content: [{ type: "text", text: "Hello" }],
      attachments: [],
      metadata: { custom: {} },
      runConfig: {},
      createdAt: new Date(),
    });

    status.resolve({ data: {} });
    await new Promise((resolve) => setTimeout(resolve, 0));

    expect(controller.getState().sessionStatus).toBeNull();
    expect(controller.getState().runState).toMatchObject({
      type: "streaming",
    });

    prompt.resolve({});
    await send;
  });

  const createHistoryController = () => {
    const session = createDeferred<{ data: unknown }>();
    const messages = createDeferred<{ data: unknown[] }>();
    const eventSource = createEventSource();
    const client = {
      session: {
        get: vi.fn().mockReturnValue(session.promise),
        messages: vi.fn().mockReturnValue(messages.promise),
      },
    };
    const controller = new OpenCodeThreadController(
      client as never,
      () => eventSource,
      "ses_1",
    );
    controller.subscribe(vi.fn());
    return { session, messages, eventSource, controller };
  };

  it("preserves live events received while history is loading", async () => {
    const { session, messages, eventSource, controller } =
      createHistoryController();

    const load = controller.load();
    const liveMessage = createTaskMessage("ses_1", "live_message", []);
    eventSource.emit({
      type: "message.updated",
      sessionId: "ses_1",
      properties: { info: liveMessage.info },
      raw: {},
    });

    expect(controller.getState().messageOrder).toEqual(["live_message"]);

    session.resolve({ data: { id: "ses_1", time: {} } });
    messages.resolve({ data: [] });
    await load;

    expect(controller.getState().messageOrder).toEqual(["live_message"]);
  });

  it.each(["message", "part", "delta"] as const)(
    "drops untouched cached parts omitted by history after a live %s update",
    async (update) => {
      const messages = createDeferred<{ data: unknown[] }>();
      const eventSource = createEventSource();
      const message = createTaskMessage("ses_1", "message_1", []);
      const part = {
        id: "part_1",
        messageID: "message_1",
        sessionID: "ses_1",
        type: "text",
        text: "Initial",
      };
      const removedPart = { ...part, id: "removed_part", text: "Deleted" };
      const client = {
        session: {
          get: vi.fn().mockResolvedValue({ data: { id: "ses_1", time: {} } }),
          messages: vi
            .fn()
            .mockResolvedValueOnce({
              data: [{ ...message, parts: [part, removedPart] }],
            })
            .mockReturnValueOnce(messages.promise),
        },
      };
      const controller = new OpenCodeThreadController(
        client as never,
        () => eventSource,
        "ses_1",
      );
      controller.subscribe(vi.fn());
      await controller.load();

      const load = controller.refresh();
      const livePart = { ...part, text: "Initial live" };
      const event =
        update === "message"
          ? { type: "message.updated", properties: { info: message.info } }
          : update === "part"
            ? {
                type: "message.part.updated",
                properties: { part: livePart },
              }
            : {
                type: "message.part.delta",
                properties: {
                  messageID: "message_1",
                  partID: "part_1",
                  field: "text",
                  delta: " live",
                },
              };
      eventSource.emit({ ...event, sessionId: "ses_1", raw: {} });
      messages.resolve({ data: [{ ...message, parts: [livePart] }] });
      await load;

      expect(controller.getState().messagesById.message_1?.parts).toEqual([
        livePart,
      ]);
    },
  );

  it.each(["part", "delta"] as const)(
    "retains only the omitted live %s across a forced replacement load",
    async (update) => {
      const firstMessages = createDeferred<{ data: unknown[] }>();
      const secondMessages = createDeferred<{ data: unknown[] }>();
      const eventSource = createEventSource();
      const message = createTaskMessage("ses_1", "message_1", []);
      const part = {
        id: "part_1",
        messageID: "message_1",
        sessionID: "ses_1",
        type: "text",
        text: "Initial",
      };
      const removedPart = { ...part, id: "removed_part", text: "Deleted" };
      const client = {
        session: {
          get: vi.fn().mockResolvedValue({ data: { id: "ses_1", time: {} } }),
          messages: vi
            .fn()
            .mockResolvedValueOnce({
              data: [{ ...message, parts: [part, removedPart] }],
            })
            .mockReturnValueOnce(firstMessages.promise)
            .mockReturnValueOnce(secondMessages.promise),
        },
      };
      const controller = new OpenCodeThreadController(
        client as never,
        () => eventSource,
        "ses_1",
      );
      controller.subscribe(vi.fn());
      await controller.load();

      const firstLoad = controller.refresh();
      const livePart = { ...part, text: "Initial live" };
      const event =
        update === "part"
          ? {
              type: "message.part.updated",
              properties: { part: livePart },
            }
          : {
              type: "message.part.delta",
              properties: {
                messageID: "message_1",
                partID: "part_1",
                field: "text",
                delta: " live",
              },
            };
      eventSource.emit({ ...event, sessionId: "ses_1", raw: {} });
      const secondLoad = controller.refresh();
      firstMessages.resolve({ data: [] });
      await firstLoad;
      secondMessages.resolve({ data: [message] });
      await secondLoad;

      expect(controller.getState().messagesById.message_1?.parts).toEqual([
        livePart,
      ]);
    },
  );

  it("preserves an unknown part update through its forced refresh", async () => {
    const eventSource = createEventSource();
    const message = createTaskMessage("ses_1", "message_1", []);
    const client = {
      session: {
        get: vi.fn().mockResolvedValue({ data: { id: "ses_1", time: {} } }),
        messages: vi.fn().mockResolvedValue({ data: [message] }),
      },
    };
    const controller = new OpenCodeThreadController(
      client as never,
      () => eventSource,
      "ses_1",
    );
    controller.subscribe(vi.fn());

    eventSource.emit({
      type: "message.part.updated",
      sessionId: "ses_1",
      properties: {
        part: {
          id: "part_1",
          messageID: "message_1",
          sessionID: "ses_1",
          type: "text",
          text: "Live output",
        },
      },
      raw: {},
    });

    await waitFor(() => {
      expect(controller.getState().messagesById.message_1?.parts).toMatchObject(
        [{ id: "part_1", text: "Live output" }],
      );
    });
  });

  it("preserves loaded parts after a live message info update", async () => {
    const { session, messages, eventSource, controller } =
      createHistoryController();

    const load = controller.load();
    const message = createTaskMessage("ses_1", "message_1", []);
    eventSource.emit({
      type: "message.updated",
      sessionId: "ses_1",
      properties: { info: message.info },
      raw: {},
    });
    session.resolve({ data: { id: "ses_1", time: {} } });
    messages.resolve({
      data: [
        {
          ...message,
          parts: [
            {
              id: "part_1",
              messageID: "message_1",
              sessionID: "ses_1",
              type: "text",
              text: "Loaded output",
            },
          ],
        },
      ],
    });
    await load;

    expect(controller.getState().messagesById.message_1?.parts).toMatchObject([
      { id: "part_1", text: "Loaded output" },
    ]);
  });

  it("preserves optimistic shadow parts after a live message update", async () => {
    const { session, messages, eventSource, controller } =
      createHistoryController();

    const shadowParts = [{ type: "text", text: "Pending text" }] as const;
    (
      controller as unknown as {
        dispatch: (event: unknown) => void;
      }
    ).dispatch({
      type: "local.message.queued",
      pending: {
        clientId: "local_1",
        sessionId: "ses_1",
        createdAt: 1000,
        parentId: null,
        sourceId: null,
        runConfig: undefined,
        contentText: "Pending text",
        parts: shadowParts,
        status: "pending",
      },
    });

    const load = controller.load();
    const info = {
      id: "message_1",
      role: "user",
      sessionID: "ses_1",
      time: { created: 1000 },
    } as const;
    eventSource.emit({
      type: "message.updated",
      sessionId: "ses_1",
      properties: { info },
      raw: {},
    });
    session.resolve({ data: { id: "ses_1", time: {} } });
    messages.resolve({ data: [{ info, parts: [] }] });
    await load;

    expect(controller.getState().messagesById.message_1?.shadowParts).toEqual(
      shadowParts,
    );
  });

  it.each([
    [
      "does not duplicate deltas already present in loaded history",
      " world",
      "Hello world",
    ],
    [
      "uses loaded history when it contains more complete part content",
      " again",
      "Hello world again",
    ],
  ])("%s", async (_name, delta, loadedText) => {
    const { session, messages, eventSource, controller } =
      createHistoryController();

    const message = createTaskMessage("ses_1", "message_1", []);
    const initialPart = {
      id: "part_1",
      messageID: "message_1",
      sessionID: "ses_1",
      type: "text",
      text: "Hello",
    };
    eventSource.emit({
      type: "message.updated",
      sessionId: "ses_1",
      properties: { info: message.info },
      raw: {},
    });
    eventSource.emit({
      type: "message.part.updated",
      sessionId: "ses_1",
      properties: { part: initialPart },
      raw: {},
    });

    const load = controller.load();
    eventSource.emit({
      type: "message.part.delta",
      sessionId: "ses_1",
      properties: {
        messageID: "message_1",
        partID: "part_1",
        field: "text",
        delta,
      },
      raw: {},
    });
    expect(controller.getState().messagesById.message_1?.parts).toMatchObject([
      { id: "part_1", text: `Hello${delta}` },
    ]);

    session.resolve({ data: { id: "ses_1", time: {} } });
    messages.resolve({
      data: [
        {
          ...message,
          parts: [{ ...initialPart, text: loadedText }],
        },
      ],
    });
    await load;

    expect(controller.getState().messagesById.message_1?.parts).toMatchObject([
      { id: "part_1", text: loadedText },
    ]);
  });

  it("uses loaded text after an unsupported delta left the cached part unchanged", async () => {
    const messages = createDeferred<{ data: unknown[] }>();
    const eventSource = createEventSource();
    const message = createTaskMessage("ses_1", "message_1", []);
    const part = {
      id: "part_1",
      messageID: "message_1",
      sessionID: "ses_1",
      type: "text",
      text: "Hello world",
    };
    const client = {
      session: {
        get: vi.fn().mockResolvedValue({ data: { id: "ses_1", time: {} } }),
        messages: vi
          .fn()
          .mockResolvedValueOnce({ data: [{ ...message, parts: [part] }] })
          .mockReturnValueOnce(messages.promise)
          .mockResolvedValueOnce({
            data: [{ ...message, parts: [{ ...part, text: "Hello" }] }],
          }),
      },
    };
    const controller = new OpenCodeThreadController(
      client as never,
      () => eventSource,
      "ses_1",
    );
    controller.subscribe(vi.fn());
    await controller.load();

    const refresh = controller.refresh();
    eventSource.emit({
      type: "message.part.delta",
      sessionId: "ses_1",
      properties: {
        messageID: "message_1",
        partID: "part_1",
        field: "unsupported",
        delta: "!",
      },
      raw: {},
    });
    messages.resolve({
      data: [{ ...message, parts: [{ ...part, text: "Hello" }] }],
    });
    await refresh;
    await waitFor(() => {
      expect(controller.getState().messagesById.message_1?.parts).toMatchObject(
        [{ id: "part_1", text: "Hello" }],
      );
    });
  });

  it.each([
    ["Hello", "Hello world"],
    ["Hello w", "Hello w"],
    ["Hello world", "Hello world"],
    ["Hello other", "Hello other"],
  ])(
    "reconciles a buffered delta with loaded text %s",
    async (loadedText, expectedText) => {
      const messages = createDeferred<{ data: unknown[] }>();
      const eventSource = createEventSource();
      const message = createTaskMessage("ses_1", "message_1", []);
      const part = {
        id: "part_1",
        messageID: "message_1",
        sessionID: "ses_1",
        type: "text",
        text: "Hello",
      };
      const client = {
        session: {
          get: vi.fn().mockResolvedValue({ data: { id: "ses_1", time: {} } }),
          messages: vi.fn().mockReturnValue(messages.promise),
        },
      };
      const controller = new OpenCodeThreadController(
        client as never,
        () => eventSource,
        "ses_1",
      );
      controller.subscribe(vi.fn());

      eventSource.emit({
        type: "message.part.updated",
        sessionId: "ses_1",
        properties: { part },
        raw: {},
      });
      eventSource.emit({
        type: "message.part.delta",
        sessionId: "ses_1",
        properties: {
          messageID: "message_1",
          partID: "part_1",
          field: "text",
          delta: " world",
        },
        raw: {},
      });
      messages.resolve({
        data: [{ ...message, parts: [{ ...part, text: loadedText }] }],
      });
      await waitFor(() => {
        expect(
          controller.getState().messagesById.message_1?.parts,
        ).toMatchObject([{ id: "part_1", text: expectedText }]);
      });
    },
  );

  it("keeps loaded same-id parts authoritative over live updates", async () => {
    const { session, messages, eventSource, controller } =
      createHistoryController();

    const message = createTaskMessage("ses_1", "message_1", []);
    const part = {
      id: "part_1",
      messageID: "message_1",
      sessionID: "ses_1",
      type: "text",
      text: "Initial",
    };
    eventSource.emit({
      type: "message.updated",
      sessionId: "ses_1",
      properties: { info: message.info },
      raw: {},
    });
    eventSource.emit({
      type: "message.part.updated",
      sessionId: "ses_1",
      properties: { part },
      raw: {},
    });

    const load = controller.load();
    eventSource.emit({
      type: "message.part.updated",
      sessionId: "ses_1",
      properties: { part: { ...part, text: "Live output" } },
      raw: {},
    });
    session.resolve({ data: { id: "ses_1", time: {} } });
    messages.resolve({
      data: [{ ...message, parts: [{ ...part, text: "Loaded output" }] }],
    });
    await load;

    expect(controller.getState().messagesById.message_1?.parts).toMatchObject([
      { id: "part_1", text: "Loaded output" },
    ]);
  });

  it.each(["message.part.updated", "message.part.delta"] as const)(
    "keeps %s text when a refresh returns older history",
    async (type) => {
      const refreshMessages = createDeferred<{ data: unknown[] }>();
      const eventSource = createEventSource();
      const message = createTaskMessage("ses_1", "message_1", []);
      const part = {
        id: "part_1",
        messageID: "message_1",
        sessionID: "ses_1",
        type: "text",
        text: "Hel",
      };
      const client = {
        session: {
          get: vi.fn().mockResolvedValue({ data: { id: "ses_1", time: {} } }),
          messages: vi
            .fn()
            .mockResolvedValueOnce({ data: [{ ...message, parts: [part] }] })
            .mockReturnValueOnce(refreshMessages.promise)
            .mockResolvedValueOnce({
              data: [
                { ...message, parts: [{ ...part, text: "Loaded newer" }] },
              ],
            }),
        },
      };
      const controller = new OpenCodeThreadController(
        client as never,
        () => eventSource,
        "ses_1",
      );
      controller.subscribe(vi.fn());

      await controller.load();
      expect(controller.getState().messagesById.message_1?.parts).toMatchObject(
        [{ id: "part_1", text: "Hel" }],
      );

      const refresh = controller.refresh();
      eventSource.emit(
        type === "message.part.updated"
          ? {
              type,
              sessionId: "ses_1",
              properties: { part: { ...part, text: "Hello" } },
              raw: {},
            }
          : {
              type,
              sessionId: "ses_1",
              properties: {
                messageID: "message_1",
                partID: "part_1",
                field: "text",
                delta: "lo",
              },
              raw: {},
            },
      );
      expect(controller.getState().messagesById.message_1?.parts).toMatchObject(
        [{ id: "part_1", text: "Hello" }],
      );

      refreshMessages.resolve({ data: [{ ...message, parts: [part] }] });
      await refresh;
      expect(controller.getState().messagesById.message_1?.parts).toMatchObject(
        [{ id: "part_1", text: "Hello" }],
      );

      await controller.refresh();
      expect(controller.getState().messagesById.message_1?.parts).toMatchObject(
        [{ id: "part_1", text: "Loaded newer" }],
      );
    },
  );

  it("does not resurrect parts removed during a history load", async () => {
    const { session, messages, eventSource, controller } =
      createHistoryController();

    const message = createTaskMessage("ses_1", "message_1", []);
    const part = {
      id: "part_1",
      messageID: "message_1",
      sessionID: "ses_1",
      type: "text",
      text: "Removed output",
    };
    eventSource.emit({
      type: "message.updated",
      sessionId: "ses_1",
      properties: { info: message.info },
      raw: {},
    });
    eventSource.emit({
      type: "message.part.updated",
      sessionId: "ses_1",
      properties: { part },
      raw: {},
    });

    const load = controller.load();
    eventSource.emit({
      type: "message.part.removed",
      sessionId: "ses_1",
      properties: { messageID: "message_1", partID: "part_1" },
      raw: {},
    });
    session.resolve({ data: { id: "ses_1", time: {} } });
    messages.resolve({ data: [{ ...message, parts: [part] }] });
    await load;

    expect(controller.getState().messagesById.message_1?.parts).toEqual([]);
  });

  it("keeps forced reloads authoritative while earlier loads finish", async () => {
    const firstSession = createDeferred<{ data: unknown }>();
    const firstMessages = createDeferred<{ data: unknown[] }>();
    const secondSession = createDeferred<{ data: unknown }>();
    const secondMessages = createDeferred<{ data: unknown[] }>();

    const client = {
      session: {
        get: vi
          .fn()
          .mockReturnValueOnce(firstSession.promise)
          .mockReturnValueOnce(secondSession.promise),
        messages: vi
          .fn()
          .mockReturnValueOnce(firstMessages.promise)
          .mockReturnValueOnce(secondMessages.promise),
      },
    };

    const eventSource = createEventSource();
    const controller = new OpenCodeThreadController(
      client as never,
      () => eventSource,
      "ses_1",
    );

    controller.subscribe(vi.fn());
    const firstLoad = controller.load();
    const liveMessage = createTaskMessage("ses_1", "live_message", []);
    eventSource.emit({
      type: "message.updated",
      sessionId: "ses_1",
      properties: { info: liveMessage.info },
      raw: {},
    });
    const secondLoad = controller.load(true);

    firstSession.resolve({
      data: {
        id: "stale_session",
        time: {},
      },
    });
    firstMessages.resolve({
      data: [
        {
          info: {
            id: "stale_message",
            role: "user",
            sessionID: "ses_1",
            time: { created: 1 },
          },
          parts: [],
        },
      ],
    });

    await firstLoad;

    expect(controller.getState().loadState.type).toBe("loading");

    const thirdLoad = controller.load();
    expect(client.session.get).toHaveBeenCalledTimes(2);
    expect(client.session.messages).toHaveBeenCalledTimes(2);

    secondSession.resolve({
      data: {
        id: "fresh_session",
        time: {},
      },
    });
    secondMessages.resolve({
      data: [
        {
          info: {
            id: "fresh_message",
            role: "user",
            sessionID: "ses_1",
            time: { created: 2 },
          },
          parts: [],
        },
      ],
    });

    await Promise.all([secondLoad, thirdLoad]);

    expect(controller.getState().loadState.type).toBe("ready");
    expect(controller.getState().session).toMatchObject({
      id: "fresh_session",
    });
    expect(controller.getState().messageOrder).toEqual([
      "live_message",
      "fresh_message",
    ]);
  });

  const createPendingQuestionController = () => {
    const client = {
      session: {
        get: vi.fn(),
        messages: vi.fn(),
      },
      question: {
        reply: vi.fn().mockResolvedValue({}),
        reject: vi.fn().mockResolvedValue({}),
      },
    };

    const controller = new OpenCodeThreadController(
      client as never,
      () => ({ subscribe: () => () => {} }),
      "ses_1",
    );

    (controller as unknown as { dispatch: (event: unknown) => void }).dispatch({
      type: "question.asked",
      request: {
        id: "question_1",
        sessionID: "ses_1",
        questions: [],
        askedAt: 1000,
        tool: {
          messageID: "msg_1",
          callID: "call_1",
        },
      },
    });
    return { client, controller };
  };

  it("replies to questions and stores answered state", async () => {
    const { client, controller } = createPendingQuestionController();

    await controller.replyToQuestion("question_1", [["Yes"]]);

    expect(client.question.reply).toHaveBeenCalledWith(
      {
        requestID: "question_1",
        answers: [["Yes"]],
      },
      { throwOnError: true },
    );
    expect(
      controller.getState().interactions.questions.answered.question_1,
    ).toMatchObject({
      answers: [["Yes"]],
    });
    expect(
      controller.getState().interactions.questions.rejected.question_1,
    ).toBeUndefined();
    expect(
      controller.getState().interactions.questions.pending.question_1,
    ).toBeUndefined();
  });

  it("rejects questions and stores rejected state", async () => {
    const { client, controller } = createPendingQuestionController();

    await controller.rejectQuestion("question_1");

    expect(client.question.reject).toHaveBeenCalledWith(
      {
        requestID: "question_1",
      },
      { throwOnError: true },
    );
    expect(
      controller.getState().interactions.questions.rejected.question_1,
    ).toMatchObject({ request: { id: "question_1" } });
    expect(
      controller.getState().interactions.questions.answered.question_1,
    ).toBeUndefined();
    expect(
      controller.getState().interactions.questions.pending.question_1,
    ).toBeUndefined();
  });

  describe("cancel", () => {
    it.each([
      { newerRun: false, expectedState: "error" },
      { newerRun: true, expectedState: "streaming" },
    ])(
      "handles a delayed abort failure with newerRun=$newerRun",
      async ({ newerRun, expectedState }) => {
        const abort = createDeferred<unknown>();
        const error = new Error("abort failed");
        const client = {
          session: {
            promptAsync: vi.fn().mockResolvedValue({}),
            abort: vi.fn(() => abort.promise),
          },
        };
        const controller = new OpenCodeThreadController(
          client as never,
          () => ({ subscribe: () => () => {} }),
          "ses_1",
        );
        const send = (text: string) =>
          controller.sendMessage({
            role: "user",
            parentId: null,
            sourceId: null,
            content: [{ type: "text", text }],
            attachments: [],
            metadata: { custom: {} },
            runConfig: {},
            createdAt: new Date(),
          });

        await send("run A");
        const cancellation = controller.cancel();
        expect(controller.getState().runState.type).toBe("cancelling");

        if (newerRun) {
          await send("run B");
          expect(controller.getState().runState.type).toBe("streaming");
        }

        abort.reject(error);
        await expect(cancellation).rejects.toBe(error);
        expect(controller.getState().runState.type).toBe(expectedState);
        if (!newerRun) {
          expect(controller.getState().runState).toEqual({
            type: "error",
            error,
          });
        }
      },
    );

    it("keeps the run idle when abort fails after an idle status", async () => {
      const abort = createDeferred<unknown>();
      const error = new Error("abort failed");
      const eventSource = createEventSource();
      const client = {
        session: {
          promptAsync: vi.fn().mockResolvedValue({}),
          abort: vi.fn(() => abort.promise),
        },
      };
      const controller = new OpenCodeThreadController(
        client as never,
        () => eventSource,
        "ses_1",
      );
      controller.subscribe(vi.fn());

      await controller.sendMessage({
        role: "user",
        parentId: null,
        sourceId: null,
        content: [{ type: "text", text: "run A" }],
        attachments: [],
        metadata: { custom: {} },
        runConfig: {},
        createdAt: new Date(),
      });
      const cancellation = controller.cancel();
      eventSource.emit({
        type: "session.status",
        sessionId: "ses_1",
        properties: { status: { type: "idle" } },
        raw: {},
      });
      expect(controller.getState().runState.type).toBe("idle");

      abort.reject(error);
      await expect(cancellation).rejects.toBe(error);
      expect(controller.getState().runState.type).toBe("idle");
    });
  });

  describe("revert and regenerate", () => {
    const part = (id: string, messageID: string, fields: object) => ({
      id,
      sessionID: "ses_1",
      messageID,
      ...fields,
    });
    const userInfo = (id: string, created: number) => ({
      id,
      sessionID: "ses_1",
      role: "user",
      time: { created },
      agent: "plan",
      model: { providerID: "openai", modelID: "gpt", variant: "high" },
    });
    const history = [
      {
        info: userInfo("msg_1", 1),
        parts: [
          part("prt_1", "msg_1", { type: "text", text: "summarize this" }),
          part("prt_2", "msg_1", {
            type: "text",
            text: "Called the Read tool",
            synthetic: true,
          }),
          part("prt_3", "msg_1", {
            type: "file",
            mime: "text/plain",
            filename: "notes.txt",
            url: "data:text/plain;base64,aGk=",
          }),
          part("prt_4", "msg_1", { type: "agent", name: "explore" }),
        ],
      },
      {
        info: {
          ...createTaskMessage("ses_1", "msg_2", []).info,
          parentID: "msg_1",
          time: { created: 2 },
        },
        parts: [part("prt_5", "msg_2", { type: "text", text: "old answer" })],
      },
    ];

    const createLoadedController = async (
      session: Record<string, unknown> = {},
    ) => {
      const calls: string[] = [];
      const eventSource = createEventSource();
      const client = createReconnectClient({
        messages: vi.fn().mockResolvedValue({ data: history }),
      });
      Object.assign(client.session, {
        revert: vi.fn(async () => {
          calls.push("revert");
          return { data: { id: "ses_1", revert: { messageID: "msg_1" } } };
        }),
        promptAsync: vi.fn(async () => {
          calls.push("prompt");
          return {};
        }),
        ...session,
      });
      const controller = new OpenCodeThreadController(
        client as never,
        () => eventSource,
        "ses_1",
      );
      onTestFinished(controller.subscribe(() => {}));
      await controller.load();
      return {
        calls,
        controller,
        eventSource,
        session: client.session as unknown as Record<
          "revert" | "promptAsync",
          ReturnType<typeof vi.fn>
        >,
      };
    };

    const texts = (controller: OpenCodeThreadController) =>
      projectOpenCodeThreadMessages(controller.getState()).map((message) =>
        (message.content as readonly { text?: string }[])
          .map((entry) => entry.text)
          .join(""),
      );

    it("hides the server's revert boundary and restores the same messages without waiting for events", async () => {
      const { controller } = await createLoadedController({
        unrevert: vi.fn().mockResolvedValue({ data: { id: "ses_1" } }),
      });
      const initial = controller.getState();
      const before = projectOpenCodeThreadRepository(initial);
      await controller.revert("msg_2");
      const reverted = controller.getState();
      expect(reverted.session?.revert?.messageID).toBe("msg_1");
      expect(texts(controller)).toEqual([]);
      expect(projectOpenCodeThreadRepository(reverted).messages).toEqual([]);
      expect(reverted.messagesById).toBe(initial.messagesById);
      expect(reverted.messageOrder).toBe(initial.messageOrder);
      await controller.unrevert();
      expect(projectOpenCodeThreadRepository(controller.getState())).toEqual(
        before,
      );
    });

    it("uses the latest session event while a revert is in flight", async () => {
      const deferred = createDeferred<unknown>();
      const { controller, eventSource } = await createLoadedController({
        revert: vi.fn(() => deferred.promise),
      });
      const request = controller.revert("msg_1");
      const emit = (revert?: { messageID: string; partID?: string }) =>
        eventSource.emit({
          type: "session.updated",
          sessionId: "ses_1",
          properties: { info: { id: "ses_1", revert } },
          raw: {},
        });
      const refresh = controller.refresh();
      emit({ messageID: "msg_1", partID: "not-loaded" });
      expect(
        projectOpenCodeThreadRepository(controller.getState()).messages[0]
          ?.message.attachments,
      ).toHaveLength(1);
      emit({ messageID: "msg_1", partID: "prt_2" });
      const prefix = projectOpenCodeThreadRepository(controller.getState());
      expect(texts(controller)).toEqual(["summarize this"]);
      expect(prefix.messages[0]?.message.attachments).toEqual([]);
      eventSource.emit({
        type: "message.part.removed",
        sessionId: "ses_1",
        properties: { messageID: "msg_1", partID: "prt_2" },
        raw: {},
      });
      await refresh;
      expect(projectOpenCodeThreadRepository(controller.getState())).toEqual(
        prefix,
      );
      emit({ messageID: "not-loaded" });
      expect(texts(controller)).toHaveLength(2);
      emit();
      deferred.resolve({
        data: { id: "ses_1", revert: { messageID: "msg_1" } },
      });
      await request;
      expect(texts(controller)).toHaveLength(2);
      expect(controller.getState().session?.revert).toBeUndefined();
    });

    it.each(["revert", "regenerate"] as const)(
      "keeps the restored turn when an earlier %s resolves last",
      async (action) => {
        const deferred = createDeferred<unknown>();
        const { controller, session } = await createLoadedController({
          revert: vi.fn(() => deferred.promise),
          unrevert: vi.fn().mockResolvedValue({ data: { id: "ses_1" } }),
        });
        const request = controller[action]("msg_1");
        await controller.unrevert();
        expect(controller.getState().runState.type).toBe("idle");
        deferred.resolve({
          data: { id: "ses_1", revert: { messageID: "msg_1" } },
        });
        await request;
        expect(texts(controller)).toHaveLength(2);
        expect(session.promptAsync).not.toHaveBeenCalled();
      },
    );

    it("does not leave a superseded regeneration busy if restoring fails", async () => {
      const deferred = createDeferred<unknown>();
      const error = new Error("restore failed");
      const { controller, session } = await createLoadedController({
        revert: vi.fn(() => deferred.promise),
        unrevert: vi.fn().mockRejectedValue(error),
      });
      const request = controller.regenerate("msg_1");
      await expect(controller.unrevert()).rejects.toBe(error);
      deferred.resolve({
        data: { id: "ses_1", revert: { messageID: "msg_1" } },
      });
      await request;
      expect(controller.getState().runState).toEqual({ type: "error", error });
      expect(session.promptAsync).not.toHaveBeenCalled();
    });

    it("does not resend after a newer session event restores the turn", async () => {
      const deferred = createDeferred<unknown>();
      const { controller, eventSource, session } = await createLoadedController(
        { revert: vi.fn(() => deferred.promise) },
      );
      const request = controller.regenerate("msg_1");
      eventSource.emit({
        type: "session.updated",
        sessionId: "ses_1",
        properties: { info: { id: "ses_1", time: { updated: 12 } } },
        raw: {},
      });
      deferred.resolve({
        data: {
          id: "ses_1",
          time: { updated: 11 },
          revert: { messageID: "msg_1" },
        },
      });
      await request;
      expect(session.promptAsync).not.toHaveBeenCalled();
      expect(controller.getState().runState.type).toBe("idle");
      expect(texts(controller)).toHaveLength(2);
    });

    it.each(["sendMessage", "stageMessage"] as const)(
      "keeps reverted replies hidden during %s cleanup",
      async (send) => {
        const { controller, eventSource } = await createLoadedController();
        await controller.revert("msg_1");
        await controller[send]({
          parentId: null,
          sourceId: null,
          role: "user",
          content: [{ type: "text", text: "another question" }],
          attachments: [],
          metadata: { custom: {} },
          runConfig: {},
          createdAt: new Date(),
        });
        if (send === "stageMessage") {
          const pending = projectOpenCodeThreadMessages(
            controller.getState(),
          )[0]!;
          expect(await controller.sendStagedMessage(pending.id!)).toBe(true);
        }
        eventSource.emit({
          type: "message.removed",
          sessionId: "ses_1",
          properties: { messageID: "msg_1" },
          raw: {},
        });
        expect(texts(controller)).toEqual(["another question"]);
        eventSource.emit({
          type: "message.removed",
          sessionId: "ses_1",
          properties: { messageID: "msg_2" },
          raw: {},
        });
        expect(texts(controller)).toEqual(["another question"]);
      },
    );

    it("does not acknowledge a resend against the original during refresh", async () => {
      const original = {
        info: userInfo("msg_1", Date.now()),
        parts: [history[0]!.parts[0]],
      };
      const { controller } = await createLoadedController({
        get: vi
          .fn()
          .mockResolvedValueOnce({ data: { id: "ses_1" } })
          .mockResolvedValue({
            data: { id: "ses_1", revert: { messageID: "msg_1" } },
          }),
        messages: vi.fn().mockResolvedValue({ data: [original] }),
      });
      await controller.regenerate("msg_1");
      await controller.refresh();
      expect(texts(controller)).toEqual(["summarize this"]);
    });

    it("resolves conflicting stream echoes in the same millisecond from the server", async () => {
      const restored = { id: "ses_1", time: { updated: 11 } };
      const reverted = { ...restored, revert: { messageID: "msg_1" } };
      const get = vi
        .fn()
        .mockResolvedValueOnce({ data: reverted })
        .mockResolvedValue({ data: restored });
      const deferred = createDeferred<unknown>();
      const { controller, eventSource } = await createLoadedController({
        get,
        unrevert: vi.fn(() => deferred.promise),
      });
      const echo = () =>
        eventSource.emit({
          type: "session.updated",
          sessionId: "ses_1",
          properties: { info: reverted },
          raw: {},
        });
      const restoring = controller.unrevert();
      echo();
      deferred.resolve({ data: restored });
      await restoring;
      expect(texts(controller)).toHaveLength(2);
      echo();
      expect(texts(controller)).toHaveLength(2);
      await waitFor(() => expect(get.mock.calls.length).toBeGreaterThan(1));
      expect(texts(controller)).toHaveLength(2);
    });

    it("reverts the turn, then sends its message again as it was sent", async () => {
      const { calls, controller, session } = await createLoadedController();

      await controller.regenerate("msg_1");

      expect(calls).toEqual(["revert", "prompt"]);
      expect(session.revert).toHaveBeenCalledWith(
        { sessionID: "ses_1", messageID: "msg_1" },
        { throwOnError: true },
      );
      expect(session.promptAsync).toHaveBeenCalledWith(
        {
          sessionID: "ses_1",
          parts: [
            { type: "text", text: "summarize this" },
            {
              type: "file",
              mime: "text/plain",
              filename: "notes.txt",
              url: "data:text/plain;base64,aGk=",
            },
            { type: "agent", name: "explore" },
          ],
          model: { providerID: "openai", modelID: "gpt" },
          agent: "plan",
          variant: "high",
        },
        { throwOnError: true },
      );
      expect(controller.getState().runState.type).toBe("streaming");
    });

    it.each([
      ["alone", []],
      [
        "beside the file it is about",
        [{ type: "file", mime: "text/plain", url: "file:///src/bar.ts" }],
      ],
    ])("sends a review comment again %s", async (_label, files) => {
      const comment = {
        type: "text",
        text: "The user made the following comment regarding line 3 of src/bar.ts: check this",
        synthetic: true,
        metadata: {
          opencodeComment: { path: "src/bar.ts", comment: "check this" },
        },
      };
      const generated = {
        type: "text",
        text: "Called the Read tool",
        synthetic: true,
      };
      const { controller, session } = await createLoadedController({
        messages: vi.fn().mockResolvedValue({
          data: [
            {
              info: userInfo("msg_1", 1),
              parts: [comment, generated, ...files].map((fields, index) =>
                part(`prt_${index}`, "msg_1", fields),
              ),
            },
          ],
        }),
      });

      await controller.regenerate("msg_1");

      expect(session.promptAsync.mock.calls[0]![0].parts).toEqual([
        comment,
        ...files,
      ]);
      expect(texts(controller)).toEqual([comment.text]);
    });

    it("answers with the model and agent the app selects", async () => {
      const { controller, session } = await createLoadedController();
      const model = { providerID: "anthropic", modelID: "claude" };

      await controller.regenerate("msg_1", { model, agent: "build" });

      const prompt = session.promptAsync.mock.calls[0]![0];
      expect(prompt).toMatchObject({ model, agent: "build" });
      expect(prompt).not.toHaveProperty("variant");
    });

    it("replaces the old turn with the new one the server reports", async () => {
      const deferred = createDeferred<unknown>();
      const { controller, eventSource } = await createLoadedController({
        revert: vi.fn(() => deferred.promise),
      });
      eventSource.emit({
        type: "message.updated",
        sessionId: "ses_1",
        properties: { info: userInfo("msg_later", 3) },
        raw: {},
      });
      const regenerating = controller.regenerate("msg_1");

      const emit = (type: string, properties: Record<string, unknown>) =>
        eventSource.emit({
          type,
          sessionId: "ses_1",
          properties: { sessionID: "ses_1", ...properties },
          raw: undefined,
        } as OpenCodeServerEvent);
      const restored = { id: "ses_1", time: { updated: 10 } };
      emit("session.updated", { info: restored });
      deferred.resolve({
        data: {
          id: "ses_1",
          time: { updated: 11 },
          revert: { messageID: "msg_1" },
        },
      });
      await regenerating;
      expect(texts(controller)).toEqual(["summarize this"]);
      emit("session.updated", { info: restored });
      expect(texts(controller)).toEqual(["summarize this"]);
      emit("message.removed", { messageID: "msg_1" });
      expect(texts(controller)).toEqual(["summarize this"]);
      emit("message.removed", { messageID: "msg_2" });
      expect(texts(controller)).toEqual(["summarize this"]);

      emit("message.removed", { messageID: "msg_later" });
      emit("session.updated", { info: { id: "ses_1", time: { updated: 12 } } });
      emit("message.updated", { info: userInfo("msg_3", Date.now()) });
      emit("message.part.updated", {
        part: part("prt_6", "msg_3", { type: "text", text: "summarize this" }),
      });
      expect(texts(controller)).toEqual(["summarize this"]);
      expect(controller.getState().pendingUserMessages).toEqual({});
    });

    it("sends nothing when the run is cancelled before the revert ends", async () => {
      const revert = createDeferred<unknown>();
      const { controller, session } = await createLoadedController({
        revert: vi.fn(() => revert.promise),
        abort: vi.fn().mockResolvedValue({}),
      });

      const regenerating = controller.regenerate("msg_1");
      await controller.cancel();
      await controller.cancel();
      revert.resolve({});
      await regenerating;

      expect(session.promptAsync).not.toHaveBeenCalled();
      expect(controller.getState().runState).toEqual({ type: "idle" });
      expect(controller.getState().pendingUserMessages).toEqual({});
    });

    it("leaves the cancel of a later message alone when the revert ends", async () => {
      const revert = createDeferred<unknown>();
      const laterAbort = createDeferred<unknown>();
      const { controller } = await createLoadedController({
        revert: vi.fn(() => revert.promise),
        abort: vi
          .fn()
          .mockResolvedValueOnce({})
          .mockReturnValueOnce(laterAbort.promise),
      });

      const regenerating = controller.regenerate("msg_1");
      await controller.cancel();
      await controller.sendMessage({
        role: "user",
        content: [{ type: "text", text: "later" }],
      } as never);
      const cancelling = controller.cancel();
      revert.resolve({});
      await regenerating;

      expect(controller.getState().runState).toEqual({ type: "cancelling" });
      laterAbort.resolve({});
      await cancelling;
    });

    it("sends nothing when the revert fails", async () => {
      const error = new Error("session busy");
      const { controller, session } = await createLoadedController({
        revert: vi.fn().mockRejectedValue(error),
      });

      await expect(controller.regenerate("msg_1")).rejects.toBe(error);

      expect(session.promptAsync).not.toHaveBeenCalled();
      expect(controller.getState().runState).toEqual({ type: "error", error });
      expect(controller.getState().pendingUserMessages).toEqual({});
    });

    it("reverts nothing for a message it cannot send again", async () => {
      const { controller, session } = await createLoadedController();

      await expect(controller.regenerate("msg_2")).rejects.toThrow(
        "sent user message",
      );
      await expect(controller.regenerate("missing")).rejects.toThrow(
        "sent user message",
      );

      expect(session.revert).not.toHaveBeenCalled();
    });
  });

  describe("revert", () => {
    const createRevertController = () => {
      const client = {
        session: { revert: vi.fn().mockResolvedValue({}) },
      };
      const controller = new OpenCodeThreadController(
        client as never,
        () => ({ subscribe: () => () => {} }),
        "ses_1",
      );
      return { client, controller };
    };

    it("leaves an idle thread idle so the composer stays usable", async () => {
      const { client, controller } = createRevertController();
      expect(controller.getState().runState.type).toBe("idle");

      await controller.revert("msg_1");

      // Reverting a finished turn produces no busy-to-idle transition, so a
      // `reverting` state entered here would never be left.
      expect(controller.getState().runState.type).toBe("idle");
      expect(client.session.revert).toHaveBeenCalledWith(
        { sessionID: "ses_1", messageID: "msg_1" },
        { throwOnError: true },
      );
    });

    it("marks a running thread as reverting", async () => {
      const { controller } = createRevertController();
      (
        controller as unknown as { dispatch: (event: unknown) => void }
      ).dispatch({ type: "run.started" });
      expect(controller.getState().runState.type).toBe("streaming");

      await controller.revert("msg_1");

      expect(controller.getState().runState.type).toBe("reverting");
    });

    it("reports a failed revert when a part update arrives while it is in flight", async () => {
      const revert = createDeferred<unknown>();
      const error = new Error("revert failed");
      const eventSource = createEventSource();
      const client = { session: { revert: vi.fn(() => revert.promise) } };
      const controller = new OpenCodeThreadController(
        client as never,
        () => eventSource,
        "ses_1",
      );
      controller.subscribe(vi.fn());
      (
        controller as unknown as { dispatch: (event: unknown) => void }
      ).dispatch({ type: "run.started" });
      eventSource.emit({
        type: "message.updated",
        sessionId: "ses_1",
        properties: {
          info: {
            id: "msg_assistant",
            role: "assistant",
            sessionID: "ses_1",
            providerID: "provider",
            modelID: "model",
            time: { created: 1001 },
          },
        },
        raw: {},
      });
      eventSource.emit({
        type: "message.part.updated",
        sessionId: "ses_1",
        properties: {
          part: {
            id: "prt_1",
            type: "text",
            text: "Hello",
            sessionID: "ses_1",
            messageID: "msg_assistant",
          },
        },
        raw: {},
      });

      const reverting = controller.revert("msg_assistant");
      expect(controller.getState().runState.type).toBe("reverting");

      // The revert RPC is still in flight, so the server keeps streaming.
      eventSource.emit({
        type: "message.part.delta",
        sessionId: "ses_1",
        properties: {
          messageID: "msg_assistant",
          partID: "prt_1",
          field: "text",
          delta: " world",
        },
        raw: {},
      });

      revert.reject(error);
      await expect(reverting).rejects.toBe(error);
      expect(controller.getState().runState.type).toBe("error");
    });

    it("surfaces a failed revert as a run error", async () => {
      const error = new Error("revert failed");
      const client = {
        session: { revert: vi.fn().mockRejectedValue(error) },
      };
      const controller = new OpenCodeThreadController(
        client as never,
        () => ({ subscribe: () => () => {} }),
        "ses_1",
      );

      await expect(controller.revert("msg_1")).rejects.toThrow("revert failed");

      expect(controller.getState().runState).toMatchObject({ type: "error" });
    });

    it("keeps an idle thread free of errors when an older revert fails", async () => {
      const first = createDeferred<unknown>();
      const second = createDeferred<unknown>();
      const { client, controller } = createRevertController();
      client.session.revert
        .mockImplementationOnce(() => first.promise)
        .mockImplementationOnce(() => second.promise);

      const olderRevert = controller.revert("msg_1");
      const newerRevert = controller.revert("msg_2");

      first.reject(new Error("older revert failed"));
      await expect(olderRevert).rejects.toThrow("older revert failed");
      expect(controller.getState().runState.type).toBe("idle");

      second.resolve({});
      await newerRevert;
      expect(controller.getState().runState.type).toBe("idle");
    });

    it("surfaces the latest idle revert failure despite an older pending revert", async () => {
      const first = createDeferred<unknown>();
      const second = createDeferred<unknown>();
      const { client, controller } = createRevertController();
      client.session.revert
        .mockImplementationOnce(() => first.promise)
        .mockImplementationOnce(() => second.promise);

      const olderRevert = controller.revert("msg_1");
      const newerRevert = controller.revert("msg_2");
      const latestError = new Error("latest revert failed");

      second.reject(latestError);
      await expect(newerRevert).rejects.toBe(latestError);
      expect(controller.getState().runState).toEqual({
        type: "error",
        error: latestError,
      });

      first.reject(new Error("older revert failed"));
      await expect(olderRevert).rejects.toThrow("older revert failed");
      expect(controller.getState().runState).toEqual({
        type: "error",
        error: latestError,
      });
    });

    it.each(["idle", "running"] as const)(
      "keeps a newer run active when a revert started while %s fails",
      async (initialState) => {
        const revert = createDeferred<unknown>();
        const error = new Error("revert failed");
        const client = {
          session: {
            revert: vi
              .fn()
              .mockImplementationOnce(() => revert.promise)
              .mockResolvedValue({}),
            promptAsync: vi.fn().mockResolvedValue({}),
          },
        };
        const controller = new OpenCodeThreadController(
          client as never,
          () => ({ subscribe: () => () => {} }),
          "ses_1",
        );
        const send = (text: string) =>
          controller.sendMessage({
            role: "user",
            parentId: null,
            sourceId: null,
            content: [{ type: "text", text }],
            attachments: [],
            metadata: { custom: {} },
            runConfig: {},
            createdAt: new Date(),
          });

        if (initialState === "running") {
          await send("run A");
        }
        const reverting = controller.revert("msg_1");
        expect(controller.getState().runState.type).toBe(
          initialState === "running" ? "reverting" : "idle",
        );

        await send("run B");
        expect(controller.getState().runState.type).toBe("streaming");
        if (initialState === "running") {
          await controller.revert("msg_2");
        }
        const newerRunState =
          initialState === "running" ? "reverting" : "streaming";
        expect(controller.getState().runState.type).toBe(newerRunState);

        revert.reject(error);
        await expect(reverting).rejects.toBe(error);
        expect(controller.getState().runState.type).toBe(newerRunState);
      },
    );

    it("keeps the run idle when revert fails after an idle status", async () => {
      const revert = createDeferred<unknown>();
      const error = new Error("revert failed");
      const eventSource = createEventSource();
      const client = { session: { revert: vi.fn(() => revert.promise) } };
      const controller = new OpenCodeThreadController(
        client as never,
        () => eventSource,
        "ses_1",
      );
      controller.subscribe(vi.fn());
      (
        controller as unknown as { dispatch: (event: unknown) => void }
      ).dispatch({ type: "run.started" });

      const reverting = controller.revert("msg_1");
      eventSource.emit({
        type: "session.status",
        sessionId: "ses_1",
        properties: { status: { type: "idle" } },
        raw: {},
      });
      expect(controller.getState().runState.type).toBe("idle");

      revert.reject(error);
      await expect(reverting).rejects.toBe(error);
      expect(controller.getState().runState.type).toBe("idle");
    });
  });
});
