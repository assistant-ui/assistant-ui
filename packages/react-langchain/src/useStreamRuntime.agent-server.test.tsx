// @vitest-environment jsdom

import { act, cleanup, render, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { AssistantRuntime, ThreadMessage } from "@assistant-ui/core";
import {
  AssistantRuntimeProvider,
  useAssistantTool,
} from "@assistant-ui/core/react";
import { useLangChainSubmit } from "./hooks";
import { useStreamRuntime } from "./useStreamRuntime";

afterEach(() => cleanup());

type StreamPart = { id: string; event: string; data: unknown };

type FakeRun = {
  readonly runId: string;
  readonly input: readonly unknown[];
  send(event: string, data: unknown): void;
  finish(values: Record<string, unknown>): void;
  fail(): void;
  closed(): Promise<void>;
};

const relativeTo = (namespace: string, conversation: string) => {
  if (conversation === "") return namespace;
  if (namespace === conversation) return "";
  return namespace.startsWith(`${conversation}|`)
    ? namespace.slice(conversation.length + 1)
    : undefined;
};

const belowSubagent = (relative: string) =>
  relative.startsWith("tools:") || relative.includes("|tools:");

const matchesStreamNamespaces = (
  streamNamespaces: readonly string[] | undefined,
  { event }: StreamPart,
) => {
  const bar = event.indexOf("|");
  const method = bar === -1 ? event : event.slice(0, bar);
  if (!streamNamespaces?.length || method === "metadata") return true;
  const namespace = bar === -1 ? "" : event.slice(bar + 1);
  return streamNamespaces.some((conversation) => {
    const relative = relativeTo(namespace, conversation);
    if (relative === undefined) return false;
    return method === "lifecycle" ? relative !== "" : !belowSubagent(relative);
  });
};

type ServerFlags = {
  readonly stream_lifecycle?: boolean;
  readonly stream_namespaces?: boolean;
};

const AGENT_SERVER: ServerFlags = {
  stream_lifecycle: true,
  stream_namespaces: true,
};

const fakeAgentServer = (flags: ServerFlags) => {
  const sends = (
    streamNamespaces: readonly string[] | undefined,
    part: StreamPart,
  ) =>
    (flags.stream_lifecycle || !part.event.startsWith("lifecycle")) &&
    (!flags.stream_namespaces ||
      matchesStreamNamespaces(streamNamespaces, part));
  const state = new Map<string, Record<string, unknown>>([["t1", {}]]);
  // Runs before the server accepts a run, and refuses the run by throwing.
  const connection = { accept: async () => {} };
  const runs: (FakeRun & {
    log: StreamPart[];
    done: boolean;
    wake: Set<() => void>;
    following: number;
    whenClosed: Set<() => void>;
  })[] = [];
  const closeIfIdle = (run: (typeof runs)[number]) => {
    if (!run.done || run.following > 0) return;
    for (const resolve of run.whenClosed) resolve();
    run.whenClosed.clear();
  };
  const follow = async function* (
    run: (typeof runs)[number],
    streamNamespaces: readonly string[] | undefined,
    signal: AbortSignal | undefined,
  ) {
    run.following++;
    try {
      let next = 0;
      while (!signal?.aborted) {
        while (next < run.log.length) {
          const part = run.log[next++]!;
          if (sends(streamNamespaces, part)) yield part;
        }
        if (run.done) return;
        await new Promise<void>((resolve) => {
          run.wake.add(resolve);
          signal?.addEventListener("abort", () => resolve(), { once: true });
        });
      }
    } finally {
      run.following--;
      closeIfIdle(run);
    }
  };

  const threadState = (threadId: string) => ({
    values: state.get(threadId),
    next: [],
    tasks: [],
    checkpoint: {
      thread_id: threadId,
      checkpoint_ns: "",
      checkpoint_id: `${threadId}-cp`,
      checkpoint_map: null,
    },
    metadata: {},
    created_at: null,
    parent_checkpoint: null,
  });

  const client = {
    threads: {
      create: async () => ({ thread_id: "t1" }),
      getState: async (threadId: string) => threadState(threadId),
      getHistory: async () => [],
      joinStream: () => ({
        [Symbol.asyncIterator]: () => ({
          next: () =>
            Promise.reject(Object.assign(new Error("404"), { status: 404 })),
        }),
      }),
    },
    runs: {
      stream: (
        threadId: string,
        _assistantId: string,
        payload: Record<string, unknown>,
      ) => {
        const log: StreamPart[] = [];
        const run = {
          runId: `run-${runs.length + 1}`,
          input:
            (payload.input as { messages?: unknown[] } | undefined)?.messages ??
            [],
          log,
          done: false,
          wake: new Set<() => void>(),
          following: 0,
          whenClosed: new Set<() => void>(),
          send(event: string, data: unknown) {
            log.push({ id: String(log.length), event, data });
            for (const wake of run.wake) wake();
            run.wake.clear();
          },
          finish(values: Record<string, unknown>) {
            state.set(threadId, values);
            run.send("values", values);
            run.done = true;
            for (const wake of run.wake) wake();
          },
          fail() {
            run.send("error", { error: "Error", message: "failed" });
            run.done = true;
            for (const wake of run.wake) wake();
          },
          closed() {
            return new Promise<void>((resolve) => {
              run.whenClosed.add(resolve);
              closeIfIdle(run);
            });
          },
        };
        runs.push(run);
        run.send("metadata", { run_id: run.runId });
        const onRunCreated = payload.onRunCreated as
          | ((created: { run_id: string; thread_id: string }) => void)
          | undefined;
        return (async function* () {
          await connection.accept();
          onRunCreated?.({ run_id: run.runId, thread_id: threadId });
          yield* follow(
            run,
            payload.streamNamespaces as string[] | undefined,
            payload.signal as AbortSignal | undefined,
          );
        })();
      },
      joinStream: (
        _threadId: string,
        runId: string,
        options: { signal?: AbortSignal; streamNamespaces?: string[] } = {},
      ) => {
        const run = runs.find((candidate) => candidate.runId === runId);
        return run
          ? follow(run, options.streamNamespaces, options.signal)
          : (async function* () {})();
      },
      list: async () => [],
      get: async () => ({ status: "success" }),
      cancel: async () => {},
    },
    info: async () => ({ flags }),
  };

  const save = (values: Record<string, unknown>) => state.set("t1", values);

  return { client, runs, save, connection };
};

const card = (id: string, messageId: string) => ({
  type: "ui",
  id,
  name: "card",
  props: { title: id },
  metadata: { message_id: messageId },
});

const taskCall = {
  id: "a1",
  type: "ai",
  content: "",
  tool_calls: [
    {
      id: "call-1",
      name: "task",
      args: { subagent_type: "researcher", description: "look" },
    },
  ],
};

const partsOf = (messages: readonly ThreadMessage[]) =>
  messages.flatMap(
    (message): readonly ThreadMessage["content"][number][] => message.content,
  );

const cardsIn = (messages: readonly ThreadMessage[] | undefined) =>
  partsOf(messages ?? []).flatMap((part) =>
    part.type === "data" && part.name === "card"
      ? [(part.data as { title: string }).title]
      : [],
  );

const taskCallOf = (messages: readonly ThreadMessage[]) => {
  for (const part of partsOf(messages)) {
    if (part.type === "tool-call" && part.toolCallId === "call-1") return part;
  }
  return undefined;
};

const transcriptOf = (messages: readonly ThreadMessage[]) =>
  taskCallOf(messages)?.messages;

const textsOf = (messages: readonly ThreadMessage[] | undefined) =>
  messages?.map((message) =>
    message.content
      .flatMap((part) => (part.type === "text" ? [part.text] : []))
      .join(""),
  );

const startRun = async (flags = AGENT_SERVER) => {
  const server = fakeAgentServer(flags);
  let runtime!: AssistantRuntime;
  const App = () => {
    runtime = useStreamRuntime({
      assistantId: "agent",
      client: server.client as never,
      create: async () => ({ externalId: "t1" }),
    });
    return (
      <AssistantRuntimeProvider runtime={runtime}>
        {null}
      </AssistantRuntimeProvider>
    );
  };
  render(<App />);
  await act(async () => {
    await runtime.thread.append({
      role: "user",
      content: [{ type: "text", text: "research tires" }],
    });
  });
  await waitFor(() => expect(server.runs).toHaveLength(1));
  const run = server.runs[0]!;
  run.send("values", { messages: run.input });
  run.send("messages", [taskCall, {}]);
  run.send("updates", { model: { messages: [taskCall] } });
  run.send("values", { messages: [...run.input, taskCall] });
  await waitFor(() =>
    expect(taskCallOf(runtime.thread.getState().messages)).toBeDefined(),
  );
  return { run, runtime };
};

const startSubagent = async (run: FakeRun, runtime: AssistantRuntime) => {
  run.send("lifecycle|tools:t1", {
    event: "started",
    namespace: ["tools:t1"],
    tool_call_id: "call-1",
  });
  run.send("messages|tools:t1", [
    { id: "s1", type: "ai", content: "found it" },
    { lc_subagent_tool_call_id: "call-1" },
  ]);
  await waitFor(() =>
    expect(textsOf(transcriptOf(runtime.thread.getState().messages))).toEqual([
      "found it",
    ]),
  );
};

const startSubgraph = (run: FakeRun, namespace: readonly string[]) => {
  run.send(`lifecycle|${namespace.join("|")}`, { event: "started", namespace });
  return namespace.join("|");
};

it("renders UI the main graph pushes on the custom channel", async () => {
  const { run, runtime } = await startRun();

  run.send("custom", card("root-card", "a1"));

  await waitFor(() =>
    expect(cardsIn(runtime.thread.getState().messages)).toEqual(["root-card"]),
  );
});

it("renders UI a subagent pushes inside its transcript", async () => {
  const { run, runtime } = await startRun();
  await startSubagent(run, runtime);

  run.send("custom|tools:t1", card("subagent-card", "s1"));

  await waitFor(() =>
    expect(cardsIn(transcriptOf(runtime.thread.getState().messages))).toEqual([
      "subagent-card",
    ]),
  );
  expect(cardsIn(runtime.thread.getState().messages)).toEqual([]);
});

it("renders UI a subagent pushes on a main thread message once, on that message", async () => {
  const { run, runtime } = await startRun();
  await startSubagent(run, runtime);

  run.send("custom|tools:t1", card("thread-card", "a1"));
  run.send("custom|tools:t1", card("transcript-card", "s1"));

  await waitFor(() =>
    expect(cardsIn(runtime.thread.getState().messages)).toEqual([
      "thread-card",
    ]),
  );
  await waitFor(() =>
    expect(cardsIn(transcriptOf(runtime.thread.getState().messages))).toEqual([
      "transcript-card",
    ]),
  );
  expect(cardsIn(runtime.thread.getState().messages)).toEqual(["thread-card"]);
});

describe.each<[string, ServerFlags]>([
  ["Agent Server 0.20 or later", AGENT_SERVER],
  ["an Agent Server before 0.20", {}],
])("on %s", (_server, flags) => {
  it("renders UI the subgraphs of the main graph push, nested ones included", async () => {
    const { run, runtime } = await startRun(flags);
    const subgraph = startSubgraph(run, ["research:u2"]);
    const nested = startSubgraph(run, ["research:u2", "search:u3"]);

    run.send(`custom|${subgraph}`, card("subgraph-card", "a1"));
    run.send(`custom|${nested}`, card("nested-card", "a1"));

    await waitFor(() =>
      expect(cardsIn(runtime.thread.getState().messages)).toEqual([
        "subgraph-card",
        "nested-card",
      ]),
    );
  });

  it("renders UI a subagent's subgraphs push from their start inside its transcript", async () => {
    const { run, runtime } = await startRun(flags);
    await startSubagent(run, runtime);
    const subgraph = startSubgraph(run, ["tools:t1", "research:u4"]);
    const nested = startSubgraph(run, ["tools:t1", "research:u4", "search:u5"]);

    run.send(`custom|${subgraph}`, card("subgraph-card", "s1"));
    run.send(`custom|${nested}`, card("nested-card", "s1"));

    await waitFor(() =>
      expect(cardsIn(transcriptOf(runtime.thread.getState().messages))).toEqual(
        ["subgraph-card", "nested-card"],
      ),
    );
    expect(cardsIn(runtime.thread.getState().messages)).toEqual([]);
  });

  it("keeps UI a subagent pushes on a main thread message once a subagent it starts streams", async () => {
    const { run, runtime } = await startRun(flags);
    await startSubagent(run, runtime);
    run.send("custom|tools:t1", card("before-nested", "a1"));
    await waitFor(() =>
      expect(cardsIn(runtime.thread.getState().messages)).toEqual([
        "before-nested",
      ]),
    );

    run.send("updates|tools:t1|tools:t2", { model: { messages: [] } });
    run.send("custom|tools:t1", card("after-nested", "a1"));

    await waitFor(() =>
      expect(cardsIn(runtime.thread.getState().messages)).toEqual([
        "before-nested",
        "after-nested",
      ]),
    );
  });
});

it("keeps a subagent's transcript on screen as the subagent completes and its run ends", async () => {
  const { run, runtime } = await startRun();
  const shown: (string[] | undefined)[] = [];
  const unsubscribe = runtime.thread.subscribe(() => {
    shown.push(textsOf(transcriptOf(runtime.thread.getState().messages)));
  });
  await startSubagent(run, runtime);
  await waitFor(() => expect(shown.at(-1)).toEqual(["found it"]));

  const toolMessage = {
    id: "tm1",
    type: "tool",
    name: "task",
    tool_call_id: "call-1",
    content: "done",
  };
  run.send("messages", [toolMessage, {}]);
  run.send("updates", { tools: { messages: [toolMessage] } });
  await waitFor(() =>
    expect(taskCallOf(runtime.thread.getState().messages)?.result).toBe("done"),
  );
  run.finish({ messages: [...run.input, taskCall, toolMessage] });
  await act(() => run.closed());
  await waitFor(() => expect(runtime.thread.getState().isRunning).toBe(false));
  unsubscribe();

  const firstShown = shown.findIndex((texts) => texts?.length);
  expect(shown.slice(firstShown)).toEqual(
    shown.slice(firstShown).map(() => ["found it"]),
  );
});

describe("parallel frontend tool calls", () => {
  const human = { id: "h1", type: "human", content: "weather and time?" };
  const callsMessage = {
    id: "a1",
    type: "ai",
    content: "",
    tool_calls: [
      { id: "c1", name: "weather", args: {} },
      { id: "c2", name: "time", args: {} },
    ],
  };
  const toolMessage = (id: string, content: unknown, status = "success") =>
    expect.objectContaining({
      type: "tool",
      tool_call_id: id,
      content: JSON.stringify(content),
      status,
    });

  const startCalls = async ({
    execute,
    ...options
  }: {
    autoCancelPendingToolCalls?: boolean;
    optimistic?: boolean;
    /** Runs the `weather` tool in the browser. */
    execute?: () => Promise<unknown>;
  } = {}) => {
    const server = fakeAgentServer(AGENT_SERVER);
    let runtime!: AssistantRuntime;
    const WeatherTool = ({ execute }: { execute: () => Promise<unknown> }) => {
      useAssistantTool({
        toolName: "weather",
        type: "frontend",
        parameters: { type: "object", properties: {} },
        execute,
      });
      return null;
    };
    let submit!: ReturnType<typeof useLangChainSubmit>;
    const Submit = () => {
      submit = useLangChainSubmit();
      return null;
    };
    const App = () => {
      runtime = useStreamRuntime({
        assistantId: "agent",
        client: server.client as never,
        create: async () => ({ externalId: "t1" }),
        ...options,
      });
      return (
        <AssistantRuntimeProvider runtime={runtime}>
          <Submit />
          {execute && <WeatherTool execute={execute} />}
        </AssistantRuntimeProvider>
      );
    };
    render(<App />);
    await act(async () => runtime.thread.append("weather and time?"));
    await waitFor(() => expect(server.runs).toHaveLength(1));
    const part = (id: string) => {
      const messages = runtime.thread.getState().messages;
      const index = messages.findIndex((message) =>
        message.content.some(
          (item) => item.type === "tool-call" && item.toolCallId === id,
        ),
      );
      return runtime.thread
        .getMessageByIndex(index)
        .getMessagePartByToolCallId(id);
    };
    const settle = async () => {
      await waitFor(() =>
        expect(runtime.thread.getState().isRunning).toBe(false),
      );
      await act(async () => {
        await new Promise((resolve) => setTimeout(resolve, 0));
      });
    };
    /** The first run streams the calls, and the server has saved them. */
    const streamCalls = async () => {
      server.save({ messages: [human, callsMessage] });
      act(() =>
        server.runs[0]!.send("values", { messages: [human, callsMessage] }),
      );
      await waitFor(() => expect(part("c1").getState().type).toBe("tool-call"));
    };
    const { runs, connection } = server;
    return { runs, connection, runtime, submit, part, settle, streamCalls };
  };

  it("resumes the graph once, with every result of the turn in call order", async () => {
    const { runs, part, settle } = await startCalls();
    act(() => runs[0]!.finish({ messages: [human, callsMessage] }));
    await settle();

    await act(async () => part("c2").addToolResult("noon"));
    await settle();
    expect(runs).toHaveLength(1);
    expect(part("c2").getState()).toMatchObject({
      responseDeliveryStatus: "queued",
    });

    await act(async () => part("c1").addToolResult("sunny"));
    await waitFor(() => expect(runs).toHaveLength(2));
    expect(runs[1]!.input).toEqual([
      toolMessage("c1", "sunny"),
      toolMessage("c2", "noon"),
    ]);
    const answered = [human, callsMessage, ...runs[1]!.input];
    act(() => runs[1]!.finish({ messages: answered }));
    await settle();
    expect(runs).toHaveLength(2);
    expect(part("c2").getState()).not.toHaveProperty("responseDeliveryStatus");
  });

  it("holds a result while the run can still add calls to the turn", async () => {
    const { runs, part, settle } = await startCalls();
    const [first] = callsMessage.tool_calls;
    act(() =>
      runs[0]!.send("values", {
        messages: [human, { ...callsMessage, tool_calls: [first] }],
      }),
    );
    await waitFor(() => expect(part("c1").getState().type).toBe("tool-call"));
    await act(async () => part("c1").addToolResult("sunny"));
    act(() => runs[0]!.finish({ messages: [human, callsMessage] }));
    await settle();
    expect(runs).toHaveLength(1);

    await act(async () => part("c2").addToolResult("noon"));
    await waitFor(() => expect(runs).toHaveLength(2));
    expect(runs[1]!.input).toEqual([
      toolMessage("c1", "sunny"),
      toolMessage("c2", "noon"),
    ]);
  });

  it("sends a result added before the run ended once it ends", async () => {
    const { runs, part } = await startCalls();
    const [first] = callsMessage.tool_calls;
    const messages = [human, { ...callsMessage, tool_calls: [first] }];
    act(() => runs[0]!.send("values", { messages }));
    await waitFor(() => expect(part("c1").getState().type).toBe("tool-call"));
    await act(async () => part("c1").addToolResult("sunny"));
    expect(runs).toHaveLength(1);

    act(() => runs[0]!.finish({ messages }));
    await waitFor(() => expect(runs).toHaveLength(2));
    expect(runs[1]!.input).toEqual([toolMessage("c1", "sunny")]);
  });

  it.each([true, false])(
    "sends a held result with a new user message (autoCancelPendingToolCalls: %s)",
    async (autoCancelPendingToolCalls) => {
      const { runs, runtime, part, settle } = await startCalls({
        autoCancelPendingToolCalls,
      });
      act(() => runs[0]!.finish({ messages: [human, callsMessage] }));
      await settle();

      await act(async () => part("c1").addToolResult("sunny"));
      await act(async () => runtime.thread.append("never mind"));
      await waitFor(() => expect(runs).toHaveLength(2));
      expect(runs[1]!.input).toEqual([
        toolMessage("c1", "sunny"),
        ...(autoCancelPendingToolCalls
          ? [toolMessage("c2", { cancelled: true }, "error")]
          : []),
        expect.objectContaining({ type: "human", content: "never mind" }),
      ]);
    },
  );

  it("drops a held result once the graph has answered its call", async () => {
    const { runs, part, settle } = await startCalls();
    act(() => runs[0]!.send("values", { messages: [human, callsMessage] }));
    await waitFor(() => expect(part("c1").getState().type).toBe("tool-call"));
    await act(async () => part("c1").addToolResult("sunny"));

    const answer = (id: string) => ({
      id: `result-${id}`,
      type: "tool",
      tool_call_id: id,
      content: "from the graph",
    });
    act(() =>
      runs[0]!.finish({
        messages: [human, callsMessage, answer("c1"), answer("c2")],
      }),
    );
    await settle();
    expect(runs).toHaveLength(1);
    expect(part("c1").getState()).not.toHaveProperty("responseDeliveryStatus");
  });

  it("does not start a run with the results of a stopped run", async () => {
    const { runs, runtime, part, settle, streamCalls } = await startCalls();
    await streamCalls();
    await act(async () => part("c1").addToolResult("sunny"));
    await act(async () => part("c2").addToolResult("noon"));
    await act(async () => runtime.thread.cancelRun());
    await settle();
    expect(runs).toHaveLength(1);

    await act(async () => runtime.thread.append("go on"));
    await waitFor(() => expect(runs).toHaveLength(2));
    expect(runs[1]!.input).toEqual([
      toolMessage("c1", "sunny"),
      toolMessage("c2", "noon"),
      expect.objectContaining({ type: "human", content: "go on" }),
    ]);
  });

  it("does not start a run when Stop cancels a running tool", async () => {
    const execute = vi.fn(() => new Promise(() => {}));
    const { runs, runtime, part, settle } = await startCalls({ execute });
    act(() => runs[0]!.finish({ messages: [human, callsMessage] }));
    await waitFor(() => expect(execute).toHaveBeenCalledOnce());
    await act(async () => part("c2").addToolResult("noon"));
    await act(async () => runtime.thread.cancelRun());
    await settle();
    expect(runs).toHaveLength(1);

    await act(async () => runtime.thread.append("go on"));
    await waitFor(() => expect(runs).toHaveLength(2));
    expect(runs[1]!.input).toEqual([
      expect.objectContaining({ tool_call_id: "c1", status: "error" }),
      toolMessage("c2", "noon"),
      expect.objectContaining({ type: "human", content: "go on" }),
    ]);
  });

  it("starts a run once the user answers a call that Stop left open", async () => {
    const execute = vi.fn(() => new Promise(() => {}));
    const { runs, runtime, part, settle } = await startCalls({ execute });
    act(() => runs[0]!.finish({ messages: [human, callsMessage] }));
    await waitFor(() => expect(execute).toHaveBeenCalledOnce());
    await act(async () => runtime.thread.cancelRun());
    await settle();
    expect(runs).toHaveLength(1);

    await act(async () => part("c2").addToolResult("noon"));
    await waitFor(() => expect(runs).toHaveLength(2));
    expect(runs[1]!.input).toEqual([
      expect.objectContaining({ tool_call_id: "c1", status: "error" }),
      toolMessage("c2", "noon"),
    ]);
  });

  const refuse = async () => {
    throw new Error("503");
  };

  describe.each([true, false])("with optimistic: %s", (optimistic) => {
    it("sends the results of a resume that could not start with the next message", async () => {
      const { runs, connection, runtime, part, settle } = await startCalls({
        optimistic,
      });
      act(() => runs[0]!.finish({ messages: [human, callsMessage] }));
      await settle();
      connection.accept = refuse;
      await act(async () => part("c1").addToolResult("sunny"));
      await act(async () => part("c2").addToolResult("noon"));
      await settle();
      expect(runs).toHaveLength(2);
      for (const id of ["c1", "c2"])
        expect(part(id).getState()).toMatchObject({
          responseDeliveryStatus: "queued",
        });

      connection.accept = async () => {};
      await act(async () => runtime.thread.append("retry"));
      await waitFor(() => expect(runs).toHaveLength(3));
      expect(runs[2]!.input).toEqual([
        toolMessage("c1", "sunny"),
        toolMessage("c2", "noon"),
        expect.objectContaining({ type: "human", content: "retry" }),
      ]);
      expect(runs[2]!.input.slice(0, 2)).toEqual(runs[1]!.input);
    });

    it("sends the results of a message that could not start with the next one", async () => {
      const { runs, connection, runtime, part, settle } = await startCalls({
        optimistic,
      });
      act(() => runs[0]!.finish({ messages: [human, callsMessage] }));
      await settle();
      await act(async () => part("c1").addToolResult("sunny"));
      connection.accept = refuse;
      await act(async () => runtime.thread.append("never mind"));
      await settle();
      expect(runs).toHaveLength(2);

      connection.accept = async () => {};
      await act(async () => runtime.thread.append("retry"));
      await waitFor(() => expect(runs).toHaveLength(3));
      expect(runs[2]!.input).toEqual([
        toolMessage("c1", "sunny"),
        toolMessage("c2", { cancelled: true }, "error"),
        expect.objectContaining({ type: "human", content: "retry" }),
      ]);
      expect(runs[2]!.input.slice(0, 2)).toEqual(runs[1]!.input.slice(0, 2));
    });

    it("sends the results of a resume that could not start after a run of the app", async () => {
      const { runs, connection, submit, part, settle } = await startCalls({
        optimistic,
      });
      act(() => runs[0]!.finish({ messages: [human, callsMessage] }));
      await settle();
      connection.accept = refuse;
      await act(async () => part("c1").addToolResult("sunny"));
      await act(async () => part("c2").addToolResult("noon"));
      await settle();

      connection.accept = async () => {};
      act(() => void submit({ topic: "weather" }));
      await waitFor(() => expect(runs).toHaveLength(3));
      act(() => runs[2]!.finish({ messages: [human, callsMessage] }));
      await waitFor(() => expect(runs).toHaveLength(4));
      expect(runs[3]!.input).toEqual(runs[1]!.input);
    });

    it("keeps the results of a resume that Stop ends before it starts", async () => {
      const { runs, connection, runtime, part, settle } = await startCalls({
        optimistic,
      });
      act(() => runs[0]!.finish({ messages: [human, callsMessage] }));
      await settle();
      connection.accept = () => new Promise(() => {});
      await act(async () => part("c1").addToolResult("sunny"));
      await act(async () => part("c2").addToolResult("noon"));
      await waitFor(() => expect(runs).toHaveLength(2));
      await act(async () => runtime.thread.cancelRun());
      await settle();
      expect(runs).toHaveLength(2);

      connection.accept = async () => {};
      await act(async () => runtime.thread.append("go on"));
      await waitFor(() => expect(runs).toHaveLength(3));
      expect(runs[2]!.input).toEqual([
        toolMessage("c1", "sunny"),
        toolMessage("c2", "noon"),
        expect.objectContaining({ type: "human", content: "go on" }),
      ]);
    });

    it.each([
      ["after", true],
      ["before", false],
    ])(
      "does not answer the calls of a resume again when it fails %s its first values",
      async (_, showsAnswers) => {
        const { runs, runtime, part, settle } = await startCalls({
          optimistic,
        });
        act(() => runs[0]!.finish({ messages: [human, callsMessage] }));
        await settle();
        await act(async () => part("c1").addToolResult("sunny"));
        await act(async () => part("c2").addToolResult("noon"));
        await waitFor(() => expect(runs).toHaveLength(2));
        act(() => {
          if (showsAnswers)
            runs[1]!.send("values", {
              messages: [human, callsMessage, ...runs[1]!.input],
            });
          runs[1]!.fail();
        });
        await settle();

        await act(async () => runtime.thread.append("retry"));
        await waitFor(() => expect(runs).toHaveLength(3));
        expect(runs[2]!.input).toEqual([
          expect.objectContaining({ type: "human", content: "retry" }),
        ]);
      },
    );
  });

  it("does not answer a later call with the late result of an earlier one", async () => {
    let finishTool!: (result: string) => void;
    const execute = vi.fn(
      () =>
        new Promise((resolve) => {
          finishTool = resolve;
        }),
    );
    const { runs, runtime, part, settle } = await startCalls({ execute });
    const call = { ...callsMessage, tool_calls: [callsMessage.tool_calls[0]!] };
    act(() => runs[0]!.finish({ messages: [human, call] }));
    await waitFor(() => expect(execute).toHaveBeenCalledOnce());
    const earlierCall = part("c1");
    await act(async () => runtime.thread.append("go on"));
    await waitFor(() => expect(runs).toHaveLength(2));
    act(() =>
      runs[1]!.finish({
        messages: [
          human,
          call,
          { id: "r1", type: "tool", tool_call_id: "c1", content: "rain" },
          { id: "h2", type: "human", content: "go on" },
          { ...call, id: "ai2" },
        ],
      }),
    );
    await settle();
    await act(async () => finishTool("late"));
    await act(async () => earlierCall.addToolResult("late"));
    await settle();
    expect(runs).toHaveLength(2);

    act(() =>
      runtime.thread
        .getMessageByIndex(3)
        .getMessagePartByToolCallId("c1")
        .addToolResult("sunny"),
    );
    await waitFor(() => expect(runs).toHaveLength(3));
    expect(runs[2]!.input).toEqual([toolMessage("c1", "sunny")]);
  });

  it("does not start a run with the results of a failed run", async () => {
    const { runs, part, settle, streamCalls } = await startCalls();
    await streamCalls();
    await act(async () => part("c1").addToolResult("sunny"));
    await act(async () => part("c2").addToolResult("noon"));
    act(() => runs[0]!.fail());
    await settle();
    expect(runs).toHaveLength(1);
  });

  it("starts a run when the user answers before the cancellation arrives", async () => {
    const execute = vi.fn(() => new Promise(() => {}));
    const { runs, runtime, part } = await startCalls({ execute });
    act(() => runs[0]!.finish({ messages: [human, callsMessage] }));
    await waitFor(() => expect(execute).toHaveBeenCalledOnce());
    await act(async () => {
      runtime.thread.cancelRun();
      part("c2").addToolResult("noon");
    });
    await waitFor(() => expect(runs).toHaveLength(2));
    expect(runs[1]!.input).toEqual([
      expect.objectContaining({ tool_call_id: "c1", status: "error" }),
      toolMessage("c2", "noon"),
    ]);
  });

  it("does not send the results of a stopped turn when a later run ends", async () => {
    const execute = vi.fn(() => new Promise(() => {}));
    const { runs, runtime, part, settle } = await startCalls({
      execute,
      autoCancelPendingToolCalls: false,
    });
    const [weather, time] = callsMessage.tool_calls;
    const earlier = [human, { ...callsMessage, id: "a0", tool_calls: [time] }];
    act(() => runs[0]!.finish({ messages: earlier }));
    await settle();
    await act(async () => runtime.thread.append("and the weather?"));
    await waitFor(() => expect(runs).toHaveLength(2));
    const messages = [
      ...earlier,
      ...runs[1]!.input,
      { ...callsMessage, tool_calls: [weather] },
    ];
    act(() => runs[1]!.finish({ messages }));
    await waitFor(() => expect(execute).toHaveBeenCalledOnce());
    await act(async () => runtime.thread.cancelRun());
    await settle();
    expect(runs).toHaveLength(2);

    await act(async () => part("c2").addToolResult("noon"));
    await waitFor(() => expect(runs).toHaveLength(3));
    expect(runs[2]!.input).toEqual([toolMessage("c2", "noon")]);
    act(() => runs[2]!.finish({ messages: [...messages, ...runs[2]!.input] }));
    await settle();
    expect(runs).toHaveLength(3);

    await act(async () => runtime.thread.append("go on"));
    await waitFor(() => expect(runs).toHaveLength(4));
    expect(runs[3]!.input).toEqual([
      expect.objectContaining({ tool_call_id: "c1", status: "error" }),
      expect.objectContaining({ type: "human", content: "go on" }),
    ]);
  });

  it("starts a run for a later call that reuses the id of a stopped one", async () => {
    const execute = vi.fn(() => new Promise(() => {}));
    const { runs, runtime, part, settle } = await startCalls({ execute });
    const call = { ...callsMessage, tool_calls: [callsMessage.tool_calls[0]!] };
    act(() => runs[0]!.finish({ messages: [human, call] }));
    await waitFor(() => expect(execute).toHaveBeenCalledOnce());
    // The call has its answer, so the tool that still runs reports nothing.
    await act(async () => part("c1").addToolResult("rain"));
    await waitFor(() => expect(runs).toHaveLength(2));
    const answer = {
      id: "r1",
      type: "tool",
      tool_call_id: "c1",
      content: "rain",
    };
    act(() => runs[1]!.finish({ messages: [human, call, answer] }));
    await act(async () => {
      await new Promise((resolve) => setTimeout(resolve, 0));
    });
    await act(async () => runtime.thread.cancelRun());
    await settle();

    await act(async () => runtime.thread.append("go on"));
    await waitFor(() => expect(runs).toHaveLength(3));
    act(() =>
      runs[2]!.finish({
        messages: [
          human,
          call,
          answer,
          { id: "h2", type: "human", content: "go on" },
          { ...call, id: "ai2" },
        ],
      }),
    );
    await settle();
    act(() =>
      runtime.thread
        .getMessageByIndex(3)
        .getMessagePartByToolCallId("c1")
        .addToolResult("sunny"),
    );
    await waitFor(() => expect(runs).toHaveLength(4));
    expect(runs[3]!.input).toEqual([toolMessage("c1", "sunny")]);
  });

  it("does not start a run with a result that arrives after its run failed", async () => {
    const { runs, runtime, part, settle, streamCalls } = await startCalls();
    await streamCalls();
    await act(async () => part("c1").addToolResult("sunny"));
    act(() => runs[0]!.fail());
    await settle();
    await act(async () => part("c2").addToolResult("noon"));
    await settle();
    expect(runs).toHaveLength(1);

    await act(async () => runtime.thread.append("go on"));
    await waitFor(() => expect(runs).toHaveLength(2));
    expect(runs[1]!.input).toEqual([
      toolMessage("c1", "sunny"),
      toolMessage("c2", "noon"),
      expect.objectContaining({ type: "human", content: "go on" }),
    ]);
  });

  it("does not answer a later call that reuses the id of an answered one", async () => {
    const { runs, part, settle, streamCalls } = await startCalls();
    await streamCalls();
    await act(async () => part("c1").addToolResult("sunny"));
    act(() =>
      runs[0]!.finish({
        messages: [
          human,
          callsMessage,
          { id: "r1", type: "tool", tool_call_id: "c1", content: "rain" },
          { id: "r2", type: "tool", tool_call_id: "c2", content: "noon" },
          {
            ...callsMessage,
            id: "a2",
            tool_calls: [callsMessage.tool_calls[0]],
          },
        ],
      }),
    );
    await settle();
    expect(runs).toHaveLength(1);
  });

  it("answers a call without a name, which nothing on the page can answer", async () => {
    const { runs, part, settle } = await startCalls();
    const [first] = callsMessage.tool_calls;
    act(() =>
      runs[0]!.finish({
        messages: [
          human,
          { ...callsMessage, tool_calls: [first, { id: "c2", args: {} }] },
        ],
      }),
    );
    await settle();
    await act(async () => part("c1").addToolResult("sunny"));
    await waitFor(() => expect(runs).toHaveLength(2));
    expect(runs[1]!.input).toEqual([
      toolMessage("c1", "sunny"),
      expect.objectContaining({ tool_call_id: "c2", status: "error" }),
    ]);
  });

  it.each(["edit", "reload"])(
    "drops a held result on a staged %s",
    async (action) => {
      const { runs, runtime, part, settle } = await startCalls();
      act(() => runs[0]!.finish({ messages: [human, callsMessage] }));
      await settle();
      const stage = (parentId: string | null) =>
        act(async () =>
          runtime.thread.append({
            role: "user",
            parentId,
            content: [{ type: "text", text: "staged" }],
            startRun: false,
          }),
        );
      if (action === "reload")
        await stage(runtime.thread.getState().messages.at(-1)!.id);
      await act(async () => part("c1").addToolResult("sunny"));
      if (action === "edit") await stage(null);
      else
        await act(async () => {
          void runtime.thread.startRun({
            parentId: runtime.thread.getState().messages.at(-1)!.id,
          });
        });
      if (action === "edit")
        await act(async () => runtime.thread.append("next"));
      await waitFor(() => expect(runs).toHaveLength(2));
      act(() =>
        runs[1]!.finish({
          messages: [human, callsMessage, { ...human, id: "h2" }],
        }),
      );
      await settle();
      expect(JSON.stringify(runs.map((run) => run.input))).not.toContain(
        "sunny",
      );
      if (action === "edit") return;
      await act(async () => runtime.thread.append("next"));
      await waitFor(() => expect(runs).toHaveLength(3));
      expect(JSON.stringify(runs[2]!.input)).not.toContain("sunny");
    },
  );
});
