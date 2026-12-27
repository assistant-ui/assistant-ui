// @vitest-environment jsdom

import { act, renderHook, waitFor } from "@testing-library/react";
import {
  startTransition,
  Suspense,
  useState,
  type PropsWithChildren,
} from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import type {
  ExportedMessageRepository,
  ThreadMessage,
} from "@assistant-ui/core";
import type { A2AClient } from "./A2AClient";
import type { A2AStreamEvent } from "./types";
import { useA2ARuntime } from "./useA2ARuntime";
import { deferred } from "./__tests__/deferred";

const createMockClient = (waitForAbort = false) => {
  let streamSignal: AbortSignal | undefined;
  const getAgentCard = vi.fn().mockResolvedValue(undefined);
  const streamMessage = vi.fn(
    (
      _message: unknown,
      _configuration: unknown,
      _metadata: unknown,
      signal?: AbortSignal,
    ): AsyncIterable<A2AStreamEvent> => {
      streamSignal = signal;
      return {
        async *[Symbol.asyncIterator]() {
          if (!waitForAbort || !signal) {
            yield {
              type: "message",
              message: {
                messageId: "response",
                role: "agent",
                parts: [{ text: "Done" }],
              },
            };
            return;
          }
          await new Promise<void>((resolve) => {
            if (signal.aborted) {
              resolve();
            } else {
              signal.addEventListener("abort", () => resolve(), {
                once: true,
              });
            }
          });
        },
      };
    },
  );

  return {
    client: {
      getAgentCard,
      streamMessage,
    } as unknown as A2AClient,
    getAgentCard,
    streamMessage,
    get streamSignal() {
      return streamSignal;
    },
  };
};

const createFetchMock = () =>
  vi.fn(async (input: string | URL | Request, _init?: RequestInit) => {
    const url =
      typeof input === "string"
        ? input
        : input instanceof URL
          ? input.href
          : input.url;
    if (url.endsWith("/.well-known/agent-card.json")) {
      return new Response(
        JSON.stringify({
          name: "Test Agent",
          version: "1.0",
          supported_interfaces: [
            {
              url: "https://agent.test",
              protocol_binding: "HTTP+JSON",
              protocol_version: "1.0",
            },
          ],
          capabilities: { streaming: true },
          default_input_modes: ["text"],
          default_output_modes: ["text"],
          skills: [],
        }),
        {
          status: 200,
          headers: { "Content-Type": "application/json" },
        },
      );
    }
    return new Response(
      'data: {"message":{"message_id":"response","role":"ROLE_AGENT","parts":[{"text":"Done"}]}}\n\n',
      {
        status: 200,
        headers: { "Content-Type": "text/event-stream" },
      },
    );
  });

const createThreadMessage = (id: string): ThreadMessage => ({
  id,
  role: "user",
  content: [{ type: "text", text: id }],
  attachments: [],
  createdAt: new Date(0),
  metadata: { custom: {} },
});

const expectSelection = (
  runtime: ReturnType<typeof useA2ARuntime>,
  threadId: string,
  ids: string[],
) => {
  expect(runtime.threads.getState().mainThreadId).toBe(threadId);
  expect(runtime.thread.getState().messages.map((m) => m.id)).toEqual(ids);
  expect(runtime.thread.export().messages.map((m) => m.message.id)).toEqual(
    ids,
  );
};

