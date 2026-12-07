import { createElement } from "react";
import { renderToString } from "react-dom/server";
import {
  type AssistantClient,
  AssistantRuntimeProvider,
  type ThreadMessage,
  useAui,
  useExternalStoreRuntime,
} from "@assistant-ui/react";
import { describe, expect, it } from "vitest";
import { resolveConversationDotState } from "../views/thread/ConversationStatusDot";
import { parseThreadPreview } from "../views/thread/utils";
import { projectApi } from "./projectApi";

type Scope = (() => unknown) & {
  source: string | null;
  query: Record<string, unknown> | null;
};

const scope = (
  source: string | null,
  query: Record<string, unknown> | null,
  value: unknown,
): Scope => {
  const fn = (() => value) as Scope;
  fn.source = source;
  fn.query = query;
  return fn;
};

describe("projectApi", () => {
  const entry = {
    api: {
      thread: scope(
        "root",
        {},
        {
          getState: () => ({ messages: [], isRunning: false }),
          append: () => {},
          getModelContext: () => ({ system: "be nice", tools: [] }),
        },
      ),
      composer: scope(
        "root",
        {},
        {
          getState: () => ({ text: "hello" }),
        },
      ),
      message: scope(
        "messages",
        { index: 0 },
        {
          getState: () => ({}),
        },
      ),
    },
    logs: [{ time: new Date(0), event: "thread.run-start", data: { foo: 1 } }],
  } as unknown as Parameters<typeof projectApi>[1];

  const result = projectApi(7, entry);

  it("carries the api id", () => {
    expect(result.id).toBe(7);
  });

  it("collects root-scope state by scope name", () => {
    expect(result.state.thread).toEqual({ messages: [], isRunning: false });
    expect(result.state.composer).toEqual({ text: "hello" });
  });

  it("omits non-root scopes from state but keeps them in the scope graph", () => {
    expect(result.state.message).toBeUndefined();
    const scopes = result.scopes as Array<{
      name: string;
      source: string | null;
      methods: string[];
    }>;
    const thread = scopes.find((s) => s.name === "thread");
    expect(thread?.source).toBe("root");
    expect(thread?.methods).toEqual(
      expect.arrayContaining(["getState", "append", "getModelContext"]),
    );
    expect(scopes.find((s) => s.name === "message")?.source).toBe("messages");
  });

  it("normalizes the model context from the thread scope", () => {
    expect(result.modelContext).toEqual({ system: "be nice" });
  });

  it("keeps readable model-context fields when others are unreadable", () => {
    const tools = new Proxy(
      {},
      {
        ownKeys: () => {
          throw new Error("tools unavailable");
        },
      },
    );
    const modelContext = {
      tools,
      config: { model: "test-model" },
    };
    Object.defineProperty(modelContext, "system", {
      get: () => {
        throw new Error("system unavailable");
      },
    });
    const thread = scope(
      "root",
      {},
      {
        getState: () => ({ messages: [], isRunning: false }),
        getModelContext: () => modelContext,
      },
    );

    const projected = projectApi(1, {
      api: { thread },
      logs: [],
    } as unknown as Parameters<typeof projectApi>[1]);

    expect(projected.modelContext).toEqual({
      system: "[Unserializable]",
      tools: [{ name: "[Unserializable]" }],
      config: { model: "test-model" },
    });
  });

  it("keeps event-log timestamps as Date instances", () => {
    expect(result.logs[0]?.time).toBeInstanceOf(Date);
    expect(result.logs[0]?.event).toBe("thread.run-start");
    expect(result.logs[0]?.data).toEqual({ foo: 1 });
  });

  it("preserves tool-result array positions in state and event data", () => {
    const toolResult = { coordinates: [undefined, 42] };
    const messages = [
      {
        id: "message-1",
        role: "assistant",
        content: [
          {
            type: "tool-call",
            toolCallId: "call-1",
            toolName: "locate",
            args: {},
            argsText: "{}",
            result: toolResult,
          },
        ],
      },
    ];
    const thread = scope("root", {}, { getState: () => ({ messages }) });

    const projected = projectApi(1, {
      api: { thread },
      logs: [{ time: new Date(0), event: "tool.result", data: toolResult }],
    } as unknown as Parameters<typeof projectApi>[1]);

    expect(projected.state.thread).toStrictEqual({ messages });
    expect(projected.logs[0]?.data).toStrictEqual({
      coordinates: [undefined, 42],
    });
    expect(JSON.stringify(projected.logs[0]?.data)).toBe(
      '{"coordinates":[null,42]}',
    );
  });

  it("preserves distinct event identities across projections and retention", () => {
    const first = {
      time: new Date(0),
      event: "thread.runStart",
      data: { threadId: "T1" },
    };
    const second = { ...first };
    const before = projectApi(1, { api: {}, logs: [first, second] });
    const after = projectApi(1, { api: {}, logs: [second] });
    const ids = before.logs.map((log) => log.id);

    expect(ids.every((id) => typeof id === "string")).toBe(true);
    expect(ids[0]).not.toBe(ids[1]);
    expect(after.logs[0]!.id).toBe(ids[1]);
  });

  it("does not recycle event identities after clearing the log", () => {
    const event = {
      time: new Date(0),
      event: "thread.runStart",
      data: { threadId: "T1" },
    };
    const before = projectApi(1, { api: {}, logs: [event] });
    projectApi(1, { api: {}, logs: [] });
    const after = projectApi(1, { api: {}, logs: [{ ...event }] });

    expect(after.logs[0]!.id).not.toBe(before.logs[0]!.id);
  });

  it("does not throw on scopes whose accessor throws", () => {
    const broken = scope("root", {}, undefined);
    const throwing = (() => {
      throw new Error("not mounted");
    }) as unknown as Scope;
    throwing.source = "derived";
    throwing.query = null;
    const result = projectApi(1, {
      api: { broken, throwing },
      logs: [],
    } as unknown as Parameters<typeof projectApi>[1]);
    const scopes = result.scopes as Array<{ name: string }>;
    expect(scopes.map((s) => s.name)).toEqual(["broken", "throwing"]);
  });

  it("collects snapshots for prototype-named thread ids", () => {
    const threads = scope(
      "root",
      {},
      {
        getState: () => ({
          threadIds: ["__proto__"],
          archivedThreadIds: [],
          threadItems: [{ id: "__proto__", isMounted: true }],
        }),
        __internal_getAssistantRuntime: () => ({
          threads: {
            getById: () => ({
              getState: () => ({
                messages: [],
                suggestions: [],
                capabilities: {},
              }),
              composer: { getState: () => ({ text: "" }) },
            }),
          },
        }),
      },
    );

    const projected = projectApi(1, {
      api: { threads },
      logs: [],
    } as unknown as Parameters<typeof projectApi>[1]);

    expect(Object.hasOwn(projected.threadSnapshots ?? {}, "__proto__")).toBe(
      true,
    );
    expect(Object.getPrototypeOf(projected.threadSnapshots)).toBe(
      Object.prototype,
    );
    expect(projected.threadSnapshots?.["__proto__"]).toMatchObject({
      messages: [],
      composer: { text: "" },
    });
  });
});

