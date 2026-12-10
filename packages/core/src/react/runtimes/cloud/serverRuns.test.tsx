// @vitest-environment jsdom

import { renderHook } from "@testing-library/react";
import type { AssistantCloud } from "assistant-cloud";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { ThreadMessage } from "../../../types/message";
import { useScopedAssistantCloudThreadHistoryAdapter } from "./AssistantCloudThreadHistoryAdapter";
import { auiV0Encode } from "./auiV0";
import { cloudRunningThreadsOf, type CloudThread } from "./cloudRunningThreads";
import { createCloudThreadListAdapter } from "./createCloudThreadListAdapter";

// `unstable_serverRuns`: the backend holds the thread's run lease and stores the reply.

const mocks = vi.hoisted(() => {
  const threadListItem = {
    source: "threads",
    getState: () => ({ id: "thread-1", remoteId: "thread-1" }),
    initialize: async () => ({ remoteId: "thread-1", externalId: undefined }),
  };
  return {
    aui: {
      threadListItem,
      threads: {
        item: () => threadListItem,
        getState: () => ({
          mainThreadId: "thread-1",
          threadItems: [{ id: "thread-1", remoteId: "thread-1" }],
        }),
      },
      thread: { getState: () => ({ isEmpty: false, suggestions: [] }) },
      on: () => () => {},
      subscribe: () => () => {},
    } as unknown as import("@assistant-ui/store").AssistantClient,
  };
});

vi.mock("@assistant-ui/store", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@assistant-ui/store")>()),
  useAui: () => mocks.aui,
}));

const message = (
  id: string,
  role: "user" | "assistant",
  text: string,
): ThreadMessage =>
  ({
    id,
    role,
    content: [{ type: "text", text }],
    createdAt: new Date(0),
    ...(role === "assistant"
      ? { status: { type: "complete", reason: "stop" } }
      : { attachments: [] }),
    metadata:
      role === "assistant"
        ? {
            unstable_state: null,
            unstable_annotations: [],
            unstable_data: [],
            steps: [],
            custom: {},
          }
        : { custom: {} },
  }) as ThreadMessage;

type Run = {
  status: "running";
  message_id: string | null;
  parent_id: string | null;
  last_heartbeat_ms_ago: number;
};

const row = (
  id: string,
  parentId: string | null,
  role: "user" | "assistant",
  text: string,
  height: number,
) => ({
  id,
  parent_id: parentId,
  format: "aui/v0",
  content: auiV0Encode(message(id, role, text)),
  height,
  created_at: new Date(0),
  updated_at: new Date(0),
});

/** A cloud whose message list is `rows` (oldest first) with the thread run `run`. */
const makeCloud = (store: {
  rows: ReturnType<typeof row>[];
  run: Run | null;
}) =>
  ({
    threads: {
      messages: {
        list: vi.fn(async () => ({
          messages: store.rows.toReversed().map((r) => ({
            ...r,
            ...(store.run?.message_id === r.id
              ? {
                  run: {
                    status: "running",
                    last_heartbeat_ms_ago: store.run.last_heartbeat_ms_ago,
                  },
                }
              : undefined),
          })),
          run: store.run,
        })),
        create: vi.fn(async () => ({ message_id: "msg_created" })),
        update: vi.fn(async () => undefined),
        delete: vi.fn(async () => undefined),
      },
    },
    events: { track: vi.fn() },
    telemetry: { enabled: false },
    runs: { report: vi.fn(async () => undefined) },
  }) as unknown as AssistantCloud;

const mount = (cloud: AssistantCloud, serverRuns = true) => {
  const cloudRef = { current: cloud };
  // A scope of its own, so tests do not share the thread's id mapping.
  const scopeRef = { current: Symbol("scope") };
  return renderHook(() =>
    useScopedAssistantCloudThreadHistoryAdapter(
      cloudRef,
      scopeRef,
      undefined,
      () => serverRuns,
    ),
  ).result.current;
};