const expectSendAfterSwitch = async (
  runtime: ReturnType<typeof useA2ARuntime>,
  streamMessage: ReturnType<typeof createMockClient>["streamMessage"],
) => {
  act(() => runtime.thread.append("after switch"));
  await waitFor(() => expect(streamMessage).toHaveBeenCalledTimes(2));
  expect(streamMessage.mock.calls[1]![0]).toMatchObject({
    parts: [{ text: "after switch" }],
  });
  const signal = streamMessage.mock.calls[1]![3];
  expect(signal?.aborted).toBe(false);
  await act(async () => runtime.thread.cancelRun());
  expect(signal?.aborted).toBe(true);
};

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("useA2ARuntime", () => {
  const createHistory = () => ({
    load: vi.fn().mockResolvedValue({
      headId: "restored",
      messages: [
        {
          parentId: null,
          message: {
            id: "restored",
            role: "user" as const,
            content: [{ type: "text" as const, text: "hello" }],
            createdAt: new Date(0),
            metadata: { custom: {} },
          },
        },
      ],
    }),
    append: vi.fn().mockResolvedValue(undefined),
  });

  it("re-renders when the core publishes loaded history", async () => {
    const { client, getAgentCard } = createMockClient();
    getAgentCard.mockImplementation(() => new Promise(() => {}));
    const { promise: pendingHistory, resolve: resolveHistory } =
      deferred<ExportedMessageRepository>();
    const history = {
      load: vi.fn(() => pendingHistory),
      append: async () => {},
    };
    const render = vi.fn();
    const { result } = renderHook(() => {
      render();
      return useA2ARuntime({ client, adapters: { history } });
    });

    await waitFor(() => expect(history.load).toHaveBeenCalledOnce());
    const rendersBeforeHistory = render.mock.calls.length;

    await act(async () => {
      resolveHistory({
        headId: "restored",
        messages: [
          { parentId: null, message: createThreadMessage("restored") },
        ],
      });
      await pendingHistory;
    });

    expect(render.mock.calls.length).toBeGreaterThan(rendersBeforeHistory);
    expect(result.current.thread.getState().messages.map((m) => m.id)).toEqual([
      "restored",
    ]);
  });

  it("loads a history adapter that arrives on a later render", async () => {
    const { client } = createMockClient();
    const history = createHistory();
    const { result, rerender } = renderHook(
      ({ history }: { history?: ReturnType<typeof createHistory> }) =>
        useA2ARuntime({ client, adapters: history ? { history } : {} }),
      { initialProps: {} },
    );

    await waitFor(() =>
      expect(result.current.thread.getState().isLoading).toBe(false),
    );
    expect(history.load).not.toHaveBeenCalled();

    rerender({ history });

    await waitFor(() =>
      expect(
        result.current.thread.getState().messages.map((m) => m.id),
      ).toEqual(["restored"]),
    );
    expect(history.load).toHaveBeenCalledOnce();
  });

  it("loads history through a swapped client's core", async () => {
    const first = createMockClient();
    const second = createMockClient();
    const history = createHistory();
    const { result, rerender } = renderHook(
      ({ client }) => useA2ARuntime({ client, adapters: { history } }),
      { initialProps: { client: first.client } },
    );

    await waitFor(() =>
      expect(
        result.current.thread.getState().messages.map((m) => m.id),
      ).toEqual(["restored"]),
    );
    expect(history.load).toHaveBeenCalledOnce();
    history.load.mockResolvedValue({
      headId: "replacement",
      messages: [
        { parentId: null, message: createThreadMessage("replacement") },
      ],
    });

    rerender({ client: second.client });

    await waitFor(() => expect(second.getAgentCard).toHaveBeenCalledOnce());
    await waitFor(() =>
      expect(
        result.current.thread.getState().messages.map((m) => m.id),
      ).toEqual(["replacement"]),
    );
    expect(history.load).toHaveBeenCalledTimes(2);
  });

  it("switches provided clients and aborts the previous client run", async () => {
    const first = createMockClient(true);
    const second = createMockClient();
    const { result, rerender } = renderHook(
      ({ client }) => useA2ARuntime({ client }),
      { initialProps: { client: first.client } },
    );

    await waitFor(() => expect(first.getAgentCard).toHaveBeenCalledOnce());

    act(() => {
      result.current.thread.append({
        role: "user",
        content: [{ type: "text", text: "first" }],
      });
    });
    await waitFor(() => expect(first.streamMessage).toHaveBeenCalledOnce());

    rerender({ client: second.client });

    await waitFor(() => expect(first.streamSignal?.aborted).toBe(true));
    await waitFor(() => expect(second.getAgentCard).toHaveBeenCalledOnce());

    act(() => {
      result.current.thread.append({
        role: "user",
        content: [{ type: "text", text: "second" }],
      });
    });

    await waitFor(() => expect(second.streamMessage).toHaveBeenCalledOnce());
    expect(first.streamMessage).toHaveBeenCalledOnce();
  });

  it("uses current headers without recreating the managed client", async () => {
    const fetchMock = createFetchMock();
    vi.stubGlobal("fetch", fetchMock);

    const { result, rerender } = renderHook(
      ({ token }) =>
        useA2ARuntime({
          baseUrl: "https://agent.test",
          headers: { Authorization: `Bearer ${token}` },
          extensions: ["urn:example"],
          fetchOptions: { credentials: "include" },
        }),
      { initialProps: { token: "first" } },
    );

    await waitFor(() => expect(fetchMock).toHaveBeenCalledOnce());

    rerender({ token: "second" });

    act(() => {
      result.current.thread.append({
        role: "user",
        content: [{ type: "text", text: "hello" }],
      });
    });

    await waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(2));
    const streamRequest = fetchMock.mock.calls[1]!;
    expect(streamRequest[1]?.headers).toMatchObject({
      Authorization: "Bearer second",
    });
  });

  it("keeps managed headers scoped to committed renders", async () => {
    const fetchMock = createFetchMock();
    vi.stubGlobal("fetch", fetchMock);

    const interruptedRender = vi.fn();
    const renderedToken = vi.fn();
    const pending = new Promise<never>(() => {});
    let blocked = false;
    const Blocker = ({ blocked }: { blocked: boolean }) => {
      if (blocked) {
        interruptedRender();
        throw pending;
      }
      return null;
    };
    const Wrapper = ({ children }: PropsWithChildren) => (
      <Suspense fallback={null}>
        {children}
        <Blocker blocked={blocked} />
      </Suspense>
    );

    const { result, rerender } = renderHook(
      ({ token }) => {
        renderedToken(token);
        return useA2ARuntime({
          baseUrl: "https://agent.test",
          headers: { Authorization: `Bearer ${token}` },
        });
      },
      {
        initialProps: { token: "workspace-a" },
        wrapper: Wrapper,
      },
    );
    await waitFor(() => expect(fetchMock).toHaveBeenCalledOnce());

    act(() => {
      blocked = true;
      startTransition(() => {
        rerender({ token: "workspace-b" });
      });
    });
    expect(interruptedRender).toHaveBeenCalled();
    expect(renderedToken).toHaveBeenCalledWith("workspace-b");

    act(() => {
      result.current.thread.append({
        role: "user",
        content: [{ type: "text", text: "hello" }],
      });
    });

    await waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(2));
    expect(fetchMock.mock.calls[1]![1]?.headers).toMatchObject({
      Authorization: "Bearer workspace-a",
    });
  });

  it("ignores an older thread load after a newer selection", async () => {
    const { client } = createMockClient();
    const first = deferred<{ messages: ThreadMessage[] }>();
    const second = deferred<{ messages: ThreadMessage[] }>();
    const { result } = renderHook(() => {
      const [threadId, setThreadId] = useState("initial");
      return useA2ARuntime({
        client,
        adapters: {
          threadList: {
            threadId,
            onSwitchToThread: async (nextThreadId) => {
              setThreadId(nextThreadId);
              return nextThreadId === "thread-a"
                ? first.promise
                : second.promise;
            },
          },
        },
      });
    });

    let switchA!: Promise<void>;
    let switchB!: Promise<void>;
    act(() => {
      switchA = result.current.threads.switchToThread("thread-a");
      switchB = result.current.threads.switchToThread("thread-b");
    });
    expect(result.current.threads.getState().mainThreadId).toBe("thread-b");

    await act(async () => {
      second.resolve({ messages: [createThreadMessage("thread-b")] });
      await switchB;
    });
    expectSelection(result.current, "thread-b", ["thread-b"]);
    await act(async () => {
      first.resolve({ messages: [createThreadMessage("thread-a")] });
      await switchA;
    });

    expectSelection(result.current, "thread-b", ["thread-b"]);
  });

  it("does not keep the previous thread as a sibling branch after a switch", async () => {
    const { client } = createMockClient();
    let pending = deferred<{ messages: ThreadMessage[] }>();
    const { result } = renderHook(() => {
      const [threadId, setThreadId] = useState("initial");
      return useA2ARuntime({
        client,
        adapters: {
          threadList: {
            threadId,
            onSwitchToThread: async (nextThreadId) => {
              setThreadId(nextThreadId);
              return pending.promise;
            },
          },
        },
      });
    });

    await act(async () => {
      const switchA = result.current.threads.switchToThread("thread-a");
      pending.resolve({ messages: [createThreadMessage("thread-a")] });
      await switchA;
    });
    expectSelection(result.current, "thread-a", ["thread-a"]);

    pending = deferred<{ messages: ThreadMessage[] }>();
    let switchB!: Promise<void>;
    act(() => {
      switchB = result.current.threads.switchToThread("thread-b");
    });
    expectSelection(result.current, "thread-b", []);

    await act(async () => {
      pending.resolve({ messages: [createThreadMessage("thread-b")] });
      await switchB;
    });
    expectSelection(result.current, "thread-b", ["thread-b"]);
  });

  it("does not keep the previous thread as a sibling branch after switching to a new thread", async () => {
    const { client, streamMessage } = createMockClient(true);
    const pending = deferred<{ messages: ThreadMessage[] }>();
    const pendingNew = deferred();
    const { result } = renderHook(() => {
      const [threadId, setThreadId] = useState("initial");
      return useA2ARuntime({
        client,
        adapters: {
          threadList: {
            threadId,
            onSwitchToThread: async (nextThreadId) => {
              setThreadId(nextThreadId);
              return pending.promise;
            },
            onSwitchToNewThread: async () => {
              setThreadId("thread-new");
              await pendingNew.promise;
            },
          },
        },
      });
    });

    await act(async () => {
      const switchA = result.current.threads.switchToThread("thread-a");
      pending.resolve({ messages: [createThreadMessage("thread-a")] });
      await switchA;
    });
    expectSelection(result.current, "thread-a", ["thread-a"]);

    act(() => {
      void result.current.thread.append("still running");
    });
    await waitFor(() => expect(streamMessage).toHaveBeenCalledOnce());

    let switchNew!: Promise<void>;
    act(() => {
      switchNew = result.current.threads.switchToNewThread();
    });
    expectSelection(result.current, "thread-new", []);

    await act(async () => {
      pendingNew.resolve();
      await switchNew;
    });
    expectSelection(result.current, "thread-new", []);
  });

  it.each(["existing", "new"] as const)(
    "drops a send started by onCancel while switching to the %s thread",
    async (destination) => {
      const { client, streamMessage } = createMockClient(true);
      const pendingSwitch = deferred();
      let result!: { current: ReturnType<typeof useA2ARuntime> };
      let cancelled = false;
      ({ result } = renderHook(() => {
        const [threadId, setThreadId] = useState("initial");
        return useA2ARuntime({
          client,
          onCancel: () => {
            if (cancelled) return;
            cancelled = true;
            void result.current.thread.append("started by onCancel");
          },
          adapters: {
            threadList: {
              threadId,
              onSwitchToThread: async (id) => {
                setThreadId(id);
                await pendingSwitch.promise;
                return { messages: [createThreadMessage("loaded")] };
              },
              onSwitchToNewThread: async () => {
                setThreadId("thread-new");
                await pendingSwitch.promise;
              },
            },
          },
        });
      }));

      act(() => {
        void result.current.thread.append("old prompt");
      });
      await waitFor(() => expect(streamMessage).toHaveBeenCalledOnce());

      let switching!: Promise<void>;
      act(() => {
        switching =
          destination === "existing"
            ? result.current.threads.switchToThread("thread-a")
            : result.current.threads.switchToNewThread();
      });
      act(() => {
        void result.current.thread.append("during switch");
      });
      await act(async () => {
        await new Promise((resolve) => setTimeout(resolve, 0));
      });
      expect(cancelled).toBe(true);
      expect(streamMessage).toHaveBeenCalledOnce();
      await act(async () => {
        pendingSwitch.resolve();
        await switching;
      });

      expect(streamMessage).toHaveBeenCalledOnce();
      expect(result.current.thread.getState().isRunning).toBe(false);
      expectSelection(
        result.current,
        destination === "existing" ? "thread-a" : "thread-new",
        destination === "existing" ? ["loaded"] : [],
      );
      await expectSendAfterSwitch(result.current, streamMessage);
    },
  );

  it("leaves a new thread empty after an active run and failed creation", async () => {
    const { client, streamMessage } = createMockClient(true);
    const pendingNew = deferred();
    const { result } = renderHook(() => {
      const [threadId, setThreadId] = useState("initial");
      return useA2ARuntime({
        client,
        adapters: {
          threadList: {
            threadId,
            onSwitchToNewThread: async () => {
              setThreadId("thread-new");
              await pendingNew.promise;
            },
          },
        },
      });
    });

    act(() => {
      void result.current.thread.append("still running");
    });
    await waitFor(() => expect(streamMessage).toHaveBeenCalledOnce());

    let switchNew!: Promise<void>;
    act(() => {
      switchNew = result.current.threads.switchToNewThread();
    });
    await waitFor(() =>
      expect(result.current.threads.getState().mainThreadId).toBe("thread-new"),
    );
    pendingNew.reject(new Error("create failed"));
    await expect(switchNew).rejects.toThrow("create failed");

    expect(result.current.thread.export()).toEqual({
      headId: null,
      messages: [],
    });
    await expectSendAfterSwitch(result.current, streamMessage);
  });

  it("does not clear a newer thread when an older creation finishes", async () => {
    const { client } = createMockClient();
    const pendingNew = deferred();
    const { result } = renderHook(() => {
      const [threadId, setThreadId] = useState("initial");
      return useA2ARuntime({
        client,
        adapters: {
          threadList: {
            threadId,
            onSwitchToThread: async (nextThreadId) => {
              setThreadId(nextThreadId);
              return { messages: [createThreadMessage(nextThreadId)] };
            },
            onSwitchToNewThread: async () => {
              setThreadId("thread-new");
              await pendingNew.promise;
            },
          },
        },
      });
    });

    let switchNew!: Promise<void>;
    act(() => {
      switchNew = result.current.threads.switchToNewThread();
    });
    await act(async () => {
      await result.current.threads.switchToThread("thread-b");
    });
    expectSelection(result.current, "thread-b", ["thread-b"]);
    await act(async () => {
      pendingNew.resolve();
      await switchNew;
    });

    expectSelection(result.current, "thread-b", ["thread-b"]);
  });

  it("does not restore initial history next to the switched thread", async () => {
    const { client } = createMockClient();
    const history = deferred<ExportedMessageRepository>();
    const load = vi.fn(() => history.promise);
    const pendingSwitch = deferred<{ messages: ThreadMessage[] }>();
    const { result } = renderHook(() => {
      const [threadId, setThreadId] = useState("initial");
      return useA2ARuntime({
        client,
        adapters: {
          history: { load, append: async () => {} },
          threadList: {
            threadId,
            onSwitchToThread: async (nextThreadId) => {
              setThreadId(nextThreadId);
              return pendingSwitch.promise;
            },
          },
        },
      });
    });

    expect(load).toHaveBeenCalledOnce();
    let switchB!: Promise<void>;
    act(() => {
      switchB = result.current.threads.switchToThread("thread-b");
    });
    await act(async () => {
      history.resolve({
        headId: "history-a",
        messages: [
          { parentId: null, message: createThreadMessage("history-a") },
        ],
      });
      await history.promise;
    });
    expectSelection(result.current, "thread-b", []);
    await act(async () => {
      pendingSwitch.resolve({ messages: [createThreadMessage("thread-b")] });
      await switchB;
    });

    expectSelection(result.current, "thread-b", ["thread-b"]);
  });

  it("keeps pending history when a run is cancelled in the same thread", async () => {
    const { client, streamMessage } = createMockClient(true);
    const { promise: pending, resolve } = deferred<ExportedMessageRepository>();
    const { result } = renderHook(() =>
      useA2ARuntime({
        client,
        adapters: { history: { load: () => pending, append: async () => {} } },
      }),
    );
    act(() => {
      result.current.thread.append("Hello");
    });
    await waitFor(() => expect(streamMessage).toHaveBeenCalledOnce());
    await act(async () => {
      result.current.thread.cancelRun();
      await new Promise((done) => setTimeout(done, 0));
    });
    const wasLoading = result.current.thread.getState().isLoading;
    const restored = createThreadMessage("restored");
    await act(async () => {
      resolve({
        headId: restored.id,
        messages: [{ parentId: null, message: restored }],
      });
      await pending;
    });
    expect(wasLoading).toBe(true);
    expect(result.current.thread.getState().messages).toEqual([restored]);
    expect(result.current.thread.getState().isLoading).toBe(false);
  });

  it.each(["existing", "new"])(
    "keeps the selected %s thread when initial history finishes later",
    async (target) => {
      const { client } = createMockClient();
      const pending = deferred<ExportedMessageRepository>();
      const history = {
        load: vi.fn(() => pending.promise),
        append: async () => {},
      };
      const { result } = renderHook(() => {
        const [threadId, setThreadId] = useState("thread-a");
        return useA2ARuntime({
          client,
          adapters: {
            history,
            threadList: {
              threadId,
              onSwitchToThread: async (id) => {
                setThreadId(id);
                return { messages: [createThreadMessage("message-b")] };
              },
              onSwitchToNewThread: async () => {
                setThreadId("thread-new");
              },
            },
          },
        });
      });

      expect(history.load).toHaveBeenCalledOnce();
      await act(async () => {
        if (target === "existing")
          await result.current.threads.switchToThread("thread-b");
        else await result.current.threads.switchToNewThread();
      });
      const selectedId = target === "existing" ? "thread-b" : "thread-new";
      const ids = target === "existing" ? ["message-b"] : [];
      expectSelection(result.current, selectedId, ids);
      const selectedMessages = result.current.thread.getState().messages;
      await act(async () => {
        pending.resolve({
          headId: "message-a",
          messages: [
            { parentId: null, message: createThreadMessage("message-a") },
          ],
        });
        await pending.promise;
      });
      expectSelection(result.current, selectedId, ids);
      expect(result.current.thread.getState().messages).toEqual(
        selectedMessages,
      );
      expect(result.current.thread.getState().isLoading).toBe(false);
    },
  );

  it("ignores a thread load superseded by a new thread", async () => {
    const { client } = createMockClient();
    const load = deferred<{ messages: ThreadMessage[] }>();
    const { result } = renderHook(() => {
      const [threadId, setThreadId] = useState("initial");
      return useA2ARuntime({
        client,
        adapters: {
          threadList: {
            threadId,
            onSwitchToThread: async (nextThreadId) => {
              setThreadId(nextThreadId);
              return load.promise;
            },
            onSwitchToNewThread: async () => {
              setThreadId("thread-new");
            },
          },
        },
      });
    });

    let staleSwitch!: Promise<void>;
    act(() => {
      staleSwitch = result.current.threads.switchToThread("thread-a");
    });
    await act(async () => {
      await result.current.threads.switchToNewThread();
    });
    expectSelection(result.current, "thread-new", []);
    await act(async () => {
      load.resolve({ messages: [createThreadMessage("thread-a")] });
      await staleSwitch;
    });

    expectSelection(result.current, "thread-new", []);
  });
});
