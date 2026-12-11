// @vitest-environment jsdom

import { act, renderHook, waitFor } from "@testing-library/react";
import { useSyncExternalStore } from "react";
import { describe, expect, it, vi } from "vitest";
import type { ThreadMessage } from "@assistant-ui/core";
import type { LangChainBaseMessage, UIMessage } from "./types";

type Target = { readonly namespace: readonly string[] };

const { mockUseChannel, mockUseMessages } = vi.hoisted(() => ({
  mockUseChannel:
    vi.fn<(stream: unknown, channels: unknown, target: Target) => unknown[]>(),
  mockUseMessages: vi.fn<(stream: unknown, target: Target) => unknown[]>(),
}));

vi.mock("@langchain/react", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@langchain/react")>()),
  useChannel: mockUseChannel,
  useMessages: mockUseMessages,
}));

import {
  MAX_SUBAGENT_DEPTH,
  useSubagentTranscripts,
} from "./useSubagentTranscripts";

type Source<T> = {
  readonly listeners: ReadonlySet<() => void>;
  get(): T;
  set(next: T): void;
  notify(): void;
  subscribe(listener: () => void): () => void;
};

const createSource = <T,>(initial: T): Source<T> => {
  let value = initial;
  const listeners = new Set<() => void>();
  const notify = () => {
    for (const listener of listeners) listener();
  };
  return {
    listeners,
    get: () => value,
    set(next) {
      value = next;
      notify();
    },
    notify,
    subscribe(listener) {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
  };
};

const useSource = <T,>(source: Source<T>) =>
  useSyncExternalStore(source.subscribe, source.get, source.get);

type CustomEvent = {
  method: "custom";
  params: { namespace: readonly string[]; timestamp: number; data: unknown };
};

const customEvent = (
  namespace: readonly string[],
  payload: unknown,
): CustomEvent => ({
  method: "custom",
  params: { namespace, timestamp: 0, data: { payload } },
});

type MessageSources = Map<string, Source<LangChainBaseMessage[]>>;
type EventSources = Map<string, Source<CustomEvent[]>>;

const serve = (messages: MessageSources, events: EventSources = new Map()) => {
  const noMessages = createSource<LangChainBaseMessage[]>([]);
  const noEvents = createSource<CustomEvent[]>([]);
  mockUseMessages
    .mockReset()
    .mockImplementation(function useFakeMessages(_stream, target) {
      return useSource(messages.get(target.namespace.join("/")) ?? noMessages);
    });
  mockUseChannel
    .mockReset()
    .mockImplementation(function useFakeChannel(_stream, _channels, target) {
      return useSource(events.get(target.namespace.join("/")) ?? noEvents);
    });
};

const message = (
  id: string,
  type: "human" | "ai",
  content: string,
): LangChainBaseMessage & { id: string } => ({
  id,
  _getType: () => type,
  content,
});

const delegating = (id: string, taskId: string): LangChainBaseMessage => ({
  id,
  _getType: () => "ai",
  content: "delegating",
  tool_calls: [{ id: taskId, name: "task", args: {} }],
});

const subagent = (
  id: string,
  namespace: readonly string[],
  status: "running" | "complete" | "error" = "running",
  parentId: string | null = null,
  depth = 1,
  startedAt = new Date(1_000),
  completedAt: Date | null = status === "running" ? null : new Date(4_000),
) => ({
  id,
  name: "researcher",
  namespace,
  status,
  parentId,
  depth,
  startedAt,
  completedAt,
});

type Subagent = ReturnType<typeof subagent>;

const streamOf = (subagents: Subagent[]) => ({
  subagents: new Map(subagents.map((s) => [s.id, s])),
});

const renderTranscripts = (
  stream: ReturnType<typeof streamOf>,
  uiMessagesByParent: () => Map<string, UIMessage[]> = () => noUIMessages,
) =>
  renderHook(
    () =>
      useSubagentTranscripts(stream as never, uiMessagesByParent()).transcripts,
  );

const setSubagents = (
  hook: ReturnType<typeof renderTranscripts>,
  stream: ReturnType<typeof streamOf>,
  subagents: Subagent[],
) => {
  act(() => {
    stream.subagents = streamOf(subagents).subagents;
    hook.rerender();
  });
};

const messagesOf = (
  transcripts: ReadonlyMap<string, { messages: readonly ThreadMessage[] }>,
  id: string,
) => transcripts.get(id)?.messages;

const taskCallOf = (
  transcripts: ReadonlyMap<string, { messages: readonly ThreadMessage[] }>,
  id: string,
) =>
  messagesOf(transcripts, id)?.[0]?.content.find(
    (part) => part.type === "tool-call",
  );

const noUIMessages = new Map<string, UIMessage[]>();

const chart = (id: string, messageId: string): UIMessage => ({
  type: "ui",
  id,
  name: "chart",
  props: { points: [1, 2, 3] },
  metadata: { message_id: messageId },
});

const nestedSubagents = () => [
  subagent("task-parent", ["tools:parent"]),
  subagent(
    "task-child",
    ["tools:parent", "tools:child"],
    "running",
    "task-parent",
    2,
  ),
];

describe("useSubagentTranscripts", () => {
  it("reads each subagent's messages and custom events once and stops reading on unmount", () => {
    const one = createSource([message("one-ai", "ai", "one")]);
    const two = createSource([message("two-ai", "ai", "two")]);
    const oneEvents = createSource<CustomEvent[]>([]);
    const twoEvents = createSource<CustomEvent[]>([]);
    serve(
      new Map([
        ["tools:one", one],
        ["tools:two", two],
      ]),
      new Map([
        ["tools:one", oneEvents],
        ["tools:two", twoEvents],
      ]),
    );
    const stream = streamOf([
      subagent("task-one", ["tools:one"]),
      subagent("task-two", ["tools:two"]),
    ]);
    const hook = renderTranscripts(stream);
    hook.rerender();

    expect(mockUseMessages).toHaveBeenCalledWith(
      stream,
      stream.subagents.get("task-one"),
    );
    expect(mockUseChannel).toHaveBeenCalledWith(
      stream,
      ["custom"],
      stream.subagents.get("task-two"),
      { subgraphs: true },
    );
    expect(messagesOf(hook.result.current, "task-one")).toHaveLength(1);
    expect(messagesOf(hook.result.current, "task-two")).toHaveLength(1);
    for (const source of [one, two, oneEvents, twoEvents])
      expect(source.listeners.size).toBe(1);

    hook.unmount();

    for (const source of [one, two, oneEvents, twoEvents])
      expect(source.listeners.size).toBe(0);
  });

  it("does not read depth-17 subagents and stops reading one that moves past the depth cap", () => {
    const store = createSource([message("one-ai", "ai", "one")]);
    serve(new Map([["tools:one", store]]));
    const stream = streamOf([
      subagent("task-one", ["tools:one"], "running", null, 16),
    ]);
    const hook = renderTranscripts(stream);

    expect(hook.result.current.has("task-one")).toBe(true);
    expect(store.listeners.size).toBe(1);

    setSubagents(hook, stream, [
      subagent("task-one", ["tools:one"], "running", null, 17),
      subagent("task-two", ["tools:two"], "running", null, 17),
    ]);

    expect(hook.result.current.size).toBe(0);
    expect(store.listeners.size).toBe(0);
    expect(mockUseMessages).not.toHaveBeenCalledWith(
      stream,
      expect.objectContaining({ id: "task-two" }),
    );
  });

  it("follows a subagent to the namespace it is promoted to", () => {
    const placeholder = createSource([
      message("placeholder-ai", "ai", "placeholder"),
    ]);
    const promoted = createSource([message("promoted-ai", "ai", "promoted")]);
    serve(
      new Map([
        ["tools:task-one", placeholder],
        ["tools:promoted", promoted],
      ]),
    );
    const stream = streamOf([subagent("task-one", ["tools:task-one"])]);
    const hook = renderTranscripts(stream);

    expect(
      messagesOf(hook.result.current, "task-one")?.[0]?.content,
    ).toMatchObject([{ type: "text", text: "placeholder" }]);

    setSubagents(hook, stream, [subagent("task-one", ["tools:promoted"])]);

    expect(
      messagesOf(hook.result.current, "task-one")?.[0]?.content,
    ).toMatchObject([{ type: "text", text: "promoted" }]);
    expect(placeholder.listeners.size).toBe(0);
    expect(promoted.listeners.size).toBe(1);
  });

  it("rebuilds after a messages update and preserves identity otherwise", () => {
    const store = createSource([message("subagent-ai", "ai", "one")]);
    serve(new Map([["tools:one", store]]));
    const hook = renderTranscripts(
      streamOf([subagent("task-one", ["tools:one"])]),
    );

    const initial = hook.result.current;
    hook.rerender();
    expect(hook.result.current).toBe(initial);

    act(() => store.notify());
    expect(hook.result.current).toBe(initial);

    act(() => store.set([message("subagent-ai", "ai", "two")]));

    expect(hook.result.current).not.toBe(initial);
    expect(
      messagesOf(hook.result.current, "task-one")?.[0]?.content,
    ).toMatchObject([{ type: "text", text: "two" }]);
  });

  it("keeps unchanged transcript messages when an update replaces one", () => {
    const question = message("subagent-human", "human", "question");
    const store = createSource([question, message("subagent-ai", "ai", "par")]);
    serve(new Map([["tools:one", store]]));
    const hook = renderTranscripts(
      streamOf([subagent("task-one", ["tools:one"])]),
    );

    const initial = messagesOf(hook.result.current, "task-one");
    expect(initial).toHaveLength(2);

    act(() => store.set([question, message("subagent-ai", "ai", "partial")]));

    const updated = messagesOf(hook.result.current, "task-one");
    expect(updated).toHaveLength(2);
    expect(updated).not.toBe(initial);
    expect(updated?.[0]).toBe(initial?.[0]);
    expect(updated?.[1]).not.toBe(initial?.[1]);
  });

  it("adds UI messages to the nested message they belong to", () => {
    serve(
      new Map([
        ["tools:one", createSource([message("subagent-ai", "ai", "answer")])],
      ]),
    );
    let uiMessagesByParent = noUIMessages;
    const hook = renderTranscripts(
      streamOf([subagent("task-one", ["tools:one"])]),
      () => uiMessagesByParent,
    );

    expect(hook.result.current.has("task-one")).toBe(true);
    uiMessagesByParent = new Map([
      ["subagent-ai", [chart("ui-1", "subagent-ai")]],
    ]);
    hook.rerender();

    expect(
      messagesOf(hook.result.current, "task-one")?.[0]?.content,
    ).toMatchObject([
      { type: "text", text: "answer" },
      { type: "data", name: "chart", data: { points: [1, 2, 3] } },
    ]);
  });

  it("rebuilds only the transcripts whose UI messages changed", () => {
    serve(
      new Map([
        ["tools:one", createSource([message("one-ai", "ai", "one")])],
        ["tools:two", createSource([message("two-ai", "ai", "two")])],
      ]),
    );
    let uiMessagesByParent = noUIMessages;
    const hook = renderTranscripts(
      streamOf([
        subagent("task-one", ["tools:one"]),
        subagent("task-two", ["tools:two"]),
      ]),
      () => uiMessagesByParent,
    );

    const initial = hook.result.current;
    expect(initial.size).toBe(2);

    uiMessagesByParent = new Map([["root-ai", [chart("ui-root", "root-ai")]]]);
    hook.rerender();
    expect(hook.result.current).toBe(initial);

    const ui = chart("ui-1", "one-ai");
    uiMessagesByParent = new Map([["one-ai", [ui]]]);
    hook.rerender();
    const withUI = hook.result.current;
    expect(messagesOf(withUI, "task-one")).not.toBe(
      messagesOf(initial, "task-one"),
    );
    expect(withUI.get("task-two")).toBe(initial.get("task-two"));

    uiMessagesByParent = new Map([["one-ai", [ui]]]);
    hook.rerender();
    expect(hook.result.current).toBe(withUI);
  });

  it("sets the trailing transcript message status from the subagent status", () => {
    serve(
      new Map([
        ["tools:one", createSource([message("subagent-ai", "ai", "answer")])],
      ]),
    );
    const stream = streamOf([subagent("task-one", ["tools:one"])]);
    const hook = renderTranscripts(stream);

    expect(
      messagesOf(hook.result.current, "task-one")?.[0]?.status,
    ).toMatchObject({ type: "running" });

    setSubagents(hook, stream, [
      subagent("task-one", ["tools:one"], "complete"),
    ]);

    expect(
      messagesOf(hook.result.current, "task-one")?.[0]?.status,
    ).toMatchObject({ type: "complete" });
  });

  it("keeps unchanged sibling transcript identities after an update", () => {
    const one = createSource([message("one-ai", "ai", "one")]);
    serve(
      new Map([
        ["tools:one", one],
        ["tools:two", createSource([message("two-ai", "ai", "two")])],
      ]),
    );
    const hook = renderTranscripts(
      streamOf([
        subagent("task-one", ["tools:one"]),
        subagent("task-two", ["tools:two"]),
      ]),
    );

    const initial = hook.result.current;
    const initialOne = messagesOf(initial, "task-one");
    const initialTwo = messagesOf(initial, "task-two");

    act(() => one.set([message("one-ai", "ai", "updated")]));

    expect(hook.result.current).not.toBe(initial);
    expect(messagesOf(hook.result.current, "task-one")).not.toBe(initialOne);
    expect(messagesOf(hook.result.current, "task-two")).toBe(initialTwo);
  });

  it("nests a child discovered at the same depth as its parent", () => {
    serve(
      new Map([
        ["tools:parent", createSource([delegating("parent-ai", "task-child")])],
        ["tools:child", createSource([message("child-ai", "ai", "answer")])],
      ]),
    );
    const hook = renderTranscripts(
      streamOf([
        subagent("task-parent", ["tools:parent"]),
        subagent("task-child", ["tools:child"], "complete", "task-parent", 1),
      ]),
    );

    expect(hook.result.current.size).toBe(2);
    expect(taskCallOf(hook.result.current, "task-parent")).toMatchObject({
      messages: messagesOf(hook.result.current, "task-child"),
    });
  });

  it("stops attaching descendants past sixteen levels of actual nesting", () => {
    const subagents: Subagent[] = [];
    const sources: MessageSources = new Map();
    const levels = MAX_SUBAGENT_DEPTH + 2;
    for (let level = 1; level <= levels; level += 1) {
      const namespace = [`tools:${level}`];
      subagents.push(
        subagent(
          `task-${level}`,
          namespace,
          "complete",
          level === 1 ? null : `task-${level - 1}`,
          1,
        ),
      );
      sources.set(
        namespace.join("/"),
        createSource<LangChainBaseMessage[]>([
          level < levels
            ? delegating(`ai-${level}`, `task-${level + 1}`)
            : message(`ai-${level}`, "ai", `level ${level}`),
        ]),
      );
    }
    serve(sources);
    const hook = renderTranscripts(streamOf(subagents));

    expect(hook.result.current.size).toBe(levels);
    let transcript = messagesOf(hook.result.current, "task-1");
    let nested = 1;
    while (transcript) {
      const taskCall = transcript[0]?.content.find(
        (part) => part.type === "tool-call",
      );
      transcript =
        taskCall && "messages" in taskCall ? taskCall.messages : undefined;
      if (transcript) nested += 1;
    }

    expect(nested).toBe(MAX_SUBAGENT_DEPTH);
    expect(
      taskCallOf(hook.result.current, `task-${MAX_SUBAGENT_DEPTH + 1}`),
    ).not.toHaveProperty("messages");
  });

  it("nests child transcripts under the task call in their parent transcript", () => {
    serve(
      new Map([
        ["tools:parent", createSource([delegating("parent-ai", "task-child")])],
        [
          "tools:parent/tools:child",
          createSource([message("child-ai", "ai", "child answer")]),
        ],
      ]),
    );
    const hook = renderTranscripts(
      streamOf([
        subagent("task-parent", ["tools:parent"]),
        subagent(
          "task-child",
          ["tools:parent", "tools:child"],
          "complete",
          "task-parent",
          2,
        ),
      ]),
    );

    expect(taskCallOf(hook.result.current, "task-parent")).toMatchObject({
      messages: messagesOf(hook.result.current, "task-child"),
    });
  });

  it("renders live UI a nested subagent pushed from its own namespace", () => {
    const childNamespace = ["tools:parent", "tools:child"];
    const childEvents = createSource([
      customEvent(childNamespace, chart("ui-child", "child-ai")),
    ]);
    serve(
      new Map([
        [
          "tools:parent",
          createSource([message("parent-ai", "ai", "delegating")]),
        ],
        [
          "tools:parent/tools:child",
          createSource([message("child-ai", "ai", "child answer")]),
        ],
      ]),
      new Map([["tools:parent/tools:child", childEvents]]),
    );
    const hook = renderTranscripts(streamOf(nestedSubagents()));

    expect(
      messagesOf(hook.result.current, "task-child")?.[0]?.content,
    ).toMatchObject([
      { type: "text", text: "child answer" },
      { type: "data", name: "chart", data: { points: [1, 2, 3] } },
    ]);

    act(() =>
      childEvents.set([
        ...childEvents.get(),
        customEvent(childNamespace, { type: "remove-ui", id: "ui-child" }),
      ]),
    );

    expect(
      messagesOf(hook.result.current, "task-child")?.[0]?.content.some(
        (part) => part.type === "data",
      ),
    ).toBe(false);
  });

  it("ignores live UI whose message is absent from this transcript", () => {
    const childNamespace = ["tools:parent", "tools:child"];
    const childEvents = createSource([
      customEvent(childNamespace, chart("ui-child", "child-ai")),
    ]);
    serve(
      new Map([
        [
          "tools:parent/tools:child",
          createSource([message("child-ai", "ai", "child answer")]),
        ],
      ]),
      new Map([["tools:parent/tools:child", childEvents]]),
    );
    const hook = renderTranscripts(streamOf(nestedSubagents()));

    const transcript = messagesOf(hook.result.current, "task-child");
    expect(transcript?.[0]?.content.some((part) => part.type === "data")).toBe(
      true,
    );

    act(() =>
      childEvents.set([
        ...childEvents.get(),
        customEvent(childNamespace, chart("ui-other", "other-ai")),
      ]),
    );

    expect(messagesOf(hook.result.current, "task-child")).toBe(transcript);
  });

  it("keeps a nested transcript stable while a streamed UI update repeats", () => {
    const childNamespace = ["tools:parent", "tools:child"];
    const streamedChart = (props: Record<string, unknown>) =>
      customEvent(childNamespace, {
        type: "ui",
        id: "ui-child",
        name: "chart",
        props,
        metadata: { message_id: "child-ai", merge: true },
      });
    const childEvents = createSource([
      streamedChart({ points: [1] }),
      streamedChart({ label: "a" }),
    ]);
    serve(
      new Map([
        [
          "tools:parent/tools:child",
          createSource([message("child-ai", "ai", "child answer")]),
        ],
      ]),
      new Map([["tools:parent/tools:child", childEvents]]),
    );
    const hook = renderTranscripts(streamOf(nestedSubagents()));

    const transcript = messagesOf(hook.result.current, "task-child");
    expect(transcript?.[0]?.content).toMatchObject([
      { type: "text", text: "child answer" },
      { type: "data", name: "chart", data: { points: [1], label: "a" } },
    ]);

    act(() => childEvents.set([...childEvents.get()]));

    expect(messagesOf(hook.result.current, "task-child")).toBe(transcript);
  });

  it("keeps graph state authoritative over a live nested update", () => {
    serve(
      new Map([
        [
          "tools:parent/tools:child",
          createSource([message("child-ai", "ai", "child answer")]),
        ],
      ]),
      new Map([
        [
          "tools:parent/tools:child",
          createSource([
            customEvent(
              ["tools:parent", "tools:child"],
              chart("ui-child", "child-ai"),
            ),
          ]),
        ],
      ]),
    );
    const stateUiMessages = new Map<string, UIMessage[]>([
      [
        "child-ai",
        [
          {
            type: "ui",
            id: "ui-child",
            name: "chart",
            props: { points: [9] },
            metadata: { message_id: "child-ai" },
          },
        ],
      ],
    ]);
    const hook = renderTranscripts(
      streamOf(nestedSubagents()),
      () => stateUiMessages,
    );

    expect(
      messagesOf(hook.result.current, "task-child")?.[0]?.content,
    ).toMatchObject([
      { type: "text", text: "child answer" },
      { type: "data", name: "chart", data: { points: [9] } },
    ]);
  });

  it("carries the subagent's wall clock onto its task call", () => {
    serve(
      new Map([
        ["tools:parent", createSource([delegating("parent-ai", "task-child")])],
        [
          "tools:parent/tools:child",
          createSource([message("child-ai", "ai", "child answer")]),
        ],
      ]),
    );
    const child = (status: "running" | "complete", completedAt: Date | null) =>
      subagent(
        "task-child",
        ["tools:parent", "tools:child"],
        status,
        "task-parent",
        2,
        new Date(1_000),
        completedAt,
      );
    const parent = subagent("task-parent", ["tools:parent"]);
    const stream = streamOf([parent, child("running", null)]);
    const hook = renderTranscripts(stream);

    expect(taskCallOf(hook.result.current, "task-parent")).toMatchObject({
      timing: { startedAt: 1_000 },
    });
    expect(taskCallOf(hook.result.current, "task-parent")).not.toHaveProperty(
      "timing.completedAt",
    );

    setSubagents(hook, stream, [parent, child("complete", new Date(4_500))]);

    expect(taskCallOf(hook.result.current, "task-parent")).toMatchObject({
      timing: { startedAt: 1_000, completedAt: 4_500 },
    });
  });

  it("records streaming timing for a nested message once its subagent finishes", async () => {
    const store = createSource([message("child-ai", "ai", "partial")]);
    serve(new Map([["tools:parent/tools:child", store]]));
    const child = (status: "running" | "complete") =>
      subagent("task-child", ["tools:parent", "tools:child"], status, null, 2);
    const stream = streamOf([child("running")]);
    const hook = renderTranscripts(stream);

    expect(messagesOf(hook.result.current, "task-child")).toHaveLength(1);
    expect(
      messagesOf(hook.result.current, "task-child")?.[0]?.metadata,
    ).not.toHaveProperty("timing");

    act(() => store.set([message("child-ai", "ai", "partial answer")]));
    setSubagents(hook, stream, [child("complete")]);

    await waitFor(() =>
      expect(
        messagesOf(hook.result.current, "task-child")?.[0]?.metadata?.timing,
      ).toMatchObject({ totalChunks: 2, toolCallCount: 0 }),
    );
    const timing = messagesOf(hook.result.current, "task-child")?.[0]?.metadata
      ?.timing;
    expect(timing?.tokenCount).toBeGreaterThan(0);
    expect(timing?.totalStreamTime).toBeGreaterThanOrEqual(0);
  });

  it("gives a task seeded from a checkpoint no wall clock", () => {
    serve(
      new Map([
        ["tools:parent", createSource([delegating("parent-ai", "task-child")])],
        [
          "tools:parent/tools:child",
          createSource([message("child-ai", "ai", "child answer")]),
        ],
      ]),
    );
    const seeded = new Date(2_000);
    const hook = renderTranscripts(
      streamOf([
        subagent("task-parent", ["tools:parent"]),
        subagent(
          "task-child",
          ["tools:parent", "tools:child"],
          "complete",
          "task-parent",
          2,
          seeded,
          seeded,
        ),
      ]),
    );

    expect(hook.result.current.has("task-child")).toBe(true);
    const taskCall = taskCallOf(hook.result.current, "task-parent");
    expect(taskCall).toMatchObject({ toolCallId: "task-child" });
    expect(taskCall).not.toHaveProperty("timing");
  });

  it("keeps the wall clock of a task whose namespace resolves after it finished", () => {
    serve(
      new Map([
        ["tools:task-one", createSource([message("one-ai", "ai", "partial")])],
        ["tools:promoted", createSource([message("one-ai", "ai", "answer")])],
      ]),
    );
    const stream = streamOf([
      subagent(
        "task-one",
        ["tools:task-one"],
        "running",
        null,
        1,
        new Date(1_000),
        null,
      ),
    ]);
    const hook = renderTranscripts(stream);

    expect(hook.result.current.get("task-one")?.timing).toMatchObject({
      startedAt: 1_000,
    });

    setSubagents(hook, stream, [
      subagent(
        "task-one",
        ["tools:promoted"],
        "complete",
        null,
        1,
        new Date(1_000),
        new Date(6_000),
      ),
    ]);

    expect(hook.result.current.get("task-one")?.timing).toEqual({
      startedAt: 1_000,
      completedAt: 6_000,
    });
  });

  it("keeps finalized nested timing when the namespace resolves after completion", async () => {
    const placeholder = createSource([message("one-ai", "ai", "partial")]);
    serve(
      new Map([
        ["tools:task-one", placeholder],
        ["tools:promoted", createSource([message("one-ai", "ai", "answer")])],
      ]),
    );
    const stream = streamOf([subagent("task-one", ["tools:task-one"])]);
    const hook = renderTranscripts(stream);

    act(() => placeholder.set([message("one-ai", "ai", "partial answer")]));
    setSubagents(hook, stream, [
      subagent("task-one", ["tools:task-one"], "complete"),
    ]);
    await waitFor(() =>
      expect(
        messagesOf(hook.result.current, "task-one")?.[0]?.metadata?.timing,
      ).toBeDefined(),
    );

    setSubagents(hook, stream, [
      subagent("task-one", ["tools:promoted"], "complete"),
    ]);

    expect(
      messagesOf(hook.result.current, "task-one")?.[0]?.content,
    ).toMatchObject([{ type: "text", text: "answer" }]);
    expect(
      messagesOf(hook.result.current, "task-one")?.[0]?.metadata?.timing,
    ).toBeDefined();
  });

  it("keeps counting a streaming message across a namespace promotion", async () => {
    serve(
      new Map([
        ["tools:task-one", createSource([message("one-ai", "ai", "partial")])],
        [
          "tools:promoted",
          createSource([message("one-ai", "ai", "partial answer")]),
        ],
      ]),
    );
    const stream = streamOf([subagent("task-one", ["tools:task-one"])]);
    const hook = renderTranscripts(stream);

    expect(messagesOf(hook.result.current, "task-one")).toHaveLength(1);

    setSubagents(hook, stream, [subagent("task-one", ["tools:promoted"])]);
    expect(
      messagesOf(hook.result.current, "task-one")?.[0]?.content,
    ).toMatchObject([{ type: "text", text: "partial answer" }]);

    setSubagents(hook, stream, [
      subagent("task-one", ["tools:promoted"], "complete"),
    ]);

    await waitFor(() =>
      expect(
        messagesOf(hook.result.current, "task-one")?.[0]?.metadata?.timing,
      ).toMatchObject({ totalChunks: 2 }),
    );
  });

  it("finalizes nested timing when one update both promotes and completes", async () => {
    serve(
      new Map([
        ["tools:task-one", createSource([message("one-ai", "ai", "partial")])],
        [
          "tools:promoted",
          createSource([message("one-ai", "ai", "partial answer")]),
        ],
      ]),
    );
    const stream = streamOf([subagent("task-one", ["tools:task-one"])]);
    const hook = renderTranscripts(stream);

    expect(messagesOf(hook.result.current, "task-one")).toHaveLength(1);

    setSubagents(hook, stream, [
      subagent("task-one", ["tools:promoted"], "complete"),
    ]);

    await waitFor(() =>
      expect(
        messagesOf(hook.result.current, "task-one")?.[0]?.metadata?.timing,
      ).toMatchObject({ totalChunks: 2 }),
    );
  });
});
