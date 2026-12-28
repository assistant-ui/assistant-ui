// @vitest-environment jsdom

import { describe, expect, it, vi } from "vitest";
import { resource, useResource, flushTapSync } from "@assistant-ui/tap";
import { useState } from "react";
import type { AssistantRuntime } from "@assistant-ui/core";
import type { ChatTransport, UIMessage } from "ai";
import {
  RuntimeAdapter,
  runtimeAdapterTransformScopes,
} from "@assistant-ui/core/store";
import {
  attachTransformScopes,
  AuiConfig,
  createAssistantClient,
} from "@assistant-ui/store/client";
import {
  createChat,
  useChatThread,
  type ChatThreadEnvironment,
} from "./useChatThread";
import { DynamicChatTransport } from "./DynamicChatTransport";
import { AssistantChatTransport } from "../transport/AssistantChatTransport";
import { AISDKThreads } from "./AISDKThreads";
import {
  createResumableSessionStorage,
  RESUMABLE_STREAM_ID_HEADER,
} from "../transport/resumable";
import type { UIMessageChunk } from "ai";
import {
  createCancellableTransport,
  nextTask,
} from "./__tests__/controlled-transport";

const waitForSignal = async (signal: Promise<void>, failure: () => unknown) => {
  const deadline = Promise.withResolvers<never>();
  const timer = setTimeout(() => deadline.reject(failure()), 1000);
  try {
    await Promise.race([signal, deadline.promise]);
  } finally {
    clearTimeout(timer);
  }
};

const waitForThread = async (
  handle: ReturnType<typeof createAssistantClient>,
  check: () => void,
) => {
  const { promise, resolve } = Promise.withResolvers<void>();
  let lastError: unknown;
  const observe = () => {
    try {
      check();
      resolve();
    } catch (error) {
      lastError = error;
    }
  };
  const unsubscribe = handle.subscribe(observe);
  try {
    observe();
    await waitForSignal(promise, () => lastError);
  } finally {
    unsubscribe();
  }
};

const createHost = (
  env: Pick<ChatThreadEnvironment, "stopOnClientDestroy" | "chat">,
  onRuntime?: (runtime: ReturnType<typeof useChatThread>) => void,
) => {
  const useHost = (options: Parameters<typeof useChatThread>[0]) => {
    const [threadListItem] = useState(() => ({
      initialize: async () => ({ remoteId: "main", externalId: undefined }),
    }));
    const runtime = useChatThread(options, {
      id: "main",
      isMainThread: true,
      getThreadListItem: () => threadListItem,
      ...env,
    });
    onRuntime?.(runtime);
    return useResource(RuntimeAdapter(runtime));
  };
  attachTransformScopes(useHost, runtimeAdapterTransformScopes);
  return resource(useHost);
};

const streamThenDestroy = async (
  env: Pick<ChatThreadEnvironment, "stopOnClientDestroy">,
) => {
  const { transport, getCancelCount, close } = createCancellableTransport();
  const Host = createHost(env);
  const handle = createAssistantClient(
    AuiConfig({ threads: Host({ transport }) }),
  );
  handle.subscribe(() => {});
  const aui = handle.getClient();

  try {
    flushTapSync(() => aui.composer.setText("stop me"));
    flushTapSync(() => aui.composer.send());
    await waitForThread(handle, () => {
      expect(aui.thread.getState().isRunning).toBe(true);
    });
  } finally {
    handle.destroy();
  }
  await nextTask();
  const cancelCount = getCancelCount();
  if (cancelCount === 0) close();
  return cancelCount;
};