const user = row("msg_u1", null, "user", "hello", 0);
const partial = row("msg_a1", "msg_u1", "assistant", "half", 1);
const freshRun = (messageId: string | null): Run => ({
  status: "running",
  message_id: messageId,
  parent_id: "msg_u1",
  last_heartbeat_ms_ago: 1_000,
});

afterEach(() => {
  vi.useRealTimers();
});

describe("cloud history with unstable_serverRuns", () => {
  it("loads a thread mid-run without the partial reply, to be resumed from the message the run answers", async () => {
    const cloud = makeCloud({ rows: [user, partial], run: freshRun("msg_a1") });
    const loaded = await mount(cloud).load();
    expect(loaded.messages.map((item) => item.message.id)).toEqual(["msg_u1"]);
    expect(loaded.headId).toBe("msg_u1");
    expect(loaded.unstable_resume).toBe(true);
  });

  it("resumes a run that has stored nothing yet", async () => {
    const cloud = makeCloud({ rows: [user], run: freshRun(null) });
    const loaded = await mount(cloud).load();
    expect(loaded.messages).toHaveLength(1);
    expect(loaded.unstable_resume).toBe(true);
  });

  it("shows a run whose backend went quiet as interrupted, and resumes nothing", async () => {
    const cloud = makeCloud({
      rows: [user, partial],
      run: { ...freshRun("msg_a1"), last_heartbeat_ms_ago: 60_000 },
    });
    const loaded = await mount(cloud).load();
    expect(loaded.unstable_resume).toBeUndefined();
    expect(loaded.messages.map((item) => item.message.id)).toEqual([
      "msg_u1",
      "msg_a1",
    ]);
    expect(loaded.messages[1]!.message.status).toMatchObject({
      type: "incomplete",
      error: { code: "run_stale" },
    });
  });

  it("without the option, shows the partial reply as running elsewhere", async () => {
    const cloud = makeCloud({ rows: [user, partial], run: freshRun("msg_a1") });
    const loaded = await mount(cloud, false).load();
    expect(loaded.unstable_resume).toBeUndefined();
    expect(loaded.messages[1]!.message.status).toMatchObject({
      error: { code: "run_in_progress" },
    });
  });

  it("maps a settled reply to the row the run is bound to instead of storing it", async () => {
    const store = {
      rows: [user, partial],
      run: freshRun("msg_a1") as Run | null,
    };
    const cloud = makeCloud(store);
    const history = mount(cloud);
    await history.load();

    await history.append({
      parentId: "msg_u1",
      message: message("local-reply", "assistant", "whole"),
    });
    expect(cloud.threads.messages.create).not.toHaveBeenCalled();
    expect(cloud.threads.messages.update).not.toHaveBeenCalled();

    // The next message chains under the backend's row.
    await history.append({
      parentId: "local-reply",
      message: message("local-u2", "user", "again"),
    });
    expect(cloud.threads.messages.create).toHaveBeenCalledTimes(1);
    expect(
      vi.mocked(cloud.threads.messages.create).mock.calls[0]![1],
    ).toMatchObject({ parent_id: "msg_a1", external_id: "local-u2" });
  });

  it("after the run ended, adopts the newest reply under the parent that it does not show yet", async () => {
    const older = row("msg_a0", "msg_u1", "assistant", "first answer", 1);
    const store = { rows: [user, older], run: null as Run | null };
    const cloud = makeCloud(store);
    const history = mount(cloud);
    // The older reply is on screen; the backend then stores a regenerated one.
    await history.load();
    store.rows.push(row("msg_a2", "msg_u1", "assistant", "second answer", 1));

    await history.append({
      parentId: "msg_u1",
      message: message("local-reply", "assistant", "second answer"),
    });
    expect(cloud.threads.messages.create).not.toHaveBeenCalled();
    await history.append({
      parentId: "local-reply",
      message: message("local-u2", "user", "again"),
    });
    expect(
      vi.mocked(cloud.threads.messages.create).mock.calls[0]![1],
    ).toMatchObject({ parent_id: "msg_a2" });
  });

  it("waits for a run that has not stored its reply yet", async () => {
    vi.useFakeTimers();
    const store = { rows: [user], run: freshRun(null) as Run | null };
    const cloud = makeCloud(store);
    const history = mount(cloud);
    await history.load();

    const appended = history.append({
      parentId: "msg_u1",
      message: message("local-reply", "assistant", "whole"),
    });
    await vi.advanceTimersByTimeAsync(100);
    store.rows.push(partial);
    store.run = null;
    await vi.advanceTimersByTimeAsync(300);
    await appended;
    expect(cloud.threads.messages.create).not.toHaveBeenCalled();
  });

  it("stores the reply itself when the backend stored none", async () => {
    vi.useFakeTimers();
    const cloud = makeCloud({ rows: [user], run: null });
    const history = mount(cloud);
    await history.load();

    const appended = history.append({
      parentId: "msg_u1",
      message: message("local-reply", "assistant", "whole"),
    });
    await vi.advanceTimersByTimeAsync(10_000);
    await appended;
    expect(cloud.threads.messages.create).toHaveBeenCalledTimes(1);
    expect(
      vi.mocked(cloud.threads.messages.create).mock.calls[0]![1],
    ).toMatchObject({ parent_id: "msg_u1", external_id: "local-reply" });
  });

  it("stores the user's messages as before", async () => {
    const cloud = makeCloud({ rows: [], run: null });
    await mount(cloud).append({
      parentId: null,
      message: message("local-u1", "user", "hello"),
    });
    expect(cloud.threads.messages.list).not.toHaveBeenCalled();
    expect(cloud.threads.messages.create).toHaveBeenCalledTimes(1);
  });
});

