// @vitest-environment jsdom

import { renderHook, waitFor } from "@testing-library/react";
import {
  type AssistantCloud,
  CloudAPIError,
  CloudRunReporter,
} from "assistant-cloud";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { ThreadAssistantMessage } from "../../../types/message";
import {
  useAssistantCloudThreadHistoryAdapter,
  useScopedAssistantCloudThreadHistoryAdapter,
} from "./AssistantCloudThreadHistoryAdapter";
import { auiV0Encode } from "./auiV0";

const mocks = vi.hoisted(() => {
  const makeClient = (
    remoteId: string | undefined,
    id = remoteId ?? "local-thread",
    initializeRemoteId = remoteId ?? id,
  ) => {
    const threadListItem = {
      source: "threads",
      getState: () => ({ id, remoteId }),
      initialize: async () => ({
        remoteId: initializeRemoteId,
        externalId: undefined,
      }),
    };
    return {
      threadListItem,
      threads: {
        item: vi.fn(() => threadListItem),
        getState: () => ({
          mainThreadId: id,
          threadItems: [{ id, remoteId }],
        }),
      },
      thread: { getState: () => ({ isEmpty: false, suggestions: [] }) },
      on: () => () => {},
      subscribe: () => () => {},
    } as unknown as import("@assistant-ui/store").AssistantClient;
  };

  const makeSplitClient = (remoteId: string) => {
    const itemShape = () => ({
      source: "threads",
      getState: () => ({ id: remoteId, remoteId }),
      initialize: async () => ({ remoteId, externalId: undefined }),
    });
    const live = itemShape();
    const listItem = itemShape();
    return {
      threadListItem: live,
      threads: {
        item: vi.fn(() => listItem),
        getState: () => ({
          mainThreadId: remoteId,
          threadItems: [{ id: remoteId, remoteId }],
        }),
      },
      thread: { getState: () => ({ isEmpty: false, suggestions: [] }) },
      on: () => () => {},
      subscribe: () => () => {},
    } as unknown as import("@assistant-ui/store").AssistantClient;
  };

  return {
    makeClient,
    makeSplitClient,
    aui: makeClient("thread-1"),
  };
});

vi.mock("@assistant-ui/store", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@assistant-ui/store")>()),
  useAui: () => mocks.aui,
}));

const makeCloud = (telemetry: Partial<AssistantCloud["telemetry"]> = {}) =>
  ({
    threads: {
      messages: {
        list: vi.fn().mockResolvedValue({ messages: [] }),
        create: vi.fn().mockResolvedValue({ message_id: "remote-message-1" }),
        update: vi.fn().mockResolvedValue(undefined),
        delete: vi.fn().mockResolvedValue(undefined),
        feedback: vi.fn().mockResolvedValue({
          feedback_id: "feedback-1",
          type: "positive",
        }),
      },
    },
    events: { track: vi.fn() },
    telemetry: { enabled: true, ...telemetry },
    runs: { report: vi.fn().mockResolvedValue(undefined) },
  }) as unknown as AssistantCloud;

const tracked = (cloud: AssistantCloud, kind: string) =>
  vi
    .mocked(cloud.events.track)
    .mock.calls.map(([event]) => event)
    .filter((event) => event.kind === kind);

const makeAssistantMessage = (id: string): ThreadAssistantMessage => ({
  id,
  role: "assistant",
  content: [{ type: "text", text: "done" }],
  status: { type: "complete", reason: "stop" },
  createdAt: new Date(0),
  metadata: {
    unstable_state: null,
    unstable_annotations: [],
    unstable_data: [],
    steps: [],
    custom: {},
  },
});

const deferred = <T,>() => {
  let resolve!: (value: T) => void;
  let reject!: (error: unknown) => void;
  const promise = new Promise<T>((res, rej) => {
    resolve = res;
    reject = rej;
  });
  return { promise, resolve, reject };
};

function assertDefined<T>(value: T): asserts value is NonNullable<T> {
  if (value == null) throw new Error("Expected adapter method to be defined");
}

type TelemetryMessage = { id: string; [key: string]: unknown };

const makeToolCallMessage = (
  id: string,
  result?: unknown,
): ThreadAssistantMessage => ({
  ...makeAssistantMessage(id),
  content: [
    {
      type: "tool-call",
      toolCallId: "call-1",
      toolName: "lookup_weather",
      args: {},
      argsText: "{}",
      ...(result !== undefined && { result }),
    },
  ],
});

afterEach(() => {
  vi.restoreAllMocks();
});

describe("formatted run prompt telemetry", () => {
  const format = {
    format: "ai-sdk/v6",
    encode: ({ message }: { message: TelemetryMessage }) => message,
    decode: ({
      parent_id,
      content,
    }: {
      parent_id: string | null;
      content: TelemetryMessage;
    }) => ({
      parentId: parent_id,
      message: content,
    }),
    getId: (message: TelemetryMessage) => message.id,
  };
  const prompt = {
    parentId: null,
    message: {
      id: "local-user-1",
      role: "user",
      parts: [{ type: "text", text: "hello" }],
    },
  };
  const message: ThreadAssistantMessage = {
    ...makeAssistantMessage("unanswered"),
    content: [],
    status: { type: "incomplete", reason: "cancelled" },
  };

  it("resolves a stored prompt ID and omits an unmapped prompt ID", async () => {
    mocks.aui = mocks.makeClient("thread-1");
    const cloud = makeCloud();
    const report = vi.spyOn(CloudRunReporter.prototype, "report");
    const { result } = renderHook(() =>
      useAssistantCloudThreadHistoryAdapter({ current: cloud }),
    );
    const formatted = result.current.withFormat!(format);
    await formatted.append(prompt);

    formatted.reportTelemetry!([], { message, userMessageId: "local-user-1" });
    await waitFor(() => expect(cloud.runs.report).toHaveBeenCalledOnce());
    expect(report.mock.calls[0]![0]).toEqual(
      expect.objectContaining({
        threadId: "thread-1",
        userMessageId: "remote-message-1",
      }),
    );
    formatted.reportTelemetry!([], { message, userMessageId: "missing-user" });
    await waitFor(() => expect(cloud.runs.report).toHaveBeenCalledTimes(2));
    expect(report.mock.calls[1]![0]).not.toEqual(
      expect.objectContaining({ userMessageId: expect.anything() }),
    );
    expect(vi.mocked(cloud.runs.report).mock.calls[1]![0]).not.toHaveProperty(
      "user_message_id",
    );
  });

  it.each(["succeeds", "fails", "changes scope"] as const)(
    "waits for a pending prompt append that %s without delaying a report with no prompt",
    async (outcome) => {
      mocks.aui = mocks.makeClient("thread-1");
      const cloud = makeCloud();
      const pending = deferred<{ message_id: string }>();
      vi.mocked(cloud.threads.messages.create).mockReturnValue(pending.promise);
      const report = vi.spyOn(CloudRunReporter.prototype, "report");
      const scopeRef = { current: "scope-a" };
      const { result } = renderHook(() =>
        useScopedAssistantCloudThreadHistoryAdapter(
          { current: cloud },
          scopeRef,
        ),
      );
      const formatted = result.current.withFormat!(format);
      const appending = formatted.append(prompt);
      const appendResult = appending.then(
        () => undefined,
        (error: unknown) => error,
      );
      await waitFor(() =>
        expect(cloud.threads.messages.create).toHaveBeenCalledOnce(),
      );

      formatted.reportTelemetry!([], {
        message,
        userMessageId: "local-user-1",
      });
      formatted.reportTelemetry!([], { message });
      await waitFor(() => expect(cloud.runs.report).toHaveBeenCalled());
      expect(report).toHaveBeenCalledOnce();
      expect(report.mock.calls[0]![0]).not.toEqual(
        expect.objectContaining({ userMessageId: expect.anything() }),
      );

      if (outcome === "changes scope") scopeRef.current = "scope-b";
      if (outcome === "fails") pending.reject(new Error("append failed"));
      else pending.resolve({ message_id: "remote-user-1" });
      expect(await appendResult).toEqual(
        outcome === "fails" ? new Error("append failed") : undefined,
      );

      if (outcome === "changes scope") {
        await new Promise((resolve) => setTimeout(resolve, 0));
        expect(report).toHaveBeenCalledOnce();
        expect(cloud.runs.report).toHaveBeenCalledOnce();
      } else {
        await waitFor(() => expect(cloud.runs.report).toHaveBeenCalledTimes(2));
        expect(report.mock.calls[1]![0]).toEqual(
          expect.objectContaining({
            threadId: "thread-1",
            userMessageId: outcome === "succeeds" ? "remote-user-1" : undefined,
          }),
        );
        if (outcome === "fails")
          expect(
            vi.mocked(cloud.runs.report).mock.calls[1]![0],
          ).not.toHaveProperty("user_message_id");
      }
    },
  );
});

