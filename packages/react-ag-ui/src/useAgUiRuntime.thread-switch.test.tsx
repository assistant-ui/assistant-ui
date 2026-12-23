// @vitest-environment jsdom

import { useState } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { act, cleanup, renderHook, waitFor } from "@testing-library/react";
import { HttpAgent } from "@ag-ui/client";
import type {
  ThreadAssistantMessage,
  ThreadHistoryAdapter,
  ThreadMessage,
} from "@assistant-ui/core";
import { AgUiThreadController } from "./runtime/AgUiThreadController";
import type {
  UseAgUiRuntimeOptions,
  UseAgUiThreadListAdapter,
} from "./runtime/types";
import { useAgUiRuntime } from "./useAgUiRuntime";

type ThreadLoad = Awaited<
  ReturnType<NonNullable<UseAgUiThreadListAdapter["onSwitchToThread"]>>
>;

function deferred<T>() {
  let resolve!: (value: T) => void;
  let reject!: (reason?: unknown) => void;
  const promise = new Promise<T>((res, rej) => {
    resolve = res;
    reject = rej;
  });
  return { promise, resolve, reject };
}

type Subscriber = Record<string, ((payload: any) => void) | undefined>;

function message(id: string): ThreadMessage {
  return {
    id,
    role: "user",
    content: [{ type: "text", text: id }],
    attachments: [],
    createdAt: new Date(0),
    metadata: { custom: {} },
  };
}

function runningAssistant(id: string): ThreadAssistantMessage {
  return {
    id,
    role: "assistant",
    content: [],
    createdAt: new Date(0),
    status: { type: "running" },
    metadata: {
      custom: {},
      unstable_state: null,
      unstable_annotations: [],
      unstable_data: [],
      steps: [],
    },
  };
}

function renderRuntime(
  load: (id: string) => Promise<ThreadLoad>,
  create: () => Promise<void> = async () => {},
  agentOverride?: HttpAgent,
  options: Pick<
    UseAgUiRuntimeOptions,
    "onCancel" | "unstable_enableMessageQueue"
  > & { history?: ThreadHistoryAdapter } = {},
) {
  const agent = {
    runAgent: vi.fn(),
    abortRun: vi.fn(),
  } as unknown as HttpAgent;
  const runtimeAgent = agentOverride ?? agent;
  const { history, ...runtimeOptions } = options;
  return renderHook(() => {
    const [threadId, setThreadId] = useState("initial");
    return useAgUiRuntime({
      agent: runtimeAgent,
      ...runtimeOptions,
      adapters: {
        ...(history && { history }),
        threadList: {
          threadId,
          onSwitchToThread: (id) => {
            setThreadId(id);
            return load(id);
          },
          onSwitchToNewThread: () => {
            setThreadId("thread-new");
            return create();
          },
        },
      },
    });
  });
}

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