const thread = (id: string, run: Run | null | undefined): CloudThread => ({
  id,
  title: id,
  last_message_at: new Date(0),
  metadata: null,
  external_id: null,
  project_id: "p",
  created_at: new Date(0),
  updated_at: new Date(0),
  workspace_id: "w",
  is_archived: false,
  ...(run !== undefined ? { run } : undefined),
});

const makeListCloud = (threads: { current: CloudThread[] }) =>
  ({
    threads: {
      list: vi.fn(async () => ({ threads: threads.current })),
      get: vi.fn(async (id: string) => {
        const found = threads.current.find((t) => t.id === id);
        if (!found) throw new Error("not found");
        return found;
      }),
    },
    registerSdk: vi.fn(),
  }) as unknown as AssistantCloud;

describe("cloud running threads", () => {
  const running = freshRun(null);

  it("reports the listed threads whose run lease is fresh", async () => {
    const threads = {
      current: [
        thread("t1", running),
        thread("t2", null),
        thread("t3", { ...running, last_heartbeat_ms_ago: 60_000 }),
      ],
    };
    const adapter = createCloudThreadListAdapter({
      cloud: makeListCloud(threads),
      unstable_serverRuns: true,
    });
    await adapter.list();
    expect([...adapter.unstable_runningThreads!.getSnapshot()]).toEqual(["t1"]);
  });

  it("reports nothing without the option", async () => {
    const threads = { current: [thread("t1", running)] };
    const adapter = createCloudThreadListAdapter({
      cloud: makeListCloud(threads),
    });
    await adapter.list();
    expect(adapter.unstable_runningThreads!.getSnapshot().size).toBe(0);
  });

  it("re-reads the list while subscribed, until the run ends", async () => {
    vi.useFakeTimers();
    const threads = { current: [thread("t1", running)] };
    const cloud = makeListCloud(threads);
    const adapter = createCloudThreadListAdapter({
      cloud,
      unstable_serverRuns: true,
    });
    const store = adapter.unstable_runningThreads!;
    const changed = vi.fn();
    const unsubscribe = store.subscribe(changed);
    await adapter.list();
    expect(store.getSnapshot().has("t1")).toBe(true);
    expect(changed).toHaveBeenCalledTimes(1);

    threads.current = [thread("t1", null)];
    await vi.advanceTimersByTimeAsync(3_000);
    expect(store.getSnapshot().has("t1")).toBe(false);
    expect(changed).toHaveBeenCalledTimes(2);

    // Nothing runs: the list is read at the idle pace, and not at all once nobody listens.
    const reads = vi.mocked(cloud.threads.list).mock.calls.length;
    await vi.advanceTimersByTimeAsync(14_000);
    expect(cloud.threads.list).toHaveBeenCalledTimes(reads);
    await vi.advanceTimersByTimeAsync(1_500);
    expect(cloud.threads.list).toHaveBeenCalledTimes(reads + 1);
    unsubscribe();
    await vi.advanceTimersByTimeAsync(60_000);
    expect(cloud.threads.list).toHaveBeenCalledTimes(reads + 1);
  });

  it("reads a running thread that left the first page by itself", async () => {
    vi.useFakeTimers();
    const threads = { current: [thread("t1", running)] };
    const cloud = makeListCloud(threads);
    const adapter = createCloudThreadListAdapter({
      cloud,
      unstable_serverRuns: true,
    });
    const store = adapter.unstable_runningThreads!;
    const unsubscribe = store.subscribe(() => {});
    await adapter.list();

    vi.mocked(cloud.threads.list).mockResolvedValue({ threads: [] });
    await vi.advanceTimersByTimeAsync(3_000);
    expect(cloud.threads.get).toHaveBeenCalledWith("t1");
    expect(store.getSnapshot().has("t1")).toBe(true);

    threads.current = [thread("t1", null)];
    await vi.advanceTimersByTimeAsync(3_000);
    expect(store.getSnapshot().has("t1")).toBe(false);
    unsubscribe();
  });

  it("does not poll a server that reports no run on its threads", async () => {
    vi.useFakeTimers();
    const threads = { current: [thread("t1", undefined)] };
    const cloud = makeListCloud(threads);
    const adapter = createCloudThreadListAdapter({
      cloud,
      unstable_serverRuns: true,
    });
    const unsubscribe = adapter.unstable_runningThreads!.subscribe(() => {});
    await adapter.list();
    await vi.advanceTimersByTimeAsync(60_000);
    expect(cloud.threads.list).toHaveBeenCalledTimes(2);
    unsubscribe();
  });

  it("stops reporting a thread at once when the run this session followed ends", async () => {
    const threads = {
      current: [thread("thread-1", running), thread("t2", running)],
    };
    const cloud = makeListCloud(threads);
    const adapter = createCloudThreadListAdapter({
      cloud,
      unstable_serverRuns: true,
    });
    await adapter.list();
    const history = mount(cloud);
    const changed = vi.fn();
    const unsubscribe = adapter.unstable_runningThreads!.subscribe(changed);

    // What the run tracker calls when the run it follows ends.
    (
      history as unknown as { noteServerRun(isRunning: boolean): void }
    ).noteServerRun(false);
    expect([...adapter.unstable_runningThreads!.getSnapshot()]).toEqual(["t2"]);
    expect(changed).toHaveBeenCalledTimes(1);
    unsubscribe();
  });

  it("reads the list soon after a run starts in this session", async () => {
    vi.useFakeTimers();
    const threads = { current: [thread("t1", null)] };
    const cloud = makeListCloud(threads);
    createCloudThreadListAdapter({ cloud, unstable_serverRuns: true });
    const store = cloudRunningThreadsOf(cloud);
    const unsubscribe = store.subscribe(() => {});
    threads.current = [thread("t1", running)];
    store.poke();
    await vi.advanceTimersByTimeAsync(3_000);
    expect(store.getSnapshot().has("t1")).toBe(true);
    unsubscribe();
  });
});