describe("useAssistantCloudThreadHistoryAdapter", () => {
  it("tracks cloud engagement events without message content", async () => {
    const now = vi.spyOn(Date, "now").mockReturnValue(100);
    const listeners = new Map<string, (payload: any) => void>();
    let notify: (() => void) | undefined;
    const threadState = {
      isEmpty: false,
      suggestions: [] as { prompt: string }[],
    };
    const threadListItem = {
      source: "threads",
      getState: () => ({ id: "thread-1", remoteId: "thread-1" }),
      initialize: async () => ({ remoteId: "thread-1", externalId: undefined }),
    };
    mocks.aui = {
      threadListItem,
      threads: {
        item: vi.fn(() => threadListItem),
        getState: () => ({
          mainThreadId: "thread-1",
          threadItems: [{ id: "thread-1", remoteId: "thread-1" }],
        }),
      },
      thread: { getState: () => threadState },
      on: vi.fn((selector, callback) => {
        listeners.set(selector.event, callback);
        return () => listeners.delete(selector.event);
      }),
      subscribe: vi.fn((callback) => {
        notify = callback;
        return () => {};
      }),
    } as unknown as import("@assistant-ui/store").AssistantClient;
    const cloud = makeCloud();
    const { result } = renderHook(() =>
      useAssistantCloudThreadHistoryAdapter({ current: cloud }),
    );
    const message = makeAssistantMessage("local-message-1");

    await result.current.append({ parentId: null, message });
    await waitFor(() => expect(listeners.size).toBeGreaterThan(0));

    listeners.get("thread.runEnd")!({ threadId: "thread-1" });
    now.mockReturnValue(125);
    listeners.get("composer.send")!({
      threadId: "thread-1",
      chars: 5,
      attachments: 1,
      suggestion: true,
    });
    listeners.get("composer.send")!({
      threadId: "thread-1",
      messageId: "local-message-1",
      chars: 7,
      attachments: 0,
    });
    listeners.get("thread.runStart")!({ threadId: "thread-1" });
    now.mockReturnValue(150);
    listeners.get("thread.cancelRun")!({ threadId: "thread-1" });
    listeners.get("message.reload")!({
      threadId: "thread-1",
      messageId: "local-message-1",
    });
    listeners.get("message.branchSwitched")!({
      threadId: "thread-1",
      messageId: "local-message-1",
    });
    listeners.get("message.copied")!({
      threadId: "thread-1",
      messageId: "local-message-1",
    });
    listeners.get("thread.toolApprovalAnswered")!({
      threadId: "thread-1",
      messageId: "local-message-1",
      toolCallId: "tool-approved",
      toolName: "send_email",
      approved: true,
    });
    listeners.get("thread.toolApprovalAnswered")!({
      threadId: "thread-1",
      messageId: "local-message-1",
      toolCallId: "tool-rejected",
      toolName: "delete_account",
      approved: false,
    });
    listeners.get("composer.attachmentAdd")!({
      threadId: "thread-1",
      contentType: "image/png",
    });
    listeners.get("composer.attachmentAddError")!({
      threadId: "thread-1",
      reason: "adapter-error",
      message: "not sent",
      contentType: "application/pdf",
    });
    listeners.get("threads.selectionChanged")!({
      threadId: "thread-1",
      previousThreadId: "thread-0",
    });
    listeners.get("message.speak")!({
      threadId: "thread-1",
      messageId: "local-message-1",
    });
    listeners.get("thread.voiceStarted")!({ threadId: "thread-1" });
    listeners.get("message.error")!({
      threadId: "thread-1",
      messageId: "local-message-1",
      reason: "error",
    });
    listeners.get("message.error")!({
      threadId: "thread-1",
      messageId: "local-message-2",
      reason: "error",
    });
    threadState.isEmpty = true;
    threadState.suggestions = [{ prompt: "one" }, { prompt: "two" }];
    notify!();
    await waitFor(() =>
      expect(vi.mocked(cloud.events.track).mock.calls.length).toBeGreaterThan(
        12,
      ),
    );

    expect(
      vi.mocked(cloud.events.track).mock.calls.map(([event]) => event),
    ).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          kind: "message_sent",
          thread_id: "thread-1",
          value: 25,
          props: { chars: 5, attachments: 1 },
        }),
        expect.objectContaining({
          kind: "message_edited",
          thread_id: "thread-1",
          message_id: "remote-message-1",
          props: { chars: 7 },
        }),
        expect.objectContaining({ kind: "suggestion_clicked" }),
        expect.objectContaining({ kind: "run_stopped", value: 25 }),
        expect.objectContaining({ kind: "message_regenerated" }),
        expect.objectContaining({ kind: "branch_switched" }),
        expect.objectContaining({ kind: "message_copied" }),
        expect.objectContaining({
          kind: "tool_approved",
          message_id: "remote-message-1",
          props: { toolCallId: "tool-approved", toolName: "send_email" },
        }),
        expect.objectContaining({
          kind: "tool_rejected",
          message_id: "remote-message-1",
          props: { toolCallId: "tool-rejected", toolName: "delete_account" },
        }),
        expect.objectContaining({
          kind: "attachment_added",
          props: { type: "image/png" },
        }),
        expect.objectContaining({
          kind: "attachment_failed",
          props: { type: "application/pdf" },
        }),
        expect.objectContaining({ kind: "thread_switched" }),
        expect.objectContaining({ kind: "speech_started" }),
        expect.objectContaining({ kind: "voice_started" }),
        expect.objectContaining({
          kind: "error_shown",
          props: { reason: "error" },
        }),
        expect.objectContaining({ kind: "suggestions_shown", value: 2 }),
      ]),
    );
    expect(
      vi
        .mocked(cloud.events.track)
        .mock.calls.map(([event]) => event)
        .filter((event) => event.kind === "error_shown"),
    ).toHaveLength(1);
  });

  it("drops engagement events resolved after the Cloud scope changes", async () => {
    const initialization = deferred<{
      remoteId: string;
      externalId: undefined;
    }>();
    const listeners = new Map<string, (payload: any) => void>();
    const client = mocks.makeClient(undefined);
    client.threadListItem.initialize = vi.fn(() => initialization.promise);
    client.on = vi.fn((selector, callback) => {
      listeners.set(selector.event, callback);
      return () => listeners.delete(selector.event);
    });
    mocks.aui = client;
    const firstCloud = makeCloud();
    const secondCloud = makeCloud();
    const cloudRef = { current: firstCloud };
    const scopeRef = { current: "workspace-a" };
    renderHook(() =>
      useScopedAssistantCloudThreadHistoryAdapter(cloudRef, scopeRef),
    );
    await waitFor(() => expect(listeners.has("composer.send")).toBe(true));

    listeners.get("composer.send")!({
      threadId: "local-thread",
      chars: 5,
      attachments: 0,
    });
    await vi.waitFor(() =>
      expect(client.threadListItem.initialize).toHaveBeenCalledOnce(),
    );

    cloudRef.current = secondCloud;
    scopeRef.current = "workspace-b";
    initialization.resolve({ remoteId: "thread-a", externalId: undefined });
    await new Promise((resolve) => setTimeout(resolve, 0));

    expect(firstCloud.events.track).not.toHaveBeenCalled();
    expect(secondCloud.events.track).not.toHaveBeenCalled();
  });

  it("drops engagement events while the thread-list adapter is changing", async () => {
    const listeners = new Map<string, (payload: any) => void>();
    const client = mocks.makeClient("thread-1");
    client.threadListItem.initialize = vi
      .fn()
      .mockRejectedValue(new Error("thread-list adapter changed"));
    client.on = vi.fn((selector, callback) => {
      listeners.set(selector.event, callback);
      return () => listeners.delete(selector.event);
    });
    mocks.aui = client;
    const cloud = makeCloud();
    renderHook(() => useAssistantCloudThreadHistoryAdapter({ current: cloud }));
    await waitFor(() => expect(listeners.has("message.copied")).toBe(true));

    listeners.get("message.copied")!({
      threadId: "thread-1",
      messageId: "message-1",
    });
    await new Promise((resolve) => setTimeout(resolve, 0));

    expect(client.threadListItem.initialize).toHaveBeenCalledOnce();
    expect(cloud.events.track).not.toHaveBeenCalled();
  });

  it("keeps engagement state across same-scope Cloud client changes", async () => {
    const now = vi.spyOn(Date, "now").mockReturnValue(100);
    const listeners = new Map<string, (payload: any) => void>();
    const client = mocks.makeClient("thread-1");
    client.on = vi.fn((selector, callback) => {
      listeners.set(selector.event, callback);
      return () => listeners.delete(selector.event);
    });
    mocks.aui = client;
    const firstCloud = makeCloud();
    const secondCloud = makeCloud();
    const cloudRef = { current: firstCloud };
    const scopeRef = { current: "workspace-a" };
    const { rerender } = renderHook(() =>
      useScopedAssistantCloudThreadHistoryAdapter(cloudRef, scopeRef),
    );
    await waitFor(() => expect(listeners.has("thread.runStart")).toBe(true));

    listeners.get("thread.runStart")!({ threadId: "thread-1" });
    now.mockReturnValue(125);
    cloudRef.current = secondCloud;
    rerender();
    listeners.get("thread.cancelRun")!({ threadId: "thread-1" });

    await waitFor(() =>
      expect(secondCloud.events.track).toHaveBeenCalledWith(
        expect.objectContaining({
          kind: "run_stopped",
          thread_id: "thread-1",
          value: 25,
        }),
      ),
    );
    expect(firstCloud.events.track).not.toHaveBeenCalled();
  });

  it("subscribes once per thread list and resolves each event through its own thread", async () => {
    const now = vi.spyOn(Date, "now").mockReturnValue(100);
    const listeners = new Map<string, Set<(payload: any) => void>>();
    const emit = (event: string, payload: unknown) => {
      for (const listener of listeners.get(event) ?? []) listener(payload);
    };
    const listedItem = {
      source: "threads",
      getState: () => ({ id: "thread-3", remoteId: "remote-3" }),
      initialize: async () => ({ remoteId: "remote-3", externalId: undefined }),
    };
    const threads = {
      item: vi.fn(() => listedItem),
      getState: () => ({
        mainThreadId: "thread-2",
        threadItems: [
          { id: "thread-1", remoteId: "remote-1" },
          { id: "thread-2", remoteId: "remote-2" },
          { id: "thread-3", remoteId: "remote-3" },
        ],
      }),
    };
    const makeClient = (id: string, remoteId: string) =>
      ({
        threadListItem: {
          source: "threads",
          getState: () => ({ id, remoteId }),
          initialize: async () => ({ remoteId, externalId: undefined }),
        },
        threads,
        thread: { getState: () => ({ isEmpty: false, suggestions: [] }) },
        on: vi.fn((selector, callback) => {
          let set = listeners.get(selector.event);
          if (!set) {
            set = new Set();
            listeners.set(selector.event, set);
          }
          set.add(callback);
          return () => set.delete(callback);
        }),
        subscribe: vi.fn(() => () => {}),
      }) as unknown as import("@assistant-ui/store").AssistantClient;
    const cloud = makeCloud();

    const firstClient = makeClient("thread-1", "remote-1");
    mocks.aui = firstClient;
    const first = renderHook(() =>
      useAssistantCloudThreadHistoryAdapter({ current: cloud }),
    );
    const secondClient = makeClient("thread-2", "remote-2");
    mocks.aui = secondClient;
    const second = renderHook(() =>
      useAssistantCloudThreadHistoryAdapter({ current: cloud }),
    );
    await waitFor(() => expect(listeners.get("composer.send")?.size).toBe(1));
    expect(listeners.get("threads.selectionChanged")?.size).toBe(1);
    expect(vi.mocked(firstClient.subscribe)).toHaveBeenCalledOnce();
    expect(vi.mocked(secondClient.subscribe)).not.toHaveBeenCalled();

    emit("thread.runStart", { threadId: "thread-2" });
    emit("composer.send", { threadId: "thread-2", chars: 5, attachments: 0 });
    emit("message.error", {
      threadId: "thread-1",
      messageId: "local-message-1",
      reason: "error",
    });
    emit("composer.send", { threadId: "unknown", chars: 9, attachments: 0 });
    emit("threads.selectionChanged", {
      threadId: "thread-3",
      previousThreadId: "thread-2",
    });
    await waitFor(() =>
      expect(tracked(cloud, "thread_switched")).toEqual([
        expect.objectContaining({ thread_id: "remote-3" }),
      ]),
    );
    expect(threads.item).toHaveBeenCalledWith({ id: "thread-3" });
    expect(tracked(cloud, "error_shown")).toEqual([
      expect.objectContaining({ thread_id: "remote-1" }),
    ]);
    expect(tracked(cloud, "message_sent")).toEqual([
      expect.objectContaining({
        thread_id: "remote-2",
        props: { chars: 5, attachments: 0 },
      }),
    ]);

    first.unmount();
    expect(listeners.get("composer.send")?.size).toBe(1);
    expect(vi.mocked(secondClient.subscribe)).toHaveBeenCalledOnce();
    now.mockReturnValue(160);
    emit("thread.cancelRun", { threadId: "thread-2" });
    await waitFor(() =>
      expect(tracked(cloud, "run_stopped")).toEqual([
        expect.objectContaining({ thread_id: "remote-2", value: 60 }),
      ]),
    );

    emit("composer.send", { threadId: "thread-2", chars: 7, attachments: 0 });
    second.unmount();
    expect(listeners.get("composer.send")?.size).toBe(0);
    expect(listeners.get("threads.selectionChanged")?.size).toBe(0);
    await waitFor(() => expect(tracked(cloud, "message_sent")).toHaveLength(2));
    expect(tracked(cloud, "message_sent")[1]).toMatchObject({
      thread_id: "remote-2",
      props: { chars: 7, attachments: 0 },
    });
  });

  it("refreshes formatted persistence when the Cloud client changes", async () => {
    mocks.aui = mocks.makeClient("thread-1");
    const firstCloud = makeCloud();
    const secondCloud = makeCloud();
    const cloudRef = { current: firstCloud };
    const { result } = renderHook(() =>
      useAssistantCloudThreadHistoryAdapter(cloudRef),
    );
    assertDefined(result.current.withFormat);
    const formatted = result.current.withFormat<
      { id: string },
      Record<string, unknown>
    >({
      format: "test",
      encode: ({ message }) => message,
      decode: ({ parent_id, content }) => ({
        parentId: parent_id,
        message: content as { id: string },
      }),
      getId: (message) => message.id,
    });

    await formatted.load();
    await formatted.load();

    expect(firstCloud.threads.messages.list).toHaveBeenCalledTimes(2);

    cloudRef.current = secondCloud;
    await formatted.load();

    expect(firstCloud.threads.messages.list).toHaveBeenCalledTimes(2);
    expect(secondCloud.threads.messages.list).toHaveBeenCalledOnce();
    expect(secondCloud.threads.messages.list).toHaveBeenCalledWith("thread-1", {
      format: "test",
      limit: 200,
    });
  });

  it("preserves default message mappings when the Cloud client changes", async () => {
    mocks.aui = mocks.makeClient("thread-1");
    const firstCloud = makeCloud();
    const secondCloud = makeCloud();
    vi.mocked(firstCloud.threads.messages.create).mockResolvedValue({
      message_id: "remote-a",
    });
    vi.mocked(secondCloud.threads.messages.create).mockResolvedValue({
      message_id: "remote-b",
    });
    const cloudRef = { current: firstCloud };
    const { result } = renderHook(() =>
      useAssistantCloudThreadHistoryAdapter(cloudRef),
    );
    const message = makeAssistantMessage("local-message-1");

    await result.current.append({ parentId: null, message });
    cloudRef.current = secondCloud;
    assertDefined(result.current.update);
    await result.current.update({ parentId: null, message });

    expect(secondCloud.threads.messages.update).toHaveBeenCalledWith(
      "thread-1",
      "remote-a",
      expect.anything(),
    );
    expect(secondCloud.threads.messages.create).not.toHaveBeenCalled();
  });

  it("deletes an appended default message by its Cloud ID", async () => {
    mocks.aui = mocks.makeClient("delete-default-thread");
    const cloud = makeCloud();
    const { result } = renderHook(() =>
      useAssistantCloudThreadHistoryAdapter({ current: cloud }),
    );
    const item = {
      parentId: null,
      message: makeAssistantMessage("delete-default-local"),
    };
    await result.current.append(item);
    await result.current.delete?.([item]);
    expect(cloud.threads.messages.delete).toHaveBeenCalledWith(
      "delete-default-thread",
      ["remote-message-1"],
    );
  });

  it("deletes an appended formatted message by its Cloud ID", async () => {
    mocks.aui = mocks.makeClient("delete-formatted-thread");
    const cloud = makeCloud();
    const { result } = renderHook(() =>
      useAssistantCloudThreadHistoryAdapter({ current: cloud }),
    );
    const formatted = result.current.withFormat!({
      format: "test/v1",
      encode: ({ message }) => message,
      decode: ({ parent_id, content }) => ({
        parentId: parent_id,
        message: content as { id: string },
      }),
      getId: (message: { id: string }) => message.id,
    });
    const item = { parentId: null, message: { id: "delete-formatted-local" } };
    await formatted.append(item);
    await formatted.delete?.([item]);
    expect(cloud.threads.messages.delete).toHaveBeenCalledWith(
      "delete-formatted-thread",
      ["remote-message-1"],
    );
  });

  it("does not create a Cloud thread to delete local messages", async () => {
    mocks.aui = mocks.makeClient(undefined, "delete-local-thread");
    const cloud = makeCloud();
    const { result } = renderHook(() =>
      useAssistantCloudThreadHistoryAdapter({ current: cloud }),
    );
    const item = {
      parentId: null,
      message: makeAssistantMessage("delete-local-message"),
    };
    await result.current.delete?.([item]);
    const formatted = result.current.withFormat!({
      format: "test/v1",
      encode: ({ message }) => message,
      decode: ({ parent_id, content }) => ({
        parentId: parent_id,
        message: content as { id: string },
      }),
      getId: (message: { id: string }) => message.id,
    });
    await formatted.delete?.([
      { parentId: null, message: { id: "delete-local-message" } },
    ]);
    expect(cloud.threads.messages.delete).not.toHaveBeenCalled();
    expect(cloud.threads.messages.create).not.toHaveBeenCalled();
  });

  it("preserves default message mappings across adapter mounts", async () => {
    mocks.aui = mocks.makeClient("thread-1");
    const cloud = makeCloud();
    const cloudRef = { current: cloud };
    const message = makeAssistantMessage("local-message-1");
    const first = renderHook(() =>
      useAssistantCloudThreadHistoryAdapter(cloudRef),
    );

    await first.result.current.append({ parentId: null, message });

    const second = renderHook(() =>
      useAssistantCloudThreadHistoryAdapter(cloudRef),
    );
    assertDefined(second.result.current.update);
    await second.result.current.update({ parentId: null, message });

    expect(cloud.threads.messages.create).toHaveBeenCalledOnce();
    expect(cloud.threads.messages.update).toHaveBeenCalledWith(
      "thread-1",
      "remote-message-1",
      expect.anything(),
    );
  });

  it("keeps a stale append from populating the replacement Cloud scope", async () => {
    mocks.aui = mocks.makeClient("thread-1");
    let resolveFirst!: (value: { message_id: string }) => void;
    const firstCloud = makeCloud();
    vi.mocked(firstCloud.threads.messages.create).mockReturnValue(
      new Promise((resolve) => {
        resolveFirst = resolve;
      }),
    );
    const secondCloud = makeCloud();
    vi.mocked(secondCloud.threads.messages.create).mockResolvedValue({
      message_id: "remote-b",
    });
    const cloudRef = { current: firstCloud };
    const scopeRef = { current: "workspace-a" };
    const { result } = renderHook(() =>
      useScopedAssistantCloudThreadHistoryAdapter(cloudRef, scopeRef),
    );
    const message = makeAssistantMessage("local-message-1");

    const staleAppend = result.current.append({ parentId: null, message });
    await vi.waitFor(() => {
      expect(firstCloud.threads.messages.create).toHaveBeenCalledOnce();
    });

    cloudRef.current = secondCloud;
    scopeRef.current = "workspace-b";
    await result.current.append({ parentId: null, message });
    resolveFirst({ message_id: "remote-a" });
    await staleAppend;
    assertDefined(result.current.update);
    await result.current.update({ parentId: null, message });

    expect(secondCloud.threads.messages.update).toHaveBeenCalledWith(
      "thread-1",
      "remote-b",
      expect.anything(),
    );
  });

  it("rejects an append when its scope changes during thread initialization", async () => {
    const initialization = deferred<{
      remoteId: string;
      externalId: undefined;
    }>();
    const client = mocks.makeClient(undefined);
    client.threadListItem.initialize = vi.fn(() => initialization.promise);
    mocks.aui = client;
    const firstCloud = makeCloud();
    const secondCloud = makeCloud();
    const cloudRef = { current: firstCloud };
    const scopeRef = { current: "workspace-a" };
    const { result } = renderHook(() =>
      useScopedAssistantCloudThreadHistoryAdapter(cloudRef, scopeRef),
    );

    const append = result.current.append({
      parentId: null,
      message: makeAssistantMessage("local-message-1"),
    });
    const rejected = expect(append).rejects.toThrow(
      "Cloud scope changed during the persistence operation",
    );
    await vi.waitFor(() =>
      expect(client.threadListItem.initialize).toHaveBeenCalledOnce(),
    );

    cloudRef.current = secondCloud;
    scopeRef.current = "workspace-b";
    initialization.resolve({ remoteId: "thread-a", externalId: undefined });

    await rejected;
    expect(firstCloud.threads.messages.create).not.toHaveBeenCalled();
    expect(secondCloud.threads.messages.create).not.toHaveBeenCalled();
  });

  it("rejects a formatted append when its scope changes during initialization", async () => {
    const initialization = deferred<{
      remoteId: string;
      externalId: undefined;
    }>();
    const client = mocks.makeClient(undefined);
    client.threadListItem.initialize = vi.fn(() => initialization.promise);
    mocks.aui = client;
    const firstCloud = makeCloud();
    const secondCloud = makeCloud();
    const cloudRef = { current: firstCloud };
    const scopeRef = { current: "workspace-a" };
    const { result } = renderHook(() =>
      useScopedAssistantCloudThreadHistoryAdapter(cloudRef, scopeRef),
    );
    assertDefined(result.current.withFormat);
    const formatted = result.current.withFormat<
      { id: string },
      Record<string, unknown>
    >({
      format: "test",
      encode: ({ message }) => message,
      decode: ({ parent_id, content }) => ({
        parentId: parent_id,
        message: content as { id: string },
      }),
      getId: (message) => message.id,
    });

    const append = formatted.append({
      parentId: null,
      message: { id: "local-message-1" },
    });
    const rejected = expect(append).rejects.toThrow(
      "Cloud scope changed during the persistence operation",
    );
    await vi.waitFor(() =>
      expect(client.threadListItem.initialize).toHaveBeenCalledOnce(),
    );

    cloudRef.current = secondCloud;
    scopeRef.current = "workspace-b";
    initialization.resolve({ remoteId: "thread-a", externalId: undefined });

    await rejected;
    expect(firstCloud.threads.messages.create).not.toHaveBeenCalled();
    expect(secondCloud.threads.messages.create).not.toHaveBeenCalled();
  });

  it("routes existing-thread operations through the thread-list generation guard", async () => {
    const client = mocks.makeClient("thread-1");
    mocks.aui = client;
    const cloud = makeCloud();
    const errorSpy = vi.spyOn(console, "error").mockImplementation(() => {});
    const { result } = renderHook(() =>
      useAssistantCloudThreadHistoryAdapter({ current: cloud }),
    );
    const plainMessage = makeAssistantMessage("plain-message");
    const formattedMessage = makeAssistantMessage("formatted-message");
    assertDefined(result.current.withFormat);
    const formatted = result.current.withFormat({
      format: "aui/v0",
      encode: ({ message }) => message,
      decode: ({ parent_id, content }) => ({
        parentId: parent_id,
        message: content as ThreadAssistantMessage,
      }),
      getId: (message: ThreadAssistantMessage) => message.id,
    });

    await result.current.append({ parentId: null, message: plainMessage });
    await formatted.append({ parentId: null, message: formattedMessage });
    vi.mocked(cloud.threads.messages.create).mockClear();
    vi.mocked(cloud.threads.messages.update).mockClear();
    vi.mocked(cloud.threads.messages.list).mockClear();
    vi.mocked(cloud.threads.messages.feedback).mockClear();
    vi.mocked(cloud.runs.report).mockClear();

    const adapterChanged = new Error("thread-list adapter changed");
    client.threadListItem.initialize = vi
      .fn()
      .mockRejectedValue(adapterChanged);

    assertDefined(result.current.update);
    assertDefined(formatted.update);
    await expect(
      result.current.update({ parentId: null, message: plainMessage }),
    ).rejects.toBe(adapterChanged);
    await expect(result.current.load()).rejects.toBe(adapterChanged);
    await expect(
      formatted.update(
        { parentId: null, message: formattedMessage },
        formattedMessage.id,
      ),
    ).rejects.toBe(adapterChanged);
    await expect(formatted.load()).rejects.toBe(adapterChanged);
    result.current.feedback.submit({ message: plainMessage, type: "positive" });
    assertDefined(formatted.reportTelemetry);
    formatted.reportTelemetry([{ parentId: null, message: formattedMessage }]);

    await waitFor(() =>
      expect(client.threadListItem.initialize).toHaveBeenCalledTimes(6),
    );
    expect(errorSpy).toHaveBeenCalledWith(
      "[assistant-ui] Cloud feedback submission failed:",
      adapterChanged,
    );
    expect(cloud.threads.messages.create).not.toHaveBeenCalled();
    expect(cloud.threads.messages.update).not.toHaveBeenCalled();
    expect(cloud.threads.messages.list).not.toHaveBeenCalled();
    expect(cloud.threads.messages.feedback).not.toHaveBeenCalled();
    expect(cloud.runs.report).not.toHaveBeenCalled();
  });

  it("opens a formatted thread on the message a fresh run answers, over a newer superseded reply", async () => {
    mocks.aui = mocks.makeClient("thread-1");
    const cloud = makeCloud();
    const row = (id: string, parent_id: string | null) => ({
      id,
      parent_id,
      height: 0,
      created_at: new Date(0),
      updated_at: new Date(0),
      format: "test",
      content: { id: `local-${id}` },
    });
    const run = {
      status: "running",
      message_id: null,
      parent_id: "msg_user",
      last_heartbeat_ms_ago: 1_000,
    };
    vi.mocked(cloud.threads.messages.list).mockResolvedValue({
      messages: [row("msg_superseded", "msg_user"), row("msg_user", null)],
      run,
    } as never);
    const { result } = renderHook(() =>
      useAssistantCloudThreadHistoryAdapter({ current: cloud }),
    );
    assertDefined(result.current.withFormat);
    const formatted = result.current.withFormat<
      { id: string },
      Record<string, unknown>
    >({
      format: "test",
      encode: ({ message }) => message,
      decode: ({ parent_id, content }) => ({
        parentId: parent_id,
        message: content as { id: string },
      }),
      getId: (message) => message.id,
    });

    const loaded = await formatted.load();
    expect(loaded.headId).toBe("local-msg_user");
    expect(loaded.messages.map((item) => item.message.id)).toEqual([
      "local-msg_user",
      "local-msg_superseded",
    ]);

    // Once the run is no longer listed, the newest row is the head again.
    vi.mocked(cloud.threads.messages.list).mockResolvedValue({
      messages: [row("msg_superseded", "msg_user"), row("msg_user", null)],
      run: null,
    } as never);
    expect((await formatted.load()).headId).toBeUndefined();
  });

  it("resolves formatted persistence against the current threadListItem", async () => {
    mocks.aui = mocks.makeClient("thread-1");
    const cloud = makeCloud();
    const cloudRef = { current: cloud };
    const { result, rerender } = renderHook(() =>
      useAssistantCloudThreadHistoryAdapter(cloudRef),
    );
    assertDefined(result.current.withFormat);
    const formatted = result.current.withFormat<
      { id: string },
      Record<string, unknown>
    >({
      format: "test",
      encode: ({ message }) => message,
      decode: ({ parent_id, content }) => ({
        parentId: parent_id,
        message: content as { id: string },
      }),
      getId: (message) => message.id,
    });

    await formatted.load();
    expect(cloud.threads.messages.list).toHaveBeenCalledWith("thread-1", {
      format: "test",
      limit: 200,
    });

    mocks.aui = mocks.makeClient("thread-2");
    rerender();
    await formatted.load();
    expect(cloud.threads.messages.list).toHaveBeenCalledWith("thread-2", {
      format: "test",
      limit: 200,
    });
  });

  it("resolves the aui client at call time instead of capturing it", async () => {
    mocks.aui = mocks.makeClient("thread-1");
    const cloud = makeCloud();
    const cloudRef = { current: cloud };
    const { result, rerender } = renderHook(() =>
      useAssistantCloudThreadHistoryAdapter(cloudRef),
    );

    await result.current.load();
    expect(cloud.threads.messages.list).toHaveBeenCalledWith("thread-1", {
      format: "aui/v0",
      limit: 200,
    });

    mocks.aui = mocks.makeClient("thread-2");
    rerender();

    await result.current.load();
    expect(cloud.threads.messages.list).toHaveBeenCalledWith("thread-2", {
      format: "aui/v0",
      limit: 200,
    });
  });

  it("submits feedback with the mapped cloud message ID", async () => {
    mocks.aui = mocks.makeClient("thread-1");
    const cloud = makeCloud();
    const cloudRef = { current: cloud };
    const { result } = renderHook(() =>
      useAssistantCloudThreadHistoryAdapter(cloudRef),
    );
    const message = makeAssistantMessage("local-message-1");

    await result.current.append({ parentId: null, message });
    result.current.feedback.submit({ message, type: "positive" });

    await waitFor(() => {
      expect(cloud.threads.messages.feedback).toHaveBeenCalledWith(
        "thread-1",
        "remote-message-1",
        { type: "positive" },
      );
    });
  });

  it("drops feedback resolved after the Cloud scope changes", async () => {
    mocks.aui = mocks.makeClient("thread-1");
    const created = deferred<{ message_id: string }>();
    const firstCloud = makeCloud();
    vi.mocked(firstCloud.threads.messages.create).mockReturnValue(
      created.promise,
    );
    const secondCloud = makeCloud();
    const cloudRef = { current: firstCloud };
    const scopeRef = { current: "workspace-a" };
    const errorSpy = vi.spyOn(console, "error").mockImplementation(() => {});
    const { result } = renderHook(() =>
      useScopedAssistantCloudThreadHistoryAdapter(cloudRef, scopeRef),
    );
    const message = makeAssistantMessage("local-message-1");
    const append = result.current.append({ parentId: null, message });
    await vi.waitFor(() =>
      expect(firstCloud.threads.messages.create).toHaveBeenCalledOnce(),
    );

    result.current.feedback.submit({ message, type: "positive" });
    cloudRef.current = secondCloud;
    scopeRef.current = "workspace-b";
    created.resolve({ message_id: "remote-a" });
    await append;
    await vi.waitFor(() =>
      expect(errorSpy).toHaveBeenCalledWith(
        "[assistant-ui] Cloud feedback submission failed:",
        expect.objectContaining({
          message: "Cloud scope changed during the persistence operation",
        }),
      ),
    );

    expect(firstCloud.threads.messages.feedback).not.toHaveBeenCalled();
    expect(secondCloud.threads.messages.feedback).not.toHaveBeenCalled();
  });

  it("forwards a feedback comment to the cloud", async () => {
    mocks.aui = mocks.makeClient("thread-1");
    const cloud = makeCloud();
    const cloudRef = { current: cloud };
    const { result } = renderHook(() =>
      useAssistantCloudThreadHistoryAdapter(cloudRef),
    );
    const message = makeAssistantMessage("local-message-1");

    await result.current.append({ parentId: null, message });
    result.current.feedback.submit({
      message,
      type: "negative",
      comment: "Quoted the wrong date",
    });

    await waitFor(() => {
      expect(cloud.threads.messages.feedback).toHaveBeenCalledWith(
        "thread-1",
        "remote-message-1",
        { type: "negative", comment: "Quoted the wrong date" },
      );
    });
  });

  it("warns and skips feedback before the thread has a remote ID", async () => {
    mocks.aui = mocks.makeClient(undefined, "local-thread", "thread-1");
    const cloud = makeCloud();
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    const { result } = renderHook(() =>
      useAssistantCloudThreadHistoryAdapter({ current: cloud }),
    );
    const message = makeAssistantMessage("local-message-1");

    result.current.feedback.submit({ message, type: "negative" });

    await waitFor(() => {
      expect(warn).toHaveBeenCalledWith(
        "[assistant-ui] Skipping feedback for message local-message-1: the thread has no remote id.",
      );
    });
    expect(cloud.threads.messages.feedback).not.toHaveBeenCalled();
  });

  it("warns and skips feedback before the message has a cloud ID", async () => {
    mocks.aui = mocks.makeClient("thread-1");
    const cloud = makeCloud();
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    const { result } = renderHook(() =>
      useAssistantCloudThreadHistoryAdapter({ current: cloud }),
    );
    const message = makeAssistantMessage("local-message-1");

    result.current.feedback.submit({ message, type: "negative" });

    await waitFor(() => {
      expect(warn).toHaveBeenCalledWith(
        "[assistant-ui] Skipping feedback for message local-message-1: no cloud message id is mapped.",
      );
    });
    expect(cloud.threads.messages.feedback).not.toHaveBeenCalled();
  });

  it("reports cloud feedback errors without throwing them into the UI", async () => {
    mocks.aui = mocks.makeClient("thread-1");
    const cloud = makeCloud();
    const error = new Error("feedback unavailable");
    vi.mocked(cloud.threads.messages.feedback).mockRejectedValue(error);
    const consoleError = vi
      .spyOn(console, "error")
      .mockImplementation(() => {});
    const { result } = renderHook(() =>
      useAssistantCloudThreadHistoryAdapter({ current: cloud }),
    );
    const message = makeAssistantMessage("local-message-1");

    await result.current.append({ parentId: null, message });
    expect(() =>
      result.current.feedback.submit({ message, type: "positive" }),
    ).not.toThrow();

    await waitFor(() => {
      expect(consoleError).toHaveBeenCalledWith(
        "[assistant-ui] Cloud feedback submission failed:",
        error,
      );
    });
  });

  it("pins formatted writes and telemetry to the keyed thread item", async () => {
    const firstClient = mocks.makeClient("thread-1");
    const secondClient = mocks.makeClient("thread-2");
    const listState = firstClient.threads.getState();
    firstClient.threads.getState = () => ({
      ...listState,
      mainThreadId: mocks.aui.threadListItem.getState().id,
      threadItems: [
        firstClient.threadListItem.getState(),
        secondClient.threadListItem.getState(),
      ],
    });
    vi.mocked(firstClient.threads.item).mockImplementation((selector) =>
      typeof selector === "object" &&
      "id" in selector &&
      selector.id === "thread-1"
        ? firstClient.threadListItem
        : secondClient.threadListItem,
    );
    secondClient.threads = firstClient.threads;
    mocks.aui = firstClient;
    const cloud = makeCloud();
    const cloudRef = { current: cloud };
    const { result, rerender } = renderHook(() =>
      useAssistantCloudThreadHistoryAdapter(cloudRef),
    );
    assertDefined(result.current.withFormat);
    const formatted = result.current.withFormat({
      format: "aui/v0",
      encode: ({ message }) => message,
      decode: ({ parent_id, content }) => ({
        parentId: parent_id,
        message: content as TelemetryMessage,
      }),
      getId: (message: TelemetryMessage) => message.id,
    });
    const item = {
      parentId: null,
      message: {
        id: "message-1",
        role: "assistant",
        content: [{ type: "text", text: "done" }],
        status: { type: "complete", reason: "stop" },
      },
    };

    await formatted.append(item);

    mocks.aui = secondClient;
    rerender();
    assertDefined(formatted.update);
    await formatted.update(item, "message-1");
    assertDefined(formatted.reportTelemetry);
    formatted.reportTelemetry([item]);
    await waitFor(() => expect(cloud.runs.report).toHaveBeenCalled());

    expect(cloud.threads.messages.create).toHaveBeenCalledWith(
      "thread-1",
      expect.anything(),
    );
    expect(cloud.threads.messages.update).toHaveBeenCalledWith(
      "thread-1",
      "remote-message-1",
      expect.anything(),
    );
    expect(cloud.runs.report).toHaveBeenCalledWith(
      expect.objectContaining({ thread_id: "thread-1" }),
    );
  });

  it("reports persisted assistant telemetry dimensions", async () => {
    mocks.aui = mocks.makeClient("thread-1");
    const cloud = makeCloud({
      release: "web-2026.09.08",
      environment: "production",
      tags: ["region:sg", "tier:paid"],
    });
    const { result } = renderHook(() =>
      useAssistantCloudThreadHistoryAdapter({ current: cloud }),
    );
    const message: ThreadAssistantMessage = {
      ...makeAssistantMessage("local-message-1"),
      status: { type: "incomplete", reason: "length" },
      metadata: {
        ...makeAssistantMessage("local-message-1").metadata,
        custom: {
          traceId: "AABBCCDDEEFF00112233445566778899",
          provider: "openai",
        },
        timing: {
          streamStartTime: 100,
          firstTokenTime: 55.6,
          totalChunks: 1,
          toolCallCount: 0,
        },
      },
    };

    await result.current.append({ parentId: null, message });

    expect(cloud.runs.report).toHaveBeenCalledWith(
      expect.objectContaining({
        thread_id: "thread-1",
        status: "incomplete",
        outcome_type: "length",
        message_id: "remote-message-1",
        first_token_ms: 56,
        trace_id: "aabbccddeeff00112233445566778899",
        provider: "openai",
        provider_type: "openai",
        release: "web-2026.09.08",
        environment: "production",
        tags: ["region:sg", "tier:paid"],
      }),
    );
  });

  it("reports a settled message whose write failed as a persistence error once", async () => {
    mocks.aui = mocks.makeClient("thread-1");
    const cloud = makeCloud();
    const failure = new CloudAPIError(
      "Message too large",
      413,
      "payload_too_large",
    );
    vi.mocked(cloud.threads.messages.create).mockRejectedValueOnce(failure);
    const { result } = renderHook(() =>
      useAssistantCloudThreadHistoryAdapter({ current: cloud }),
    );
    const item = {
      parentId: null,
      message: makeAssistantMessage("local-message-1"),
    };

    await expect(result.current.append(item)).rejects.toBe(failure);
    await result.current.append(item);

    expect(cloud.threads.messages.create).toHaveBeenCalledTimes(2);
    expect(cloud.runs.report).toHaveBeenCalledTimes(1);
    expect(cloud.runs.report).toHaveBeenCalledWith(
      expect.objectContaining({
        thread_id: "thread-1",
        status: "error",
        outcome_type: "persistence_error",
        error: "Message too large",
        error_code: "payload_too_large",
      }),
    );
  });

  it("reports the error message and code of a failed run", async () => {
    mocks.aui = mocks.makeClient("thread-1");
    const cloud = makeCloud();
    const { result } = renderHook(() =>
      useAssistantCloudThreadHistoryAdapter({ current: cloud }),
    );
    const message: ThreadAssistantMessage = {
      ...makeAssistantMessage("local-message-1"),
      status: {
        type: "incomplete",
        reason: "error",
        error: { name: "AI_APICallError", message: "Rate limited" },
      },
    };

    await result.current.append({ parentId: null, message });

    expect(cloud.runs.report).toHaveBeenCalledWith(
      expect.objectContaining({
        status: "error",
        error: "Rate limited",
        error_code: "AI_APICallError",
      }),
    );
  });

  it.each([
    ["cancelled", "aborted"],
    ["length", "length"],
    ["content-filter", "content_filter"],
  ] as const)("maps incomplete %s to outcome %s", async (reason, outcome) => {
    mocks.aui = mocks.makeClient("thread-1");
    const cloud = makeCloud();
    const { result } = renderHook(() =>
      useAssistantCloudThreadHistoryAdapter({ current: cloud }),
    );
    const message: ThreadAssistantMessage = {
      ...makeAssistantMessage("local-message-1"),
      status: { type: "incomplete", reason },
    };

    await result.current.append({ parentId: null, message });

    expect(cloud.runs.report).toHaveBeenCalledWith(
      expect.objectContaining({ outcome_type: outcome }),
    );
  });

  it("omits a clean outcome and an unknown cloud message ID", async () => {
    mocks.aui = mocks.makeClient("thread-1");
    const cloud = makeCloud();
    const { result } = renderHook(() =>
      useAssistantCloudThreadHistoryAdapter({ current: cloud }),
    );
    assertDefined(result.current.withFormat);
    const formatted = result.current.withFormat({
      format: "aui/v0",
      encode: ({ message }) => message,
      decode: ({ parent_id, content }) => ({
        parentId: parent_id,
        message: content as TelemetryMessage,
      }),
      getId: (message: TelemetryMessage) => message.id,
    });

    assertDefined(formatted.reportTelemetry);
    formatted.reportTelemetry([
      {
        parentId: null,
        message: {
          id: "local-message-1",
          role: "assistant",
          content: [{ type: "text", text: "done" }],
          status: { type: "complete", reason: "stop" },
        },
      },
    ]);
    await waitFor(() => expect(cloud.runs.report).toHaveBeenCalled());

    const report = vi.mocked(cloud.runs.report).mock.calls[0]![0]!;
    expect(report).not.toHaveProperty("outcome_type");
    expect(report).not.toHaveProperty("message_id");
  });

  it("reports frontend and MCP sources for ai-sdk/v6 tool calls", async () => {
    mocks.aui = mocks.makeClient("thread-1");
    const cloud = makeCloud();
    const cloudRef = { current: cloud };
    const { result } = renderHook(() =>
      useAssistantCloudThreadHistoryAdapter(cloudRef),
    );
    assertDefined(result.current.withFormat);
    const formatted = result.current.withFormat({
      format: "ai-sdk/v6",
      encode: ({ message }) => message,
      decode: ({ parent_id, content }) => ({
        parentId: parent_id,
        message: content as TelemetryMessage,
      }),
      getId: (message: TelemetryMessage) => message.id,
    });

    assertDefined(formatted.reportTelemetry);
    formatted.reportTelemetry([
      {
        parentId: null,
        message: {
          id: "message-1",
          role: "assistant",
          parts: [
            { type: "step-start" },
            {
              type: "tool-search",
              toolCallId: "static-1",
              input: { query: "test" },
              output: { result: "ok" },
            },
            {
              type: "dynamic-tool",
              toolName: "mcp-search",
              toolCallId: "dynamic-1",
              input: { query: "test" },
              output: { result: "ok" },
            },
            { type: "step-start" },
            {
              type: "tool-search",
              toolCallId: "static-2",
              input: { query: "again" },
              output: { result: "ok" },
            },
          ],
          metadata: {
            traceId: "00112233445566778899AABBCCDDEEFF",
            provider: "anthropic",
          },
        },
      },
    ]);
    await waitFor(() => expect(cloud.runs.report).toHaveBeenCalled());

    expect(cloud.runs.report).toHaveBeenCalledWith(
      expect.objectContaining({
        tool_calls: [
          expect.objectContaining({
            tool_call_id: "static-1",
            tool_source: "frontend",
          }),
          expect.objectContaining({
            tool_call_id: "dynamic-1",
            tool_source: "mcp",
          }),
          expect.objectContaining({
            tool_call_id: "static-2",
            tool_source: "frontend",
          }),
        ],
        steps: [
          {
            tool_calls: [
              expect.objectContaining({
                tool_call_id: "static-1",
                tool_source: "frontend",
              }),
              expect.objectContaining({
                tool_call_id: "dynamic-1",
                tool_source: "mcp",
              }),
            ],
            finish_reason: "tool-calls",
          },
          {
            tool_calls: [
              expect.objectContaining({
                tool_call_id: "static-2",
                tool_source: "frontend",
              }),
            ],
            finish_reason: "tool-calls",
          },
        ],
        trace_id: "00112233445566778899aabbccddeeff",
        provider: "anthropic",
        provider_type: "anthropic",
      }),
    );
  });

  it("reports a single ai-sdk/v6 step with its tool calls", async () => {
    mocks.aui = mocks.makeClient("thread-1");
    const cloud = makeCloud();
    const { result } = renderHook(() =>
      useAssistantCloudThreadHistoryAdapter({ current: cloud }),
    );
    assertDefined(result.current.withFormat);
    const formatted = result.current.withFormat({
      format: "ai-sdk/v6",
      encode: ({ message }) => message,
      decode: ({ parent_id, content }) => ({
        parentId: parent_id,
        message: content as TelemetryMessage,
      }),
      getId: (message: TelemetryMessage) => message.id,
    });

    assertDefined(formatted.reportTelemetry);
    formatted.reportTelemetry([
      {
        parentId: null,
        message: {
          id: "message-1",
          role: "assistant",
          parts: [
            { type: "step-start" },
            {
              type: "tool-search",
              toolCallId: "search-1",
              input: { query: "test" },
              output: { result: "ok" },
            },
          ],
        },
      },
    ]);
    await waitFor(() => expect(cloud.runs.report).toHaveBeenCalled());

    expect(cloud.runs.report).toHaveBeenCalledWith(
      expect.objectContaining({
        total_steps: 1,
        steps: [
          {
            tool_calls: [
              expect.objectContaining({
                tool_call_id: "search-1",
                tool_source: "frontend",
              }),
            ],
            finish_reason: "tool-calls",
          },
        ],
      }),
    );
  });

  it("reads the status of an ai-sdk/v6 run from its finish reason", async () => {
    mocks.aui = mocks.makeClient("thread-1");
    const cloud = makeCloud();
    const { result } = renderHook(() =>
      useAssistantCloudThreadHistoryAdapter({ current: cloud }),
    );
    assertDefined(result.current.withFormat);
    const formatted = result.current.withFormat({
      format: "ai-sdk/v6",
      encode: ({ message }) => message,
      decode: ({ parent_id, content }) => ({
        parentId: parent_id,
        message: content as TelemetryMessage,
      }),
      getId: (message: TelemetryMessage) => message.id,
    });

    assertDefined(formatted.reportTelemetry);
    formatted.reportTelemetry([
      {
        parentId: null,
        message: {
          id: "message-1",
          role: "assistant",
          parts: [{ type: "text", text: "cut" }],
          metadata: { finishReason: "length" },
        },
      },
    ]);
    await waitFor(() => expect(cloud.runs.report).toHaveBeenCalled());

    expect(cloud.runs.report).toHaveBeenCalledWith(
      expect.objectContaining({ status: "incomplete", outcome_type: "length" }),
    );
  });

  it("reads the error and timing of an ai-sdk/v6 run from the thread message", async () => {
    mocks.aui = mocks.makeClient("thread-1");
    const cloud = makeCloud();
    const { result } = renderHook(() =>
      useAssistantCloudThreadHistoryAdapter({ current: cloud }),
    );
    assertDefined(result.current.withFormat);
    const formatted = result.current.withFormat({
      format: "ai-sdk/v6",
      encode: ({ message }) => message,
      decode: ({ parent_id, content }) => ({
        parentId: parent_id,
        message: content as TelemetryMessage,
      }),
      getId: (message: TelemetryMessage) => message.id,
    });
    const base = makeAssistantMessage("assistant-1");
    const message: ThreadAssistantMessage = {
      ...base,
      status: {
        type: "incomplete",
        reason: "error",
        error: { message: "model unavailable", code: "model_unavailable" },
      },
      metadata: {
        ...base.metadata,
        timing: {
          streamStartTime: 100,
          firstTokenTime: 240,
          totalChunks: 3,
          toolCallCount: 0,
        },
      },
    };

    assertDefined(formatted.reportTelemetry);
    formatted.reportTelemetry(
      [
        {
          parentId: null,
          message: {
            id: "message-1",
            role: "assistant",
            parts: [{ type: "text", text: "partial" }],
          },
        },
      ],
      { message },
    );
    await waitFor(() => expect(cloud.runs.report).toHaveBeenCalled());

    expect(cloud.runs.report).toHaveBeenCalledWith(
      expect.objectContaining({
        status: "error",
        error: "model unavailable",
        error_code: "model_unavailable",
        first_token_ms: 240,
      }),
    );
  });

  it("reports a run that failed before any assistant message was stored", async () => {
    mocks.aui = mocks.makeClient("thread-1");
    const cloud = makeCloud();
    const { result } = renderHook(() =>
      useAssistantCloudThreadHistoryAdapter({ current: cloud }),
    );
    assertDefined(result.current.withFormat);
    const formatted = result.current.withFormat({
      format: "ai-sdk/v6",
      encode: ({ message }) => message,
      decode: ({ parent_id, content }) => ({
        parentId: parent_id,
        message: content as TelemetryMessage,
      }),
      getId: (message: TelemetryMessage) => message.id,
    });
    const message: ThreadAssistantMessage = {
      ...makeAssistantMessage("assistant-1"),
      content: [],
      status: {
        type: "incomplete",
        reason: "error",
        error: { code: "AI_APICallError", message: "upstream failed" },
      },
    };

    assertDefined(formatted.reportTelemetry);
    formatted.reportTelemetry([], { message, durationMs: 120 });
    await waitFor(() => expect(cloud.runs.report).toHaveBeenCalled());

    expect(cloud.runs.report).toHaveBeenCalledWith(
      expect.objectContaining({
        status: "error",
        error: "upstream failed",
        error_code: "AI_APICallError",
        duration_ms: 120,
      }),
    );
  });

  it.each([
    [
      "a rate-limited run",
      {
        type: "incomplete",
        reason: "error",
        error: {
          code: "AI_APICallError",
          message: "Too many requests",
          statusCode: 429,
        },
      },
      {
        status: "error",
        outcome_type: "rate_limited",
        error_code: "429",
        error: "Too many requests",
      },
    ],
    [
      "a run stopped before any assistant message was stored",
      { type: "incomplete", reason: "cancelled" },
      { status: "incomplete", outcome_type: "aborted" },
    ],
    [
      "a run that settled without output",
      { type: "incomplete", reason: "other" },
      { status: "incomplete" },
    ],
  ] as const)("reports %s", async (_, status, expected) => {
    mocks.aui = mocks.makeClient("thread-1");
    const cloud = makeCloud();
    const { result } = renderHook(() =>
      useAssistantCloudThreadHistoryAdapter({ current: cloud }),
    );
    assertDefined(result.current.withFormat);
    const formatted = result.current.withFormat({
      format: "ai-sdk/v6",
      encode: ({ message }) => message,
      decode: ({ parent_id, content }) => ({
        parentId: parent_id,
        message: content as TelemetryMessage,
      }),
      getId: (message: TelemetryMessage) => message.id,
    });

    assertDefined(formatted.reportTelemetry);
    formatted.reportTelemetry([], {
      message: { ...makeAssistantMessage("assistant-1"), content: [], status },
    });
    await waitFor(() => expect(cloud.runs.report).toHaveBeenCalled());

    const report = vi.mocked(cloud.runs.report).mock.calls[0]![0]!;
    expect(report).toEqual(
      expect.objectContaining({ thread_id: "thread-1", ...expected }),
    );
    expect(report.outcome_type).toBe(
      "outcome_type" in expected ? expected.outcome_type : undefined,
    );
  });

  const tooLarge = new CloudAPIError(
    "Message too large",
    413,
    "payload_too_large",
  );
  it.each([
    [
      "a completed run whose history failed to store",
      { type: "complete", reason: "stop" },
      tooLarge,
      {
        status: "error",
        outcome_type: "persistence_error",
        error: "Message too large",
        error_code: "payload_too_large",
      },
    ],
    [
      "a stopped run whose history failed to store",
      { type: "incomplete", reason: "cancelled" },
      tooLarge,
      { status: "incomplete", outcome_type: "aborted" },
    ],
    [
      "a completed run whose history write rejected without a reason",
      { type: "complete", reason: "stop" },
      undefined,
      { status: "error", outcome_type: "persistence_error" },
    ],
  ] as const)("reports %s", async (_, status, persistenceError, expected) => {
    mocks.aui = mocks.makeClient("thread-1");
    const cloud = makeCloud();
    const { result } = renderHook(() =>
      useAssistantCloudThreadHistoryAdapter({ current: cloud }),
    );
    assertDefined(result.current.withFormat);
    const formatted = result.current.withFormat({
      format: "aui/v0",
      encode: ({ message }) => message,
      decode: ({ parent_id, content }) => ({
        parentId: parent_id,
        message: content as TelemetryMessage,
      }),
      getId: (message: TelemetryMessage) => message.id,
    });
    const message = {
      id: "message-1",
      role: "assistant",
      content: [{ type: "text", text: "done" }],
      status,
    };

    assertDefined(formatted.reportTelemetry);
    formatted.reportTelemetry([{ parentId: null, message }], {
      persistenceError,
    });
    await waitFor(() => expect(cloud.runs.report).toHaveBeenCalled());

    const report = vi.mocked(cloud.runs.report).mock.calls[0]![0]!;
    expect(report).toEqual(expect.objectContaining(expected));
    expect(report.error).toBe("error" in expected ? expected.error : undefined);
  });

  it("reports the model ID carried by aui/v0 step metadata", async () => {
    mocks.aui = mocks.makeClient("thread-1");
    const cloud = makeCloud();
    const cloudRef = { current: cloud };
    const { result } = renderHook(() =>
      useAssistantCloudThreadHistoryAdapter(cloudRef),
    );
    assertDefined(result.current.withFormat);
    const formatted = result.current.withFormat({
      format: "aui/v0",
      encode: ({ message }) => message,
      decode: ({ parent_id, content }) => ({
        parentId: parent_id,
        message: content as TelemetryMessage,
      }),
      getId: (message: TelemetryMessage) => message.id,
    });

    assertDefined(formatted.reportTelemetry);
    formatted.reportTelemetry([
      {
        parentId: null,
        message: {
          id: "message-1",
          role: "assistant",
          content: [{ type: "text", text: "done" }],
          status: { type: "complete", reason: "stop" },
          metadata: {
            steps: [{ response: { modelId: "provider/model-1" } }],
          },
        },
      },
    ]);
    await waitFor(() => expect(cloud.runs.report).toHaveBeenCalled());

    expect(cloud.runs.report).toHaveBeenCalledWith(
      expect.objectContaining({ model_id: "provider/model-1" }),
    );
  });

  it("reports the model ID carried by ai-sdk/v6 step metadata", async () => {
    mocks.aui = mocks.makeClient("thread-1");
    const cloud = makeCloud();
    const cloudRef = { current: cloud };
    const { result } = renderHook(() =>
      useAssistantCloudThreadHistoryAdapter(cloudRef),
    );
    assertDefined(result.current.withFormat);
    const formatted = result.current.withFormat({
      format: "ai-sdk/v6",
      encode: ({ message }) => message,
      decode: ({ parent_id, content }) => ({
        parentId: parent_id,
        message: content as TelemetryMessage,
      }),
      getId: (message: TelemetryMessage) => message.id,
    });

    assertDefined(formatted.reportTelemetry);
    formatted.reportTelemetry([
      {
        parentId: null,
        message: {
          id: "message-1",
          role: "assistant",
          parts: [{ type: "text", text: "done" }],
          metadata: {
            steps: [{ response: { modelId: "provider/model-1" } }],
          },
        },
      },
    ]);
    await waitFor(() => expect(cloud.runs.report).toHaveBeenCalled());

    expect(cloud.runs.report).toHaveBeenCalledWith(
      expect.objectContaining({ model_id: "provider/model-1" }),
    );
  });

  it("initializes the pinned item instead of the new main thread", async () => {
    mocks.aui = mocks.makeClient(undefined, "new-thread", "thread-1");
    const cloud = makeCloud();
    const cloudRef = { current: cloud };
    const { result, rerender } = renderHook(() =>
      useAssistantCloudThreadHistoryAdapter(cloudRef),
    );
    assertDefined(result.current.withFormat);
    const formatted = result.current.withFormat({
      format: "test",
      encode: ({ message }) => message,
      decode: ({ parent_id, content }) => ({
        parentId: parent_id,
        message: content as TelemetryMessage,
      }),
      getId: (message: TelemetryMessage) => message.id,
    });

    assertDefined(formatted.pin);
    formatted.pin();
    await formatted.append({ parentId: null, message: { id: "message-1" } });
    mocks.aui = mocks.makeClient("thread-2");
    rerender();
    await formatted.append({ parentId: null, message: { id: "message-2" } });

    expect(cloud.threads.messages.create).toHaveBeenCalledWith(
      "thread-1",
      expect.anything(),
    );
  });

  it("updates a history-loaded message when the list item identity differs from the live item", async () => {
    mocks.aui = mocks.makeSplitClient("thread-split");
    const cloud = makeCloud();
    (cloud.threads.messages.list as ReturnType<typeof vi.fn>).mockResolvedValue(
      {
        messages: [
          {
            id: "m1",
            parent_id: null,
            format: "test",
            content: { id: "m1" },
          },
        ],
      },
    );
    const cloudRef = { current: cloud };
    const { result } = renderHook(() =>
      useAssistantCloudThreadHistoryAdapter(cloudRef),
    );
    assertDefined(result.current.withFormat);
    const formatted = result.current.withFormat<
      { id: string },
      Record<string, unknown>
    >({
      format: "test",
      encode: ({ message }) => message,
      decode: ({ parent_id, content }) => ({
        parentId: parent_id,
        message: content as { id: string },
      }),
      getId: (message) => message.id,
    });

    formatted.pin!();
    await formatted.load();
    assertDefined(formatted.update);
    await formatted.update({ parentId: null, message: { id: "m1" } }, "m1");

    expect(cloud.threads.messages.update).toHaveBeenCalledWith(
      "thread-split",
      "m1",
      expect.anything(),
    );
  });

  it("keeps history-loaded message IDs mapped when the thread list arrives later", async () => {
    const client = mocks.makeSplitClient("thread-delayed");
    const listedState = client.threads.getState();
    let listed = false;
    client.threads.getState = () => ({
      ...listedState,
      threadItems: listed ? listedState.threadItems : [],
    });
    mocks.aui = client;
    const cloud = makeCloud();
    vi.mocked(cloud.threads.messages.list).mockResolvedValue({
      messages: [
        {
          id: "history-message",
          parent_id: null,
          height: 0,
          created_at: new Date(0),
          updated_at: new Date(0),
          format: "test",
          content: { id: "history-message" },
        },
      ],
    });
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    const { result } = renderHook(() =>
      useAssistantCloudThreadHistoryAdapter({ current: cloud }),
    );
    const formatted = result.current.withFormat!({
      format: "test",
      encode: ({ message }: { message: { id: string } }) => message,
      decode: ({ parent_id, content }) => ({
        parentId: parent_id,
        message: content as { id: string },
      }),
      getId: (message: { id: string }) => message.id,
    });

    const history = await formatted.load();
    expect(history.messages.map((entry) => entry.message.id)).toEqual([
      "history-message",
    ]);
    expect(client.threads.item).not.toHaveBeenCalled();
    listed = true;
    assertDefined(formatted.pin);
    formatted.pin();
    expect(client.threads.item).toHaveBeenCalledWith({ id: "thread-delayed" });
    assertDefined(formatted.update);
    await formatted.update(
      { parentId: null, message: { id: "history-message" } },
      "history-message",
    );

    expect(warn).not.toHaveBeenCalled();
    expect(cloud.threads.messages.update).toHaveBeenCalledWith(
      "thread-delayed",
      "history-message",
      expect.anything(),
    );
  });

  it("keeps different threads in one list from sharing message mappings", async () => {
    const client = mocks.makeClient("thread-a");
    const threadA = client.threadListItem.getState();
    const threadB = { ...threadA, id: "thread-b", remoteId: "thread-b" };
    const getState = vi.spyOn(client.threadListItem, "getState");
    const initialize = vi.spyOn(client.threadListItem, "initialize");
    const listState = client.threads.getState();
    client.threads.getState = () => ({
      ...listState,
      threadItems: [threadA, threadB],
    });
    mocks.aui = client;
    const cloud = makeCloud();
    vi.mocked(cloud.threads.messages.create)
      .mockResolvedValueOnce({ message_id: "remote-message-a" })
      .mockResolvedValueOnce({ message_id: "remote-message-b" });
    const { result } = renderHook(() =>
      useAssistantCloudThreadHistoryAdapter({ current: cloud }),
    );
    const item = { parentId: null, message: makeAssistantMessage("message-1") };

    await result.current.append(item);
    getState.mockReturnValue(threadB);
    initialize.mockResolvedValue({
      remoteId: "thread-b",
      externalId: undefined,
    });
    await result.current.append(item);
    assertDefined(result.current.update);
    await result.current.update(item);
    getState.mockReturnValue(threadA);
    initialize.mockResolvedValue({
      remoteId: "thread-a",
      externalId: undefined,
    });
    await result.current.update(item);

    expect(cloud.threads.messages.create).toHaveBeenCalledTimes(2);
    expect(cloud.threads.messages.create).toHaveBeenNthCalledWith(
      2,
      "thread-b",
      expect.anything(),
    );
    expect(cloud.threads.messages.update).toHaveBeenCalledTimes(2);
    expect(cloud.threads.messages.update).toHaveBeenNthCalledWith(
      1,
      "thread-b",
      "remote-message-b",
      expect.anything(),
    );
    expect(cloud.threads.messages.update).toHaveBeenNthCalledWith(
      2,
      "thread-a",
      "remote-message-a",
      expect.anything(),
    );
  });

  it("starts fresh mappings for the same thread in a different Cloud scope", async () => {
    mocks.aui = mocks.makeSplitClient("thread-scoped");
    const cloud = makeCloud();
    vi.mocked(cloud.threads.messages.create)
      .mockResolvedValueOnce({ message_id: "remote-message-a" })
      .mockResolvedValueOnce({ message_id: "remote-message-b" });
    const scopeRef = { current: { workspace: "workspace-1" } };
    const { result } = renderHook(() =>
      useScopedAssistantCloudThreadHistoryAdapter({ current: cloud }, scopeRef),
    );
    const message = makeAssistantMessage("message-1");

    await result.current.append({ parentId: null, message });
    scopeRef.current = { workspace: "workspace-1" };
    assertDefined(result.current.update);
    await result.current.update({ parentId: null, message });
    result.current.feedback.submit({ message, type: "positive" });

    await waitFor(() =>
      expect(cloud.threads.messages.feedback).toHaveBeenCalledWith(
        "thread-scoped",
        "remote-message-b",
        { type: "positive" },
      ),
    );
    expect(cloud.threads.messages.create).toHaveBeenCalledTimes(2);
    expect(cloud.threads.messages.update).not.toHaveBeenCalled();
  });

  it("maps engagement events for an inactive thread whose history loaded before listing", async () => {
    const client = mocks.makeSplitClient("thread-delayed");
    const listState = client.threads.getState();
    let listed = false;
    client.threads.getState = () => ({
      ...listState,
      threadItems: listed ? listState.threadItems : [],
    });
    const listeners = new Map<string, (payload: any) => void>();
    client.on = vi.fn((selector, callback) => {
      listeners.set(selector.event, callback);
      return () => listeners.delete(selector.event);
    });
    mocks.aui = client;
    const cloud = makeCloud();
    vi.mocked(cloud.threads.messages.list).mockResolvedValue({
      messages: [
        {
          id: "history-message",
          parent_id: null,
          height: 0,
          created_at: new Date(0),
          updated_at: new Date(0),
          format: "aui/v0",
          content: auiV0Encode(makeAssistantMessage("history-message")),
        },
      ],
    });
    const { result } = renderHook(() =>
      useAssistantCloudThreadHistoryAdapter({ current: cloud }),
    );

    const history = await result.current.load();
    expect(history.messages.map((entry) => entry.message.id)).toEqual([
      "history-message",
    ]);
    expect(client.threads.item).not.toHaveBeenCalled();
    listed = true;
    const inactiveState = client.threadListItem.getState();
    client.threadListItem.getState = () => ({
      ...inactiveState,
      id: "thread-other",
      remoteId: "thread-other",
    });
    await waitFor(() => expect(listeners.has("message.copied")).toBe(true));
    listeners.get("message.copied")!({
      threadId: "thread-delayed",
      messageId: "history-message",
    });

    await waitFor(() =>
      expect(tracked(cloud, "message_copied")).toEqual([
        expect.objectContaining({
          thread_id: "thread-delayed",
          message_id: "history-message",
        }),
      ]),
    );
    expect(client.threads.item).toHaveBeenCalledWith({ id: "thread-delayed" });
  });

  it("reports a run once when its settled message is rewritten", async () => {
    mocks.aui = mocks.makeClient("thread-1");
    const cloud = makeCloud();
    const { result } = renderHook(() =>
      useAssistantCloudThreadHistoryAdapter({ current: cloud }),
    );

    await result.current.append({
      parentId: null,
      message: makeToolCallMessage("local-message-1"),
    });
    await result.current.update!({
      parentId: null,
      message: makeToolCallMessage("local-message-1", { temperature: 21 }),
    });

    expect(cloud.threads.messages.update).toHaveBeenCalledOnce();
    expect(cloud.runs.report).toHaveBeenCalledOnce();
  });

  it("reports a paused run from the write that settles it", async () => {
    mocks.aui = mocks.makeClient("thread-1");
    const cloud = makeCloud();
    const { result } = renderHook(() =>
      useAssistantCloudThreadHistoryAdapter({ current: cloud }),
    );
    const settled = makeToolCallMessage("local-message-1", {
      temperature: 21,
    });

    await result.current.update!({
      parentId: null,
      message: {
        ...makeToolCallMessage("local-message-1"),
        status: { type: "requires-action", reason: "tool-calls" },
      },
    });
    expect(cloud.runs.report).not.toHaveBeenCalled();

    await result.current.update!({ parentId: null, message: settled });
    await result.current.update!({ parentId: null, message: settled });

    expect(cloud.runs.report).toHaveBeenCalledOnce();
  });

  it("does not report a loaded settled message again when it is rewritten", async () => {
    mocks.aui = mocks.makeClient("thread-1");
    const cloud = makeCloud();
    const row = (id: string, parentId: string | null, content: unknown) => ({
      id,
      thread_id: "thread-1",
      format: "aui/v0" as const,
      parent_id: parentId,
      created_at: new Date(0),
      content,
    });
    cloud.threads.messages.list = vi.fn().mockResolvedValue({
      messages: [
        row(
          "msg-2",
          "msg-1",
          auiV0Encode({
            ...makeToolCallMessage("msg-2"),
            status: { type: "requires-action", reason: "tool-calls" },
          }),
        ),
        row("msg-1", null, auiV0Encode(makeToolCallMessage("msg-1"))),
      ],
    });
    const { result } = renderHook(() =>
      useAssistantCloudThreadHistoryAdapter({ current: cloud }),
    );
    await result.current.load();

    await result.current.update!({
      parentId: null,
      message: makeToolCallMessage("msg-1", { temperature: 21 }),
    });
    expect(cloud.runs.report).not.toHaveBeenCalled();

    await result.current.update!({
      parentId: "msg-1",
      message: makeToolCallMessage("msg-2", { temperature: 21 }),
    });
    expect(cloud.threads.messages.update).toHaveBeenCalledTimes(2);
    expect(cloud.runs.report).toHaveBeenCalledOnce();
  });

  it("reports a run whose settling write a concurrent load reads back", async () => {
    mocks.aui = mocks.makeClient("thread-1");
    const cloud = makeCloud();
    const paused: ThreadAssistantMessage = {
      ...makeToolCallMessage("msg-1"),
      status: { type: "requires-action", reason: "tool-calls" },
    };
    const settled = makeToolCallMessage("msg-1", { temperature: 21 });
    const row = (message: ThreadAssistantMessage) => ({
      id: "msg-1",
      thread_id: "thread-1",
      format: "aui/v0" as const,
      parent_id: null,
      created_at: new Date(0),
      content: auiV0Encode(message),
    });
    cloud.threads.messages.list = vi
      .fn()
      .mockResolvedValueOnce({ messages: [row(paused)] })
      .mockResolvedValueOnce({ messages: [row(settled)] });
    let commitUpdate!: () => void;
    cloud.threads.messages.update = vi.fn(
      () =>
        new Promise<void>((resolve) => {
          commitUpdate = resolve;
        }),
    );
    const { result } = renderHook(() =>
      useAssistantCloudThreadHistoryAdapter({ current: cloud }),
    );
    await result.current.load();

    const updating = result.current.update!({
      parentId: null,
      message: settled,
    });
    await waitFor(() =>
      expect(cloud.threads.messages.update).toHaveBeenCalled(),
    );
    await result.current.load();
    commitUpdate();
    await updating;

    expect(cloud.runs.report).toHaveBeenCalledOnce();
  });

  it("reports a run once when overlapping writes store one settled message", async () => {
    mocks.aui = mocks.makeClient("thread-1");
    const cloud = makeCloud();
    let commitCreate!: (value: { message_id: string }) => void;
    cloud.threads.messages.create = vi.fn(
      () =>
        new Promise<{ message_id: string }>((resolve) => {
          commitCreate = resolve;
        }),
    );
    const { result } = renderHook(() =>
      useAssistantCloudThreadHistoryAdapter({ current: cloud }),
    );
    const message = makeToolCallMessage("local-message-1");

    const writes = [
      result.current.append({ parentId: null, message }),
      result.current.append({ parentId: null, message }),
    ];
    await waitFor(() =>
      expect(cloud.threads.messages.create).toHaveBeenCalled(),
    );
    commitCreate({ message_id: "remote-message-1" });
    await Promise.all(writes);

    expect(cloud.threads.messages.create).toHaveBeenCalledOnce();
    expect(cloud.runs.report).toHaveBeenCalledOnce();
  });

  it("marks a settled message on the thread its write started on", async () => {
    const threadA = mocks.makeClient("thread-a");
    const threadB = mocks.makeClient("thread-b");
    mocks.aui = threadA;
    const cloud = makeCloud();
    let commitCreate!: (value: { message_id: string }) => void;
    cloud.threads.messages.create = vi.fn(
      () =>
        new Promise<{ message_id: string }>((resolve) => {
          commitCreate = resolve;
        }),
    );
    const { result, rerender } = renderHook(() =>
      useAssistantCloudThreadHistoryAdapter({ current: cloud }),
    );

    const appending = result.current.append({
      parentId: null,
      message: makeToolCallMessage("local-message-1"),
    });
    await waitFor(() =>
      expect(cloud.threads.messages.create).toHaveBeenCalled(),
    );
    mocks.aui = threadB;
    rerender();
    commitCreate({ message_id: "remote-message-1" });
    await appending;

    mocks.aui = threadA;
    rerender();
    await result.current.update!({
      parentId: null,
      message: makeToolCallMessage("local-message-1", { temperature: 21 }),
    });

    expect(cloud.threads.messages.update).toHaveBeenCalledOnce();
    expect(cloud.runs.report).toHaveBeenCalledOnce();
  });

  it("attempts every engagement cleanup when one unsubscribe throws", async () => {
    const aui = mocks.makeClient("thread-1");
    const cleanupError = new Error("cleanup failed");
    const cleanupOrder: number[] = [];
    let subscriptionCount = 0;
    aui.on = vi.fn(() => {
      const index = subscriptionCount++;
      return () => {
        cleanupOrder.push(index);
        if (index === 1) throw cleanupError;
      };
    }) as never;
    mocks.aui = aui;
    const { unmount } = renderHook(() =>
      useAssistantCloudThreadHistoryAdapter({ current: makeCloud() }),
    );
    await waitFor(() => expect(subscriptionCount).toBeGreaterThan(2));

    expect(() => unmount()).toThrow(cleanupError);
    expect(cleanupOrder).toEqual(
      Array.from({ length: subscriptionCount }, (_, index) => index),
    );
  });
});