describe("useAgUiRuntime thread switching", () => {
  it.each([
    { destination: "existing", reconnect: false },
    { destination: "new", reconnect: false },
    { destination: "existing", reconnect: true },
    { destination: "new", reconnect: true },
  ])(
    "releases a drain without a waiter on a $destination thread switch with connect $reconnect",
    async ({ destination, reconnect }) => {
      class ReconnectingAgent extends HttpAgent {
        protected override connect(): never {
          throw new Error("Unexpected reconnect");
        }
      }
      const agent = reconnect
        ? new ReconnectingAgent({ url: "https://agent.test" })
        : new HttpAgent({ url: "https://agent.test" });
      const oldResponse = deferred<void>();
      let oldResponseClosed = false;
      let subscriber!: Subscriber;
      const runAgent = vi
        .spyOn(agent, "runAgent")
        .mockImplementation(async (input, next) => {
          if (runAgent.mock.calls.length === 1) {
            subscriber = next as unknown as Subscriber;
            subscriber.onRunFinishedEvent?.({
              event: { type: "RUN_FINISHED", runId: input?.runId },
            });
            await oldResponse.promise;
            oldResponseClosed = true;
          }
          return { newMessages: [], result: undefined };
        });
      const abortRun = vi.spyOn(agent, "abortRun").mockImplementation(() => {});
      const detach = vi.spyOn(agent, "detachActiveRun").mockResolvedValue();
      const restoredAssistant = runningAssistant("loaded-answer");
      const { result } = renderRuntime(
        async () => ({
          messages: [message("loaded"), restoredAssistant],
          state: { owner: "new" },
        }),
        undefined,
        agent,
      );
      act(() => {
        result.current.thread.append("old prompt");
      });
      await waitFor(() => expect(runAgent).toHaveBeenCalledOnce());
      expect(result.current.thread.getState().isRunning).toBe(false);

      try {
        await act(async () => {
          await (destination === "existing"
            ? result.current.threads.switchToThread("thread-a")
            : result.current.threads.switchToNewThread());
        });
        expect(abortRun).toHaveBeenCalledTimes(reconnect ? 0 : 1);
        expect(detach).toHaveBeenCalledTimes(reconnect ? 1 : 0);
        const switched = result.current.thread.getState();
        if (destination === "existing") {
          expect(switched.messages.at(-1)).toMatchObject({
            id: restoredAssistant.id,
            status: { type: "incomplete", reason: "cancelled" },
          });
        }
        act(() => {
          subscriber.onStateSnapshotEvent?.({
            event: { type: "STATE_SNAPSHOT", snapshot: { owner: "old" } },
          });
          subscriber.onMessagesSnapshotEvent?.({
            event: {
              type: "MESSAGES_SNAPSHOT",
              messages: [
                { id: "late", role: "assistant", content: "old answer" },
              ],
            },
          });
          subscriber.onRunStartedEvent?.({});
        });
        expect(result.current.thread.getState().messages).toEqual(
          switched.messages,
        );
        expect(result.current.thread.getState().state).toEqual(switched.state);
        expect(result.current.thread.getState().isRunning).toBe(false);

        await act(async () => {
          await result.current.thread.append("new prompt");
        });
        expect(runAgent).toHaveBeenCalledTimes(2);
        expect(oldResponseClosed).toBe(false);
      } finally {
        await act(async () => {
          oldResponse.resolve();
          await runAgent.mock.results[0]!.value;
        });
      }
    },
  );

  it.each(["existing", "new"] as const)(
    "persists a cancelled partial reply before switching to the %s thread",
    async (destination) => {
      const signals: AbortSignal[] = [];
      const onAbort = vi.fn();
      const appendHistory = vi.fn<ThreadHistoryAdapter["append"]>(
        async () => {},
      );
      const history: ThreadHistoryAdapter = {
        load: vi.fn(async () => ({ headId: null, messages: [] })),
        append: appendHistory,
      };
      let subscriber!: Subscriber;
      const runAgent = vi.fn(
        async (
          _input: unknown,
          next: Subscriber,
          options: { signal: AbortSignal },
        ) => {
          subscriber = next;
          signals.push(options.signal);
          await new Promise<void>((resolve) =>
            options.signal.addEventListener(
              "abort",
              () => {
                onAbort();
                resolve();
              },
              { once: true },
            ),
          );
        },
      );
      const agent = { runAgent, abortRun: vi.fn() } as unknown as HttpAgent;
      let adapterCalled = false;
      let cancelledAtAdapter = false;
      let partialAtAdapter = false;
      const inspectAtAdapter = () => {
        adapterCalled = true;
        cancelledAtAdapter = signals[0]?.aborted ?? false;
        partialAtAdapter = appendHistory.mock.calls.some(
          ([entry]) =>
            entry.message.role === "assistant" &&
            entry.message.status?.type === "incomplete" &&
            entry.message.content.some(
              (part) => part.type === "text" && part.text === "partial",
            ),
        );
      };
      const { result } = renderRuntime(
        async () => {
          inspectAtAdapter();
          return { messages: [message("loaded")] };
        },
        async () => {
          inspectAtAdapter();
        },
        agent,
        { history },
      );

      await waitFor(() =>
        expect(result.current.thread.getState().isLoading).toBe(false),
      );

      act(() => {
        void result.current.thread.append("old prompt");
      });
      await waitFor(() => expect(runAgent).toHaveBeenCalledOnce());
      act(() => {
        subscriber.onTextMessageStartEvent?.({
          event: { type: "TEXT_MESSAGE_START", messageId: "old-output" },
        });
        subscriber.onTextMessageContentEvent?.({
          event: {
            type: "TEXT_MESSAGE_CONTENT",
            messageId: "old-output",
            delta: "partial",
          },
        });
      });
      expect(result.current.thread.getState().messages.length).toBeGreaterThan(
        0,
      );

      let switching!: Promise<void>;
      act(() => {
        if (destination === "existing") {
          switching = result.current.threads.switchToThread("thread-a");
        } else {
          switching = result.current.threads.switchToNewThread();
        }
        expect(adapterCalled).toBe(true);
        expect(partialAtAdapter).toBe(true);
      });
      await act(async () => {
        await switching;
      });

      expect(cancelledAtAdapter).toBe(true);
      expect(signals[0]?.aborted).toBe(true);
      expect(onAbort).toHaveBeenCalledOnce();
      expect(partialAtAdapter).toBe(true);
      expect(
        result.current.thread.getState().messages.map((m) => m.id),
      ).toEqual(destination === "existing" ? ["loaded"] : []);
      expect(runAgent).toHaveBeenCalledOnce();
    },
  );

  it.each(["existing", "new"] as const)(
    "aborts an HttpAgent's in-flight request when switching to the %s thread",
    async (destination) => {
      const requestSignals: AbortSignal[] = [];
      const fetch = vi.fn((_url: string, init: RequestInit) => {
        const signal = init.signal!;
        requestSignals.push(signal);
        return new Promise<Response>((_resolve, reject) =>
          signal.addEventListener("abort", () => reject(signal.reason), {
            once: true,
          }),
        );
      });
      const agent = new HttpAgent({ url: "https://agent.test/run", fetch });
      const { result } = renderRuntime(
        async () => ({ messages: [message("loaded")] }),
        async () => {},
        agent,
      );

      act(() => {
        void result.current.thread.append("old prompt");
      });
      await waitFor(() => expect(requestSignals).toHaveLength(1));

      await act(async () => {
        await (destination === "existing"
          ? result.current.threads.switchToThread("thread-a")
          : result.current.threads.switchToNewThread());
      });

      expect(requestSignals[0]?.aborted).toBe(true);
      expect(result.current.thread.getState().isRunning).toBe(false);
      expect(fetch).toHaveBeenCalledOnce();
    },
  );

  it("still switches when the agent's abortRun throws", async () => {
    const signals: AbortSignal[] = [];
    const runAgent = vi.fn(
      async (
        _input: unknown,
        _next: Subscriber,
        options: { signal: AbortSignal },
      ) => {
        signals.push(options.signal);
        await new Promise<void>((resolve) =>
          options.signal.addEventListener("abort", () => resolve(), {
            once: true,
          }),
        );
      },
    );
    const agent = {
      runAgent,
      abortRun: vi.fn(() => {
        throw new Error("abort failed");
      }),
    } as unknown as HttpAgent;
    const { result } = renderRuntime(
      async () => ({ messages: [message("loaded")] }),
      async () => {},
      agent,
    );

    act(() => {
      void result.current.thread.append("old prompt");
    });
    await waitFor(() => expect(runAgent).toHaveBeenCalledOnce());

    await act(async () => {
      await result.current.threads.switchToThread("thread-a");
    });

    expect(signals[0]?.aborted).toBe(true);
    expect(result.current.thread.getState().messages.map((m) => m.id)).toEqual([
      "loaded",
    ]);
  });

  it("discards sends queued behind the active run when switching threads", async () => {
    const runAgent = vi.fn(
      async (
        _input: unknown,
        _subscriber: Subscriber,
        options: { signal: AbortSignal },
      ) => {
        await new Promise<void>((resolve) =>
          options.signal.addEventListener("abort", () => resolve(), {
            once: true,
          }),
        );
      },
    );
    const agent = { runAgent, abortRun: vi.fn() } as unknown as HttpAgent;
    const { result } = renderRuntime(
      async () => ({ messages: [message("loaded")] }),
      undefined,
      agent,
      { unstable_enableMessageQueue: true },
    );

    act(() => {
      void result.current.thread.append("active");
    });
    await waitFor(() => expect(runAgent).toHaveBeenCalledOnce());
    await act(async () => {
      await result.current.thread.append({
        role: "user",
        content: [{ type: "text", text: "queued" }],
        parentId: result.current.thread.getState().messages.at(-1)?.id ?? null,
      });
    });
    expect(runAgent).toHaveBeenCalledOnce();

    await act(async () => {
      await result.current.threads.switchToThread("thread-a");
    });

    expect(result.current.thread.getState().messages.map((m) => m.id)).toEqual([
      "loaded",
    ]);
    expect(runAgent).toHaveBeenCalledOnce();
  });

  it("drops sends from onCancel and the caller during the switch", async () => {
    const load = deferred<ThreadLoad>();
    const signals: AbortSignal[] = [];
    const runAgent = vi.fn(
      async (
        _input: unknown,
        _subscriber: Subscriber,
        options: { signal: AbortSignal },
      ) => {
        signals.push(options.signal);
        await new Promise<void>((resolve) =>
          options.signal.addEventListener("abort", () => resolve(), {
            once: true,
          }),
        );
      },
    );
    const agent = { runAgent, abortRun: vi.fn() } as unknown as HttpAgent;
    let result!: ReturnType<typeof renderRuntime>["result"];
    let cancelled = false;
    ({ result } = renderRuntime(() => load.promise, undefined, agent, {
      onCancel: () => {
        if (cancelled) return;
        cancelled = true;
        void result.current.thread.append("started by onCancel");
      },
    }));

    act(() => {
      void result.current.thread.append("old prompt");
    });
    await waitFor(() => expect(runAgent).toHaveBeenCalledOnce());

    let switching!: Promise<void>;
    act(() => {
      switching = result.current.threads.switchToThread("thread-a");
    });
    act(() => {
      void result.current.thread.append("during switch");
    });
    await act(async () => {
      load.resolve({ messages: [message("loaded")] });
      await switching;
    });

    expect(runAgent).toHaveBeenCalledOnce();
    expect(signals.every((signal) => signal.aborted)).toBe(true);
    expect(result.current.thread.getState().isRunning).toBe(false);
    expect(result.current.thread.getState().messages.map((m) => m.id)).toEqual([
      "loaded",
    ]);
  });

  it("drops every send started by onCancel while switching", async () => {
    const runAgent = vi.fn(
      async (
        _input: unknown,
        _subscriber: Subscriber,
        options: { signal: AbortSignal },
      ) => {
        await new Promise<void>((resolve) =>
          options.signal.addEventListener("abort", () => resolve(), {
            once: true,
          }),
        );
      },
    );
    const agent = { runAgent, abortRun: vi.fn() } as unknown as HttpAgent;
    let result!: ReturnType<typeof renderRuntime>["result"];
    const onCancel = vi.fn(() => {
      void result.current.thread.append("from onCancel");
    });
    ({ result } = renderRuntime(
      async () => ({ messages: [message("loaded")] }),
      undefined,
      agent,
      { onCancel },
    ));

    act(() => {
      void result.current.thread.append("old prompt");
    });
    await waitFor(() => expect(runAgent).toHaveBeenCalledOnce());
    await act(async () => {
      await result.current.threads.switchToThread("thread-a");
    });

    expect(onCancel).toHaveBeenCalledOnce();
    expect(runAgent).toHaveBeenCalledOnce();
    expect(result.current.thread.getState().isRunning).toBe(false);
    expect(result.current.thread.getState().messages.map((m) => m.id)).toEqual([
      "loaded",
    ]);
  });

  it("drops a reload started by onCancel during the final reset", async () => {
    const runAgent = vi.fn(
      async (
        _input: unknown,
        _subscriber: Subscriber,
        options: { signal: AbortSignal },
      ) => {
        await new Promise<void>((resolve) =>
          options.signal.addEventListener("abort", () => resolve(), {
            once: true,
          }),
        );
      },
    );
    const agent = { runAgent, abortRun: vi.fn() } as unknown as HttpAgent;
    let result!: ReturnType<typeof renderRuntime>["result"];
    const onCancel = vi.fn(() => {
      void result.current.thread.startRun({ parentId: null });
    });
    ({ result } = renderRuntime(
      async () => ({ messages: [message("loaded")] }),
      undefined,
      agent,
      { onCancel },
    ));

    act(() => {
      void result.current.thread.append("old prompt");
    });
    await waitFor(() => expect(runAgent).toHaveBeenCalledOnce());
    await act(async () => {
      await result.current.threads.switchToThread("thread-a");
    });

    expect(onCancel).toHaveBeenCalledOnce();
    expect(runAgent).toHaveBeenCalledOnce();
    expect(result.current.thread.getState().isRunning).toBe(false);
    expect(result.current.thread.getState().messages.map((m) => m.id)).toEqual([
      "loaded",
    ]);
  });

  it("lets a switch started by onCancel supersede the cancelled switch", async () => {
    const runAgent = vi.fn(
      async (
        _input: unknown,
        _subscriber: Subscriber,
        options: { signal: AbortSignal },
      ) => {
        await new Promise<void>((resolve) =>
          options.signal.addEventListener("abort", () => resolve(), {
            once: true,
          }),
        );
      },
    );
    const agent = { runAgent, abortRun: vi.fn() } as unknown as HttpAgent;
    let result!: ReturnType<typeof renderRuntime>["result"];
    let switchB!: Promise<void>;
    ({ result } = renderRuntime(
      async (id) => ({ messages: [message(id)] }),
      undefined,
      agent,
      {
        onCancel: () => {
          switchB = result.current.threads.switchToThread("thread-b");
        },
      },
    ));

    act(() => {
      void result.current.thread.append("old prompt");
    });
    await waitFor(() => expect(runAgent).toHaveBeenCalledOnce());
    await act(async () => {
      const switchA = result.current.threads.switchToThread("thread-a");
      await Promise.all([switchA, switchB]);
    });

    expect(result.current.threads.getState().mainThreadId).toBe("thread-b");
    expect(result.current.thread.getState().messages.map((m) => m.id)).toEqual([
      "thread-b",
    ]);
  });

  it("does not run a stored tool call without a result when switching to its thread", async () => {
    const execute = vi.fn(async () => "deleted");
    const { result } = renderRuntime(async () => ({
      messages: [
        message("question"),
        {
          id: "answer",
          role: "assistant",
          content: [
            {
              type: "tool-call",
              toolCallId: "call-1",
              toolName: "delete_project",
              args: { name: "payroll" },
              argsText: '{"name":"payroll"}',
            },
          ],
          status: { type: "complete", reason: "stop" },
          createdAt: new Date(0),
          metadata: {
            unstable_state: null,
            unstable_annotations: [],
            unstable_data: [],
            steps: [],
            custom: {},
          },
        },
      ],
    }));
    act(() => {
      result.current.registerModelContextProvider({
        getModelContext: () => ({
          tools: {
            delete_project: {
              parameters: { type: "object", properties: {} },
              execute,
            },
          },
        }),
      });
    });

    await act(async () => {
      await result.current.threads.switchToThread("thread-a");
    });
    await waitFor(() =>
      expect(
        result.current.thread.getState().messages.map((m) => m.id),
      ).toEqual(["question", "answer"]),
    );
    await act(async () => {
      await new Promise((r) => setTimeout(r, 50));
    });

    expect(execute).not.toHaveBeenCalled();
  });

  it("resumes an in-flight run through history after the switch", async () => {
    const resume = vi.fn(async function* () {
      yield { content: [{ type: "text" as const, text: "resumed" }] };
    });
    const history: ThreadHistoryAdapter = {
      load: vi.fn(async () => ({ headId: null, messages: [] })),
      append: vi.fn(async () => {}),
      resume,
    };
    const { result } = renderRuntime(
      async () => ({ messages: [message("loaded")], unstable_resume: true }),
      undefined,
      undefined,
      { history },
    );

    await act(async () => {
      await result.current.threads.switchToThread("thread-a");
    });

    await waitFor(() => expect(resume).toHaveBeenCalledOnce());
  });

  it("settles a running assistant when switching to a thread without resume", async () => {
    const assistant = runningAssistant("answer");
    const { result } = renderRuntime(async () => ({
      messages: [message("question"), assistant],
    }));

    await act(async () => {
      await result.current.threads.switchToThread("thread-a");
    });

    expect(result.current.thread.getState().messages.at(-1)).toMatchObject({
      id: assistant.id,
      status: { type: "incomplete", reason: "cancelled" },
    });
  });

  it("does not dispatch a queued send on the aborted run's idle edge", async () => {
    const runAgent = vi.fn(
      async (
        _input: unknown,
        _subscriber: Subscriber,
        options: { signal: AbortSignal },
      ) => {
        await new Promise<void>((resolve) =>
          options.signal.addEventListener("abort", () => resolve(), {
            once: true,
          }),
        );
      },
    );
    const agent = { runAgent, abortRun: vi.fn() } as unknown as HttpAgent;
    const { result } = renderRuntime(
      async () => ({ messages: [message("loaded")] }),
      undefined,
      agent,
      { unstable_enableMessageQueue: true },
    );

    act(() => {
      void result.current.thread.append("active");
    });
    await waitFor(() => expect(runAgent).toHaveBeenCalledOnce());
    await act(async () => {
      await result.current.thread.append({
        role: "user",
        content: [{ type: "text", text: "queued" }],
        parentId: result.current.thread.getState().messages.at(-1)?.id ?? null,
      });
    });
    expect(runAgent).toHaveBeenCalledOnce();

    let switching!: Promise<void>;
    act(() => {
      switching = result.current.threads.switchToThread("thread-a");
    });
    await act(async () => {
      await switching;
    });

    expect(runAgent).toHaveBeenCalledOnce();
    expect(result.current.thread.getState().messages.map((m) => m.id)).toEqual([
      "loaded",
    ]);
    act(() => {
      void result.current.thread.append("new thread prompt");
    });
    await waitFor(() => expect(runAgent).toHaveBeenCalledTimes(2));
  });

  it("keeps the queue usable after onCancel queues a send mid-switch", async () => {
    const staleLoad = deferred<ThreadLoad>();
    const runAgent = vi.fn(
      async (
        _input: unknown,
        _subscriber: Subscriber,
        options: { signal: AbortSignal },
      ) => {
        await new Promise<void>((resolve) =>
          options.signal.addEventListener("abort", () => resolve(), {
            once: true,
          }),
        );
      },
    );
    const agent = { runAgent, abortRun: vi.fn() } as unknown as HttpAgent;
    let result!: ReturnType<typeof renderRuntime>["result"];
    const onCancel = vi.fn(() => {
      void result.current.thread.append("sent mid-switch");
    });
    ({ result } = renderRuntime(
      (id) =>
        id === "thread-a"
          ? staleLoad.promise
          : Promise.resolve({ messages: [message("thread-b")] }),
      undefined,
      agent,
      { unstable_enableMessageQueue: true, onCancel },
    ));

    act(() => {
      void result.current.thread.append("active");
    });
    await waitFor(() => expect(runAgent).toHaveBeenCalledOnce());
    act(() => {
      void result.current.threads.switchToThread("thread-a");
    });
    await act(async () => {
      await result.current.threads.switchToThread("thread-b");
    });

    expect(onCancel).toHaveBeenCalledOnce();
    expect(runAgent).toHaveBeenCalledOnce();
    expect(result.current.thread.getState().messages.map((m) => m.id)).toEqual([
      "thread-b",
    ]);
    act(() => {
      void result.current.thread.append("after the switch");
    });
    await waitFor(() => expect(runAgent).toHaveBeenCalledTimes(2));
  });

  it.each([false, true])(
    "accepts a send after a newer switch completes with queue %s",
    async (unstable_enableMessageQueue) => {
      const staleLoad = deferred<ThreadLoad>();
      const runAgent = vi.fn(async () => {});
      const agent = { runAgent, abortRun: vi.fn() } as unknown as HttpAgent;
      const { result } = renderRuntime(
        (id) =>
          id === "thread-a"
            ? staleLoad.promise
            : Promise.resolve({ messages: [message("thread-b")] }),
        undefined,
        agent,
        { unstable_enableMessageQueue },
      );

      act(() => {
        void result.current.threads.switchToThread("thread-a");
      });
      await act(async () => {
        await result.current.threads.switchToThread("thread-b");
      });
      expect(result.current.threads.getState().mainThreadId).toBe("thread-b");

      act(() => {
        void result.current.thread.append("send on B");
      });
      await waitFor(() => expect(runAgent).toHaveBeenCalledOnce());
    },
  );

  it.each([undefined, { owner: "thread-a" }])(
    "ignores an older load and its resume request with state %j",
    async (state) => {
      const resume = vi
        .spyOn(AgUiThreadController.prototype, "resumeInFlightRun")
        .mockResolvedValue();
      const first = deferred<ThreadLoad>();
      const second = deferred<ThreadLoad>();
      const { result } = renderRuntime((id) =>
        id === "thread-a" ? first.promise : second.promise,
      );

      let switchA!: Promise<void>;
      let switchB!: Promise<void>;
      act(() => {
        switchA = result.current.threads.switchToThread("thread-a");
        switchB = result.current.threads.switchToThread("thread-b");
      });
      await act(async () => {
        second.resolve({
          messages: [message("thread-b")],
          state: { owner: "thread-b" },
        });
        await switchB;
      });
      await act(async () => {
        first.resolve({
          messages: [message("thread-a")],
          ...(state !== undefined && { state }),
          unstable_resume: true,
        });
        await switchA;
      });

      expect(result.current.threads.getState().mainThreadId).toBe("thread-b");
      expect(
        result.current.thread.getState().messages.map((m) => m.id),
      ).toEqual(["thread-b"]);
      expect(result.current.thread.getState().state).toEqual({
        owner: "thread-b",
      });
      expect(resume).not.toHaveBeenCalled();
    },
  );

  it.each(["resolve", "reject"] as const)(
    "keeps a new thread empty after an active run when creation %s",
    async (outcome) => {
      const load = deferred<ThreadLoad>();
      const create = deferred<void>();
      const run = deferred<void>();
      let subscriber!: Subscriber;
      const runAgent = vi.fn(async (_input: unknown, next: Subscriber) => {
        subscriber = next;
        await run.promise;
      });
      const agent = { runAgent, abortRun: vi.fn() } as unknown as HttpAgent;
      const { result } = renderRuntime(
        () => load.promise,
        () => create.promise,
        agent,
      );

      let switchA!: Promise<void>;
      act(() => {
        switchA = result.current.threads.switchToThread("thread-a");
      });
      await act(async () => {
        load.resolve({ messages: [message("thread-a")] });
        await switchA;
      });
      expect(
        result.current.thread.export().messages.map((m) => m.message.id),
      ).toEqual(["thread-a"]);

      act(() => {
        void result.current.thread.append("still running");
      });
      await waitFor(() => expect(runAgent).toHaveBeenCalledOnce());

      let switchNew!: Promise<void>;
      act(() => {
        switchNew = result.current.threads.switchToNewThread();
      });
      expect(result.current.thread.export().messages).toEqual([]);
      await waitFor(() =>
        expect(result.current.threads.getState().mainThreadId).toBe(
          "thread-new",
        ),
      );

      await act(async () => {
        if (outcome === "resolve") {
          create.resolve();
          await switchNew;
        } else {
          create.reject(new Error("create failed"));
          await expect(switchNew).rejects.toThrow("create failed");
        }
      });

      act(() => {
        subscriber.onMessagesSnapshotEvent?.({
          event: {
            type: "MESSAGES_SNAPSHOT",
            messages: [{ id: "late", role: "assistant", content: "too late" }],
          },
        });
      });
      expect(result.current.thread.export().messages).toEqual([]);

      await act(async () => {
        run.resolve();
        await runAgent.mock.results[0]!.value;
      });
      expect(agent.abortRun).toHaveBeenCalledOnce();
    },
  );

  it("ignores a load superseded by creating a new thread", async () => {
    const resume = vi
      .spyOn(AgUiThreadController.prototype, "resumeInFlightRun")
      .mockResolvedValue();
    const load = deferred<ThreadLoad>();
    const { result } = renderRuntime(() => load.promise);

    let switchA!: Promise<void>;
    act(() => {
      switchA = result.current.threads.switchToThread("thread-a");
    });
    await act(async () => {
      await result.current.threads.switchToNewThread();
    });
    const newThreadState = result.current.thread.getState().state;
    await act(async () => {
      load.resolve({
        messages: [message("thread-a")],
        state: { owner: "thread-a" },
        unstable_resume: true,
      });
      await switchA;
    });

    expect(result.current.threads.getState().mainThreadId).toBe("thread-new");
    expect(result.current.thread.getState().messages).toEqual([]);
    expect(result.current.thread.getState().state).toEqual(newThreadState);
    expect(resume).not.toHaveBeenCalled();
  });

  it("does not clear a newer thread when an older creation finishes", async () => {
    const creation = deferred<void>();
    const { result } = renderRuntime(
      async () => ({
        messages: [message("thread-b")],
        state: { owner: "thread-b" },
      }),
      () => creation.promise,
    );

    let switchNew!: Promise<void>;
    act(() => {
      switchNew = result.current.threads.switchToNewThread();
    });
    await act(async () => {
      await result.current.threads.switchToThread("thread-b");
    });
    await act(async () => {
      creation.resolve();
      await switchNew;
    });

    expect(result.current.threads.getState().mainThreadId).toBe("thread-b");
    expect(result.current.thread.getState().messages.map((m) => m.id)).toEqual([
      "thread-b",
    ]);
    expect(result.current.thread.getState().state).toEqual({
      owner: "thread-b",
    });
  });

  it("applies the current load and resumes it", async () => {
    const resume = vi
      .spyOn(AgUiThreadController.prototype, "resumeInFlightRun")
      .mockResolvedValue();
    const assistant = runningAssistant("answer");
    const messages = [message("thread-a"), assistant];
    const { result } = renderRuntime(async () => ({
      messages,
      state: { owner: "thread-a" },
      unstable_resume: true,
    }));

    await act(async () => {
      await result.current.threads.switchToThread("thread-a");
    });

    expect(result.current.thread.getState().messages.map((m) => m.id)).toEqual([
      "thread-a",
      assistant.id,
    ]);
    expect(result.current.thread.getState().messages.at(-1)?.status).toEqual({
      type: "incomplete",
      reason: "cancelled",
    });
    expect(result.current.thread.getState().state).toEqual({
      owner: "thread-a",
    });
    expect(resume).toHaveBeenCalledExactlyOnceWith(messages);
  });
});