describe("useChatThread", () => {
  it.each([
    { adapters: undefined, threadId: "main" },
    {
      adapters: { threadList: { threadId: "caller-id" } },
      threadId: "caller-id",
    },
  ])("uses $threadId as the runtime thread id", ({ adapters, threadId }) => {
    let runtime: ReturnType<typeof useChatThread> | undefined;
    const Host = createHost({}, (value) => {
      runtime = value;
    });
    const handle = createAssistantClient(
      AuiConfig({ threads: Host({ adapters }) }),
    );
    try {
      handle.subscribe(() => {});
      expect(runtime?.thread.getState().threadId).toBe(threadId);
    } finally {
      handle.destroy();
    }
  });

  it.each(["send", "resume"])(
    "ignores errors from a subsequent %s when a resume finishes",
    async (nextRequest) => {
      const storage = createResumableSessionStorage({
        key: `resume-${nextRequest}-race`,
      });
      storage.setStreamId("stream-1", "main");
      const error = new Error(`${nextRequest} offline`);
      const onError = vi.fn();
      const onResumeError = vi.fn();
      const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
      const transport = {
        getResumableAdapter: () => ({ storage }),
        reconnectToStream: vi
          .fn<ChatTransport<UIMessage>["reconnectToStream"]>()
          .mockRejectedValue(error)
          .mockImplementationOnce(
            async () =>
              new ReadableStream({
                start(controller) {
                  controller.enqueue({ type: "start", messageId: "resumed" });
                  controller.close();
                },
              }),
          ),
        sendMessages: vi.fn(async () => {
          throw error;
        }),
      } satisfies ChatTransport<UIMessage> & {
        getResumableAdapter: () => { storage: typeof storage };
      };
      let sent = false;
      const failed = Promise.withResolvers<void>();
      onError.mockImplementation(() => failed.resolve());
      const callbacks = {
        onError,
        onFinish: () => {
          if (!sent) {
            sent = true;
            if (nextRequest === "resume") {
              void chat.resumeStream();
            } else {
              void chat.sendMessage({
                role: "user",
                parts: [{ type: "text", text: "next" }],
              });
            }
          }
        },
      };
      const chat = createChat(
        {
          id: "main",
          transport,
        },
        { current: callbacks },
      );
      const Host = createHost({ chat });
      const handle = createAssistantClient(
        AuiConfig({ threads: Host({ transport, onResumeError }) }),
      );
      handle.subscribe(() => {});
      try {
        await waitForSignal(
          failed.promise,
          () => new Error("Missing follow-up failure"),
        );
        expect(onError).toHaveBeenCalledWith(error);
        await nextTask();
        expect(onResumeError).not.toHaveBeenCalled();
        expect(storage.getStreamId("main")).toBe("stream-1");
      } finally {
        handle.destroy();
        storage.clear();
        warn.mockRestore();
      }
    },
  );

  it.each([false, true])(
    "reports SDK reconnect failures and preserves replacement checkpoints: %s",
    async (replaceCheckpoint) => {
      const storage = createResumableSessionStorage({
        key: `automatic-resume-error-${replaceCheckpoint}`,
      });
      storage.setStreamId("failed-stream", "main");
      const error = new Error("resume offline");
      const onError = vi.fn();
      const resumeFailed = Promise.withResolvers<void>();
      const onResumeError = vi.fn(() => {
        if (replaceCheckpoint) storage.setStreamId("replacement", "main");
      });
      const warn = vi
        .spyOn(console, "warn")
        .mockImplementation((message, cause) => {
          if (
            message === "[assistant-ui] resumable: resume failed" &&
            cause === error
          )
            resumeFailed.resolve();
        });
      let finishReplacement: (() => void) | undefined;
      const fetch = vi
        .fn<typeof globalThis.fetch>()
        .mockRejectedValueOnce(error)
        .mockImplementation(
          () =>
            new Promise<Response>((resolve) => {
              finishReplacement = () =>
                resolve(new Response(null, { status: 204 }));
            }),
        );
      const Host = createHost({});
      const handle = createAssistantClient(
        AuiConfig({
          threads: Host({
            transport: new AssistantChatTransport({
              fetch,
              resumable: { storage, resumeApi: (id) => `/api/resume/${id}` },
            }),
            onError,
            onResumeError,
          }),
        }),
      );
      handle.subscribe(() => {});
      try {
        await waitForSignal(
          resumeFailed.promise,
          () => new Error("Missing resume warning"),
        );
        expect(onError).toHaveBeenCalledWith(error);
        expect(onResumeError).toHaveBeenCalledOnce();
        expect(onResumeError).toHaveBeenCalledWith(error);
        expect(warn).toHaveBeenCalledWith(
          "[assistant-ui] resumable: resume failed",
          error,
        );
        expect(storage.getStreamId("main")).toBe(
          replaceCheckpoint ? "replacement" : null,
        );
      } finally {
        handle.destroy();
        finishReplacement?.();
        storage.clear();
        warn.mockRestore();
      }
    },
  );

  it.each([false, true])(
    "scopes branch checkpoint cleanup to the manual resume opt-in: %s",
    async (canResume) => {
      const storage = createResumableSessionStorage({ key: "resume-branch" });
      storage.clear();
      let stream!: ReadableStreamDefaultController<Uint8Array>;
      const fetch = vi.fn<typeof globalThis.fetch>().mockResolvedValue(
        new Response(
          new ReadableStream({
            start: (controller) => {
              stream = controller;
            },
          }),
          {
            headers: {
              "content-type": "text/event-stream",
              [RESUMABLE_STREAM_ID_HEADER]: "stream-1",
            },
          },
        ),
      );
      const onBranchChange = vi.fn(() =>
        expect(storage.getStreamId("main")).toBe(canResume ? null : "stream-1"),
      );
      const Host = createHost({});
      const handle = createAssistantClient(
        AuiConfig({
          threads: Host({
            canResume,
            transport: new AssistantChatTransport({
              fetch,
              resumable: { storage, resumeApi: (id) => `/api/resume/${id}` },
            }),
            messageRepository: {
              headId: "other",
              messages: [
                {
                  parentId: null,
                  message: {
                    id: "question",
                    role: "user",
                    parts: [{ type: "text", text: "Question" }],
                  },
                },
                {
                  parentId: "question",
                  message: {
                    id: "other",
                    role: "assistant",
                    parts: [{ type: "text", text: "Other branch" }],
                  },
                },
              ],
            },
            unstable_onBranchChange: onBranchChange,
          }),
        }),
      );
      handle.subscribe(() => {});
      const aui = handle.getClient();
      try {
        await waitForThread(handle, () =>
          expect(aui.thread.getState().messages.at(-1)?.id).toBe("other"),
        );
        flushTapSync(() => aui.thread.message({ id: "other" }).reload());
        for (const chunk of [
          { type: "start", messageId: "answer" },
          { type: "text-start", id: "text" },
          { type: "text-delta", id: "text", delta: "Partial" },
        ] satisfies UIMessageChunk[])
          stream.enqueue(
            new TextEncoder().encode(`data: ${JSON.stringify(chunk)}\n\n`),
          );
        await waitForThread(handle, () =>
          expect(aui.thread.getState().messages.at(-1)?.id).toBe("answer"),
        );
        flushTapSync(() => aui.thread.cancelRun());
        await waitForThread(handle, () => {
          expect(aui.thread.getState().isRunning).toBe(false);
          expect(aui.thread.getState().canResume).toBe(canResume);
        });
        flushTapSync(() =>
          aui.thread
            .message({ id: "answer" })
            .switchToBranch({ branchId: "answer" }),
        );
        expect(storage.getStreamId("main")).toBe("stream-1");
        expect(onBranchChange).not.toHaveBeenCalled();
        flushTapSync(() =>
          aui.thread
            .message({ id: "answer" })
            .switchToBranch({ branchId: "other" }),
        );
        await waitForThread(handle, () => {
          expect(aui.thread.getState().canResume).toBe(false);
          expect(aui.thread.getState().messages.at(-1)?.id).toBe("other");
        });
        expect(onBranchChange).toHaveBeenCalledWith({
          headId: "other",
          visibleMessageIds: ["question", "other"],
        });
        if (canResume) {
          await aui.thread.resumeRun({ parentId: "other" });
        } else {
          await expect(
            aui.thread.resumeRun({ parentId: "other" }),
          ).rejects.toThrow("Runtime does not support resuming runs.");
        }
        expect(fetch).toHaveBeenCalledOnce();
        expect(aui.thread.getState().messages.at(-1)?.parts[0]).toMatchObject({
          type: "text",
          text: "Other branch",
        });
      } finally {
        handle.destroy();
        storage.clear();
      }
    },
  );

  it.each(
    ([204, 404, "network", "aborted"] as const).flatMap((result) =>
      (["cancelled", "failed"] as const).map(
        (interruption) => [result, interruption] as const,
      ),
    ),
  )(
    "handles reconnect result %s after a %s stream",
    async (result, interruption) => {
      const storage = createResumableSessionStorage({
        key: `resume-${result}-${interruption}`,
      });
      storage.clear();
      const onResumeError = vi.fn();
      const onError = vi.fn();
      const disconnected = Promise.withResolvers<void>();
      onError.mockImplementation(() => disconnected.resolve());
      const reconnectStarted = Promise.withResolvers<void>();
      const streamError = new Error("initial stream disconnected");
      let initial!: ReadableStreamDefaultController<Uint8Array>;
      const fetch = vi.fn<typeof globalThis.fetch>().mockResolvedValueOnce(
        new Response(
          new ReadableStream({
            start: (controller) => {
              initial = controller;
            },
          }),
          {
            headers: {
              "content-type": "text/event-stream",
              [RESUMABLE_STREAM_ID_HEADER]: "stream-1",
            },
          },
        ),
      );
      if (result === "network")
        fetch.mockRejectedValueOnce(new Error("offline"));
      else if (result === "aborted") {
        fetch.mockImplementationOnce(
          (_input, init) =>
            new Promise<Response>((_resolve, reject) => {
              reconnectStarted.resolve();
              init?.signal?.addEventListener(
                "abort",
                () => reject(new DOMException("Stopped", "AbortError")),
                { once: true },
              );
            }),
        );
      } else
        fetch.mockResolvedValueOnce(new Response(null, { status: result }));
      const Host = createHost({});
      const handle = createAssistantClient(
        AuiConfig({
          threads: Host({
            canResume: true,
            transport: new AssistantChatTransport({
              fetch,
              resumable: { storage, resumeApi: (id) => `/api/resume/${id}` },
            }),
            onResumeError,
            onError,
          }),
        }),
      );
      handle.subscribe(() => {});
      const aui = handle.getClient();
      try {
        flushTapSync(() => aui.composer.setText("continue"));
        flushTapSync(() => aui.composer.send());
        initial.enqueue(
          new TextEncoder().encode(
            'data: {"type":"start","messageId":"answer"}\n\n',
          ),
        );
        await waitForThread(handle, () => {
          expect(aui.thread.getState().isRunning).toBe(true);
          expect(aui.thread.getState().messages.at(-1)?.id).toBe("answer");
        });
        if (interruption === "cancelled") {
          flushTapSync(() => aui.thread.cancelRun());
        } else {
          initial.error(streamError);
          await waitForSignal(
            disconnected.promise,
            () => new Error("Missing initial stream failure"),
          );
          expect(onError).toHaveBeenCalledWith(streamError);
        }
        await waitForThread(handle, () =>
          expect(aui.thread.getState().canResume).toBe(true),
        );
        const pending = Promise.resolve(
          aui.thread.resumeRun({ parentId: "answer" }),
        );
        if (result === "aborted") {
          await waitForSignal(
            reconnectStarted.promise,
            () => new Error("Missing reconnect request"),
          );
          expect(fetch).toHaveBeenCalledTimes(2);
          flushTapSync(() => aui.thread.cancelRun());
        }
        const isResumeError = result === 404 || result === "network";
        if (!isResumeError) {
          await pending;
        } else {
          const resumeError: unknown = await pending.catch(
            (error: unknown) => error,
          );
          expect(resumeError).toBeInstanceOf(Error);
          expect(resumeError).not.toBe(streamError);
          expect(onResumeError).toHaveBeenCalledWith(resumeError);
          expect(onError).toHaveBeenLastCalledWith(resumeError);
        }
        const keepsCheckpoint = result === "aborted" || result === "network";
        await waitForThread(handle, () =>
          expect(aui.thread.getState().canResume).toBe(keepsCheckpoint),
        );
        expect(storage.getStreamId("main")).toBe(
          keepsCheckpoint ? "stream-1" : null,
        );
        expect(fetch).toHaveBeenCalledTimes(2);
        expect(onResumeError).toHaveBeenCalledTimes(isResumeError ? 1 : 0);
        expect(onError).toHaveBeenCalledTimes(
          (interruption === "failed" ? 1 : 0) + (isResumeError ? 1 : 0),
        );
        expect(aui.thread.getState().messages).toHaveLength(2);
        if (result === "network") {
          fetch.mockResolvedValueOnce(new Response(null, { status: 204 }));
          await aui.thread.resumeRun({ parentId: "answer" });
          expect(fetch).toHaveBeenCalledTimes(3);
          expect(storage.getStreamId("main")).toBeNull();
        }
      } finally {
        handle.destroy();
        storage.clear();
      }
    },
  );

  it("does not advertise manual resume with canResume true without a pending stream id", async () => {
    const storage = createResumableSessionStorage({
      key: "resume-without-stream-id",
    });
    storage.clear();
    const fetch = vi.fn<typeof globalThis.fetch>();
    const Host = createHost({});
    const handle = createAssistantClient(
      AuiConfig({
        threads: Host({
          canResume: true,
          transport: new AssistantChatTransport({
            fetch,
            resumable: { storage, resumeApi: (id) => `/api/resume/${id}` },
          }),
        }),
      }),
    );
    handle.subscribe(() => {});

    try {
      expect(storage.getStreamId("main")).toBeNull();
      await waitForThread(handle, () =>
        expect(handle.getClient().thread.getState().canResume).toBe(false),
      );
      expect(fetch).not.toHaveBeenCalled();
    } finally {
      handle.destroy();
      storage.clear();
    }
  });

  it("does not advertise manual resume from a stored stream id alone", async () => {
    const storage = createResumableSessionStorage({
      key: "resume-without-opt-in",
    });
    storage.clear();
    let initial!: ReadableStreamDefaultController<Uint8Array>;
    const fetch = vi.fn<typeof globalThis.fetch>().mockResolvedValue(
      new Response(
        new ReadableStream({ start: (controller) => (initial = controller) }),
        {
          headers: {
            "content-type": "text/event-stream",
            [RESUMABLE_STREAM_ID_HEADER]: "stream-1",
          },
        },
      ),
    );
    const Host = createHost({});
    const handle = createAssistantClient(
      AuiConfig({
        threads: Host({
          transport: new AssistantChatTransport({
            fetch,
            resumable: { storage, resumeApi: (id) => `/api/resume/${id}` },
          }),
        }),
      }),
    );
    handle.subscribe(() => {});
    const aui = handle.getClient();

    try {
      flushTapSync(() => aui.composer.setText("continue this response"));
      flushTapSync(() => aui.composer.send());
      for (const chunk of [
        { type: "start", messageId: "answer" },
        { type: "text-start", id: "text" },
        { type: "text-delta", id: "text", delta: "Partial" },
      ] satisfies UIMessageChunk[]) {
        initial.enqueue(
          new TextEncoder().encode(`data: ${JSON.stringify(chunk)}\n\n`),
        );
      }
      await waitForThread(handle, () =>
        expect(aui.thread.getState().messages.at(-1)?.parts[0]).toMatchObject({
          type: "text",
          text: "Partial",
        }),
      );
      flushTapSync(() => aui.thread.cancelRun());
      await waitForThread(handle, () =>
        expect(aui.thread.getState().isRunning).toBe(false),
      );
      expect(storage.getStreamId("main")).toBe("stream-1");
      expect(aui.thread.getState().canResume).toBe(false);
      await expect(
        aui.thread.resumeRun({ parentId: "answer" }),
      ).rejects.toThrow("Runtime does not support resuming runs.");
      await nextTask();
      expect(fetch).toHaveBeenCalledOnce();
    } finally {
      handle.destroy();
      storage.clear();
    }
  });

  it.each(
    [false, true].flatMap((canResume) =>
      ["owned", "threads"].flatMap((owner) =>
        ["send", "edit", "reload"].map((action) => ({
          canResume,
          owner,
          action,
        })),
      ),
    ),
  )(
    "invalidates the old checkpoint before a failed $action only with canResume=$canResume ($owner)",
    async ({ canResume, owner, action }) => {
      const storage = createResumableSessionStorage({
        key: `failed-${action}-${owner}-${canResume}`,
      });
      storage.clear();
      let initial!: ReadableStreamDefaultController<Uint8Array>;
      const requestStarted = Promise.withResolvers<void>();
      const request = Promise.withResolvers<Response>();
      const error = new Error("offline before response headers");
      const onError = vi.fn();
      const fetch = vi
        .fn<typeof globalThis.fetch>()
        .mockImplementation(() => {
          requestStarted.resolve();
          return request.promise;
        })
        .mockResolvedValueOnce(
          new Response(
            new ReadableStream({
              start: (controller) => (initial = controller),
            }),
            {
              headers: {
                "content-type": "text/event-stream",
                [RESUMABLE_STREAM_ID_HEADER]: "old-stream",
              },
            },
          ),
        );
      const options = {
        canResume,
        onError,
        transport: new AssistantChatTransport({
          fetch,
          resumable: { storage, resumeApi: (id) => `/api/resume/${id}` },
        }),
      };
      const Host = createHost({});
      const handle = createAssistantClient(
        AuiConfig({
          threads: owner === "threads" ? AISDKThreads(options) : Host(options),
        }),
      );
      handle.subscribe(() => {});
      const aui = handle.getClient();
      try {
        flushTapSync(() => aui.composer.setText("first question"));
        flushTapSync(() => aui.composer.send());
        for (const chunk of [
          { type: "start", messageId: "answer" },
          { type: "text-start", id: "text" },
          { type: "text-delta", id: "text", delta: "Partial" },
        ] satisfies UIMessageChunk[])
          initial.enqueue(
            new TextEncoder().encode(`data: ${JSON.stringify(chunk)}\n\n`),
          );
        await waitForThread(handle, () =>
          expect(aui.thread.getState().messages.at(-1)?.id).toBe("answer"),
        );
        flushTapSync(() => aui.thread.cancelRun());
        await waitForThread(handle, () => {
          expect(aui.thread.getState().isRunning).toBe(false);
          expect(aui.thread.getState().canResume).toBe(canResume);
        });
        expect(storage.getStreamId("main")).toBe("old-stream");

        if (action === "send") {
          flushTapSync(() => aui.composer.setText("follow-up"));
          flushTapSync(() => aui.composer.send());
        } else if (action === "edit") {
          const edit = () => aui.thread.message({ index: 0 }).composer();
          flushTapSync(() => edit().beginEdit());
          flushTapSync(() => edit().setText("edited question"));
          flushTapSync(() => edit().send());
        } else {
          flushTapSync(() => aui.thread.message({ id: "answer" }).reload());
        }
        await waitForSignal(
          requestStarted.promise,
          () => new Error("Missing replacement request"),
        );
        expect(fetch).toHaveBeenCalledTimes(2);
        expect(storage.getStreamId("main")).toBe(
          canResume ? null : "old-stream",
        );
        request.reject(error);
        await waitForThread(handle, () => {
          expect(onError).toHaveBeenCalledWith(error);
          expect(aui.thread.getState().isRunning).toBe(false);
          expect(aui.thread.getState().canResume).toBe(false);
        });
        if (canResume) {
          const messages = aui.thread.getState().messages;
          await aui.thread.resumeRun({ parentId: messages.at(-1)?.id ?? null });
          expect(aui.thread.getState().messages).toEqual(messages);
          expect(fetch).toHaveBeenCalledTimes(2);
        }
      } finally {
        if (fetch.mock.calls.length > 1) request.reject(error);
        handle.destroy();
        storage.clear();
      }
    },
  );

  it("allows replacing a resumable transport with one without checkpoint support", async () => {
    const storage = createResumableSessionStorage({ key: "replace-resumable" });
    storage.clear();
    const onError = vi.fn();
    let transport: ChatTransport<UIMessage> = new AssistantChatTransport({
      resumable: { storage, resumeApi: (id) => `/api/resume/${id}` },
    });
    const listeners = new Set<() => void>();
    const Host = createHost({});
    const handle = createAssistantClient({
      getConfig: () =>
        AuiConfig({ threads: Host({ transport, canResume: true, onError }) }),
      subscribe: (listener) => {
        listeners.add(listener);
        return () => listeners.delete(listener);
      },
    });
    handle.subscribe(() => {});
    const sendMessages = vi.fn(
      async () =>
        new ReadableStream<UIMessageChunk>({
          start(controller) {
            controller.enqueue({ type: "start", messageId: "answer" });
            controller.enqueue({ type: "finish" });
            controller.close();
          },
        }),
    );
    try {
      transport = {
        sendMessages,
        reconnectToStream: vi.fn(async () => null),
      };
      flushTapSync(() => listeners.forEach((listener) => listener()));
      await nextTask();
      const aui = handle.getClient();
      flushTapSync(() => aui.composer.setText("new transport"));
      flushTapSync(() => aui.composer.send());
      await waitForThread(handle, () => {
        expect(sendMessages).toHaveBeenCalledOnce();
        expect(aui.thread.getState().isRunning).toBe(false);
      });
      expect(onError).not.toHaveBeenCalled();
      expect(aui.thread.getState().canResume).toBe(false);
    } finally {
      handle.destroy();
      storage.clear();
    }
  });

  it("coalesces resume calls across chat updates and consumes the stopped response checkpoint on finish", async () => {
    const storage = createResumableSessionStorage({ key: "composer-resume" });
    storage.clear();
    let initial!: ReadableStreamDefaultController<Uint8Array>;
    const resumedRequest = Promise.withResolvers<void>();
    let resumed!: ReadableStreamDefaultController<Uint8Array>;
    const headers = {
      "content-type": "text/event-stream",
      [RESUMABLE_STREAM_ID_HEADER]: "stream-1",
    };
    const fetch = vi
      .fn<typeof globalThis.fetch>()
      .mockImplementation(async () => new Response(null, { status: 204 }))
      .mockResolvedValueOnce(
        new Response(
          new ReadableStream({ start: (controller) => (initial = controller) }),
          { headers },
        ),
      )
      .mockImplementationOnce(async () => {
        resumedRequest.resolve();
        return new Response(
          new ReadableStream({ start: (controller) => (resumed = controller) }),
          { headers },
        );
      });
    const transport = new AssistantChatTransport({
      fetch,
      resumable: { storage, resumeApi: (id) => `/api/resume/${id}` },
    });
    const emit = (
      controller: ReadableStreamDefaultController<Uint8Array>,
      ...chunks: UIMessageChunk[]
    ) => {
      for (const chunk of chunks) {
        controller.enqueue(
          new TextEncoder().encode(`data: ${JSON.stringify(chunk)}\n\n`),
        );
      }
    };
    const Host = createHost({});
    const handle = createAssistantClient(
      AuiConfig({ threads: Host({ transport, canResume: true }) }),
    );
    handle.subscribe(() => {});
    const aui = handle.getClient();

    try {
      expect(aui.thread.getState().canResume).toBe(false);
      flushTapSync(() => aui.composer.setText("continue this response"));
      flushTapSync(() => aui.composer.send());
      emit(
        initial,
        { type: "start", messageId: "answer" },
        { type: "text-start", id: "text" },
        { type: "text-delta", id: "text", delta: "Partial" },
      );
      await waitForThread(handle, () => {
        expect(aui.thread.getState().messages.at(-1)?.parts[0]).toMatchObject({
          type: "text",
          text: "Partial",
        });
        expect(aui.thread.getState().isRunning).toBe(true);
        expect(aui.thread.getState().canResume).toBe(false);
      });
      flushTapSync(() => aui.thread.cancelRun());
      await waitForThread(handle, () =>
        expect(aui.thread.getState().canResume).toBe(true),
      );
      expect(storage.getStreamId("main")).toBe("stream-1");
      expect(fetch).toHaveBeenCalledOnce();

      const pending = aui.thread.resumeRun({ parentId: "answer" });
      await waitForSignal(
        resumedRequest.promise,
        () => new Error("Missing resume request"),
      );
      await waitForThread(handle, () => {
        expect(fetch).toHaveBeenCalledTimes(2);
        expect(aui.thread.getState().isRunning).toBe(true);
      });
      await nextTask();
      const duplicate = aui.thread.resumeRun({ parentId: "answer" });
      const settled = Promise.allSettled([pending, duplicate]);
      expect(fetch.mock.calls[1]?.[0]).toBe("/api/resume/stream-1");
      emit(
        resumed,
        { type: "start", messageId: "answer" },
        { type: "text-start", id: "text" },
        { type: "text-delta", id: "text", delta: "Partial complete" },
        { type: "text-end", id: "text" },
        { type: "finish" },
      );
      resumed.close();
      expect(await settled).toEqual([
        { status: "fulfilled", value: undefined },
        { status: "fulfilled", value: undefined },
      ]);
      expect(fetch).toHaveBeenCalledTimes(2);
      await waitForThread(handle, () => {
        const state = aui.thread.getState();
        expect(state.isRunning).toBe(false);
        expect(state.canResume).toBe(false);
        expect(state.messages).toHaveLength(2);
        expect(state.messages.at(-1)?.id).toBe("answer");
        expect(state.messages.at(-1)?.parts).toEqual([
          expect.objectContaining({ type: "text", text: "Partial complete" }),
        ]);
      });
      expect(storage.getStreamId("main")).toBeNull();
    } finally {
      handle.destroy();
      storage.clear();
    }
  });

  it("clears a dropped partial before replaying through the transport wrappers", async () => {
    let dropped!: ReadableStreamDefaultController<UIMessageChunk>;
    const chunks = (...values: UIMessageChunk[]) =>
      new ReadableStream<UIMessageChunk>({
        start(controller) {
          for (const value of values) controller.enqueue(value);
          controller.close();
        },
      });
    const sourceTransport = {
      resumeStreamIsReplay: true,
      sendMessages: vi.fn<ChatTransport<UIMessage>["sendMessages"]>(
        async () =>
          new ReadableStream<UIMessageChunk>({
            start(controller) {
              dropped = controller;
              controller.enqueue({ type: "start", messageId: "answer" });
              controller.enqueue({ type: "text-start", id: "text" });
              controller.enqueue({
                type: "text-delta",
                id: "text",
                delta: "Partial",
              });
            },
          }),
      ),
      reconnectToStream: vi.fn(async () =>
        chunks(
          { type: "start" },
          { type: "text-start", id: "text" },
          { type: "text-delta", id: "text", delta: "Partial complete" },
          { type: "text-end", id: "text" },
          { type: "finish" },
        ),
      ),
    } satisfies ChatTransport<UIMessage>;
    const dynamicTransport = new DynamicChatTransport(sourceTransport);
    const owner = {};
    dynamicTransport.registerThread("main", owner);
    const proxy = dynamicTransport.createThreadProxy(owner, () => ({
      runtime: {} as AssistantRuntime,
      getThreadListItem: () => undefined,
    }));
    const chat = createChat({ id: "main", transport: proxy }, { current: {} });
    const pending = chat.sendMessage({ text: "hello" });

    await vi.waitFor(() => {
      expect(chat.messages.at(-1)?.parts).toEqual([
        expect.objectContaining({ type: "text", text: "Partial" }),
      ]);
    });
    dropped.error(new TypeError("fetch failed"));
    await pending;

    await chat.resumeStream();

    expect(chat.error).toBeUndefined();
    expect(chat.messages).toHaveLength(2);
    expect(chat.messages.at(-1)?.id).toBe("answer");
    expect(chat.messages.at(-1)?.parts).toEqual([
      { type: "text", text: "Partial complete", state: "done" },
    ]);
  });

  it.each([undefined, "different-answer"])(
    "AI SDK replay with messageId=%s appends instead of replacing a partial answer",
    async (messageId) => {
      const transport = {
        sendMessages: vi.fn<ChatTransport<UIMessage>["sendMessages"]>(),
        reconnectToStream: vi.fn(
          async () =>
            new ReadableStream<UIMessageChunk>({
              start(controller) {
                for (const chunk of [
                  {
                    type: "start",
                    ...(messageId !== undefined && { messageId }),
                  },
                  { type: "text-start", id: "text" },
                  { type: "text-delta", id: "text", delta: "Partial complete" },
                  { type: "text-end", id: "text" },
                  { type: "finish" },
                ] satisfies UIMessageChunk[]) {
                  controller.enqueue(chunk);
                }
                controller.close();
              },
            }),
        ),
      } satisfies ChatTransport<UIMessage>;
      const chat = createChat(
        {
          id: "main",
          transport,
          messages: [
            {
              id: "user",
              role: "user",
              parts: [{ type: "text", text: "hello" }],
            },
            {
              id: "answer",
              role: "assistant",
              parts: [{ type: "text", text: "Partial" }],
            },
          ],
        },
        { current: {} },
      );

      await chat.resumeStream();

      expect(chat.error).toBeUndefined();
      expect(transport.sendMessages).not.toHaveBeenCalled();
      expect(chat.messages).toHaveLength(3);
      expect(chat.messages[1]?.parts).toEqual([
        { type: "text", text: "Partial" },
      ]);
      expect(chat.messages.at(-1)?.id).not.toBe("answer");
      expect(chat.messages.at(-1)?.parts).toEqual([
        expect.objectContaining({ type: "text", text: "Partial complete" }),
      ]);
    },
  );

  it("stops an in-flight chat on client destroy when stopOnClientDestroy is omitted", async () => {
    expect(await streamThenDestroy({})).toBe(1);
  });

  it("leaves an in-flight chat running on client destroy when stopOnClientDestroy is false", async () => {
    expect(await streamThenDestroy({ stopOnClientDestroy: false })).toBe(0);
  });
});