describe("useAssistantCloudThreadHistoryAdapter load recovery", () => {
  const userRow = (id: string, parentId: string | null, text: string) => ({
    id,
    thread_id: "thread-1",
    format: "aui/v0" as const,
    parent_id: parentId,
    created_at: new Date(0),
    content: {
      role: "user",
      content: [{ type: "text", text }],
      metadata: { custom: {} },
    },
  });

  const loadHistory = async (messages: unknown[]) => {
    mocks.aui = mocks.makeClient("thread-1");
    const cloud = makeCloud();
    cloud.threads.messages.list = vi.fn().mockResolvedValue({ messages });
    const cloudRef = { current: cloud };
    const { result } = renderHook(() =>
      useAssistantCloudThreadHistoryAdapter(cloudRef),
    );
    return (await result.current.load()).messages;
  };

  it("keeps a row whose stored part is malformed, and the thread below it", async () => {
    // The cloud lists rows newest first.
    const messages = await loadHistory([
      userRow("msg-3", "msg-2", "after"),
      {
        ...userRow("msg-2", "msg-1", "ignored"),
        content: { role: "assistant", content: [null] },
      },
      userRow("msg-1", null, "hello"),
    ]);

    expect(messages.map((item) => item.message.id)).toEqual([
      "msg-1",
      "msg-2",
      "msg-3",
    ]);
    expect(messages[1]?.message.content).toEqual([]);
  });

  it("keeps a row whose stored attachment is malformed", async () => {
    const messages = await loadHistory([
      {
        ...userRow("msg-1", null, "look"),
        content: {
          role: "user",
          content: [{ type: "text", text: "look" }],
          attachments: [null],
          metadata: { custom: {} },
        },
      },
    ]);

    expect(messages).toHaveLength(1);
    expect(messages[0]?.message.content).toEqual([
      { type: "text", text: "look" },
    ]);
  });

  it("drops an unreadable row together with the subtree below it", async () => {
    const messages = await loadHistory([
      userRow("msg-3", "msg-2", "orphaned"),
      {
        ...userRow("msg-2", "msg-1", "ignored"),
        content: { role: "assistant", content: null },
      },
      userRow("msg-1", null, "hello"),
    ]);

    expect(messages.map((item) => item.message.id)).toEqual(["msg-1"]);
  });
});