// The client of an external store runtime that lists two threads and mounts
// only the selected one.
const externalStoreClient = () => {
  let aui: AssistantClient | undefined;
  const Capture = () => {
    aui = useAui();
    return null;
  };
  const App = () => {
    const runtime = useExternalStoreRuntime<ThreadMessage>({
      messages: [],
      onNew: async () => {},
      adapters: {
        threadList: {
          threadId: "selected",
          threads: [
            { id: "selected", status: "regular" as const },
            { id: "unmounted", status: "regular" as const },
          ],
        },
      },
    });
    return createElement(
      AssistantRuntimeProvider,
      { runtime },
      createElement(Capture),
    );
  };
  renderToString(createElement(App));
  return aui!;
};

describe("projectApi thread snapshots", () => {
  it("shows a listed thread that is not mounted as not loaded", () => {
    const aui = externalStoreClient();
    expect(
      aui.threads
        .getState()
        .threadItems.map(({ id, isMounted }) => [id, isMounted]),
    ).toEqual([
      ["selected", true],
      ["unmounted", false],
    ]);

    const { threadSnapshots } = projectApi(1, { api: aui, logs: [] });

    expect(Object.keys(threadSnapshots ?? {})).toEqual(["selected"]);
    const main = parseThreadPreview(threadSnapshots?.["selected"]) ?? undefined;
    expect(
      resolveConversationDotState({
        item: { id: "unmounted" },
        mainThreadId: "selected",
        main,
        snapshots: threadSnapshots,
      }),
    ).toBe("unloaded");
  });

  it.each([
    {
      name: "skips a thread whose item is not mounted, without asking for its runtime",
      threadItems: [
        { id: "selected", isMounted: true },
        { id: "unmounted", isMounted: false },
      ],
      expected: ["selected"],
    },
    {
      name: "reads every listed thread when the items have no isMounted, as an older @assistant-ui/react reports them",
      threadItems: [{ id: "selected" }, { id: "unmounted" }],
      expected: ["selected", "unmounted"],
    },
  ])("$name", ({ threadItems, expected }) => {
    const requested: string[] = [];
    const threads = scope(
      "root",
      {},
      {
        getState: () => ({
          threadIds: ["selected", "unmounted"],
          archivedThreadIds: [],
          threadItems,
        }),
        __internal_getAssistantRuntime: () => ({
          threads: {
            getById: (threadId: string) => {
              requested.push(threadId);
              return {
                getState: () => ({
                  messages: [],
                  suggestions: [],
                  capabilities: {},
                }),
                composer: { getState: () => ({ text: "" }) },
              };
            },
          },
        }),
      },
    );

    const { threadSnapshots } = projectApi(1, {
      api: { threads },
      logs: [],
    } as unknown as Parameters<typeof projectApi>[1]);

    expect(requested).toEqual(expected);
    expect(Object.keys(threadSnapshots ?? {})).toEqual(expected);
  });
});
