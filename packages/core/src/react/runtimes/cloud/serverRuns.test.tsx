// @vitest-environment jsdom

import { renderHook } from "@testing-library/react";
import type { AssistantCloud } from "assistant-cloud";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { ThreadMessage } from "../../../types/message";
import {
  type CloudServerRuns,
  useScopedAssistantCloudThreadHistoryAdapter,
} from "./AssistantCloudThreadHistoryAdapter";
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
  telemetry?: boolean;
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
    telemetry: { enabled: store.telemetry ?? false },
    runs: { report: vi.fn(async () => undefined) },
  }) as unknown as AssistantCloud;

const mount = (cloud: AssistantCloud, serverRuns: CloudServerRuns = true) => {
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

  it("does not resume a run that aged past staleAfter while load paged through older messages", async () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-12-10T00:00:00Z"));
    const cloud = makeCloud({ rows: [user, partial], run: null });
    vi.mocked(cloud.threads.messages.list).mockImplementation((async (
      _threadId: string,
      query?: { after?: string },
    ) => {
      if (!query?.after) {
        return {
          messages: [
            {
              ...partial,
              run: { status: "running", last_heartbeat_ms_ago: 20_000 },
            },
          ],
          run: {
            status: "running",
            message_id: "msg_a1",
            parent_id: "msg_u1",
            last_heartbeat_ms_ago: 20_000,
          },
          has_more: true,
          next_cursor: "page-2",
        };
      }
      await new Promise((resolve) => setTimeout(resolve, 15_000));
      return { messages: [user], run: null, has_more: false };
    }) as typeof cloud.threads.messages.list);

    const loadPromise = mount(cloud).load();
    await vi.advanceTimersByTimeAsync(15_000);
    const loaded = await loadPromise;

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

  it("resumes a multi-page load when the run is still fresh after later pages finish", async () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-12-10T00:00:00Z"));
    const cloud = makeCloud({ rows: [user, partial], run: null });
    vi.mocked(cloud.threads.messages.list).mockImplementation((async (
      _threadId: string,
      query?: { after?: string },
    ) => {
      if (!query?.after) {
        return {
          messages: [
            {
              ...partial,
              run: { status: "running", last_heartbeat_ms_ago: 10_000 },
            },
          ],
          run: {
            status: "running",
            message_id: "msg_a1",
            parent_id: "msg_u1",
            last_heartbeat_ms_ago: 10_000,
          },
          has_more: true,
          next_cursor: "page-2",
        };
      }
      await new Promise((resolve) => setTimeout(resolve, 5_000));
      return { messages: [user], run: null, has_more: false };
    }) as typeof cloud.threads.messages.list);

    const loadPromise = mount(cloud).load();
    await vi.advanceTimersByTimeAsync(5_000);
    const loaded = await loadPromise;

    expect(loaded.unstable_resume).toBe(true);
    expect(loaded.headId).toBe("msg_u1");
    expect(loaded.messages.map((item) => item.message.id)).toEqual(["msg_u1"]);
  });

  it("marks a formatted row run as stale when load paged past staleAfter", async () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-12-10T00:00:00Z"));
    const cloud = makeCloud({ rows: [user, partial], run: null });
    vi.mocked(cloud.threads.messages.list).mockImplementation((async (
      _threadId: string,
      query?: { after?: string },
    ) => {
      if (!query?.after) {
        return {
          messages: [
            {
              ...partial,
              run: { status: "running", last_heartbeat_ms_ago: 20_000 },
            },
          ],
          run: {
            status: "running",
            message_id: "msg_a1",
            parent_id: "msg_u1",
            last_heartbeat_ms_ago: 20_000,
          },
          has_more: true,
          next_cursor: "page-2",
        };
      }
      await new Promise((resolve) => setTimeout(resolve, 15_000));
      return { messages: [user], run: null, has_more: false };
    }) as typeof cloud.threads.messages.list);

    const formatted = mount(cloud).withFormat!<
      { id: string },
      Record<string, unknown>
    >({
      format: "aui/v0",
      encode: (item) => item.message,
      decode: (storedRow) => ({
        parentId: storedRow.parent_id,
        message: { id: storedRow.id },
      }),
      getId: (m) => m.id,
    });
    const loadPromise = formatted.load();
    await vi.advanceTimersByTimeAsync(15_000);
    const loaded = await loadPromise;

    expect(loaded.headId).toBeUndefined();
    expect(loaded.messages).toHaveLength(2);
    expect(loaded.messages[1]!.unstable_status).toMatchObject({
      type: "incomplete",
      error: { code: "run_stale" },
    });
  });

  it("does not double-count paging time when the running row arrives on a later page", async () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-12-10T00:00:00Z"));
    const cloud = makeCloud({ rows: [user, partial], run: null });
    vi.mocked(cloud.threads.messages.list).mockImplementation((async (
      _threadId: string,
      query?: { after?: string },
    ) => {
      if (!query?.after) {
        return {
          messages: [],
          run: {
            status: "running",
            message_id: "msg_a1",
            parent_id: "msg_u1",
            last_heartbeat_ms_ago: 5_000,
          },
          has_more: true,
          next_cursor: "page-2",
        };
      }
      await new Promise((resolve) => setTimeout(resolve, 15_000));
      return {
        messages: [
          {
            ...partial,
            run: { status: "running", last_heartbeat_ms_ago: 20_000 },
          },
          user,
        ],
        run: null,
        has_more: false,
      };
    }) as typeof cloud.threads.messages.list);

    const formatted = mount(cloud).withFormat!<
      { id: string },
      Record<string, unknown>
    >({
      format: "aui/v0",
      encode: (item) => item.message,
      decode: (storedRow) => ({
        parentId: storedRow.parent_id,
        message: { id: storedRow.id },
      }),
      getId: (m) => m.id,
    });
    const loadPromise = formatted.load();
    await vi.advanceTimersByTimeAsync(15_000);
    const loaded = await loadPromise;

    expect(loaded.headId).toBe("msg_a1");
    expect(loaded.messages[1]!.unstable_status).toMatchObject({
      type: "incomplete",
      error: { code: "run_in_progress", stale_in_ms: 10_000 },
    });
  });

  const replyId = (m: ThreadMessage) =>
    (m.metadata.custom as { wireId?: string }).wireId;
  const reply = (status?: ThreadMessage["status"]) =>
    ({
      ...message("local-reply", "assistant", "whole"),
      ...(status ? { status } : undefined),
      metadata: {
        ...message("local-reply", "assistant", "whole").metadata,
        custom: { wireId: "wire-1" },
      },
    }) as ThreadMessage;
  const stored = (text: string, running: boolean) =>
    ({
      ...row("msg_a1", "msg_u1", "assistant", text, 1),
      external_id: "wire-1",
      content: {
        ...auiV0Encode(message("msg_a1", "assistant", text)),
        ...(running ? { status: { type: "running" } } : undefined),
      },
    }) as ReturnType<typeof row>;

  it("takes the row the backend settled under the reply's id, and stores nothing", async () => {
    const cloud = makeCloud({
      rows: [user, stored("whole", false)],
      run: null,
    });
    const history = mount(cloud, { replyId });
    await history.load();

    await history.append({ parentId: "msg_u1", message: reply() });
    expect(cloud.threads.messages.create).not.toHaveBeenCalled();

    // The next message chains under the backend's row.
    await history.append({
      parentId: "local-reply",
      message: message("local-u2", "user", "again"),
    });
    expect(
      vi.mocked(cloud.threads.messages.create).mock.calls[0]![1],
    ).toMatchObject({ parent_id: "msg_a1", external_id: "local-u2" });
  });

  it("stores the whole reply over a row the backend left running", async () => {
    // The backend's last write failed: its row is truncated and still reads as running.
    const cloud = makeCloud({ rows: [user, stored("half", true)], run: null });
    const history = mount(cloud, { replyId });
    await history.load();

    await history.append({ parentId: "msg_u1", message: reply() });
    expect(cloud.threads.messages.create).toHaveBeenCalledTimes(1);
    expect(
      vi.mocked(cloud.threads.messages.create).mock.calls[0]![1],
    ).toMatchObject({
      parent_id: "msg_u1",
      external_id: "wire-1",
      content: { content: [{ type: "text", text: "whole" }] },
    });
  });

  it("leaves a row the backend still writes alone when this session saw less of the run", async () => {
    const cloud = makeCloud({
      rows: [user, stored("half", true)],
      run: freshRun("msg_a1"),
    });
    const history = mount(cloud, { replyId });
    await history.load();
    // The connection was cut: the tab's reply is incomplete, the run goes on.
    await history.append({
      parentId: "msg_u1",
      message: reply({ type: "incomplete", reason: "error" }),
    });
    expect(cloud.threads.messages.create).not.toHaveBeenCalled();
  });

  it("stores a complete reply over a running row even while its lease is fresh", async () => {
    // The run is over, so the backend's row should be settled: its final write is failing.
    const cloud = makeCloud({
      rows: [user, stored("half", true)],
      run: freshRun("msg_a1"),
    });
    const history = mount(cloud, { replyId });
    await history.load();
    await history.append({ parentId: "msg_u1", message: reply() });
    expect(cloud.threads.messages.create).toHaveBeenCalledTimes(1);
  });

  it("stores a reply the backend stored nothing of under the id the backend would use", async () => {
    const cloud = makeCloud({ rows: [user], run: null });
    const history = mount(cloud, { replyId });
    await history.load();

    await history.append({ parentId: "msg_u1", message: reply() });
    // Cloud keeps one row per external id, so a late write of the backend lands on this row.
    expect(
      vi.mocked(cloud.threads.messages.create).mock.calls[0]![1],
    ).toMatchObject({ parent_id: "msg_u1", external_id: "wire-1" });
  });

  it("stores the reply when the read of the stored rows fails", async () => {
    const cloud = makeCloud({ rows: [user], run: null });
    const history = mount(cloud, { replyId });
    await history.load();
    vi.mocked(cloud.threads.messages.list).mockRejectedValueOnce(
      new Error("unavailable"),
    );
    await history.append({ parentId: "msg_u1", message: reply() });
    expect(
      vi.mocked(cloud.threads.messages.create).mock.calls[0]![1],
    ).toMatchObject({ external_id: "wire-1" });
  });

  it("reports no run for a reply it stores, which the backend reports", async () => {
    // The backend's last write failed, so this tab stores the reply; without the option it would report the run.
    const withoutServerRuns = makeCloud({
      rows: [user, stored("half", true)],
      run: null,
      telemetry: true,
    });
    const plain = mount(withoutServerRuns, false);
    await plain.load();
    await plain.append({ parentId: "msg_u1", message: reply() });
    await vi.waitFor(() =>
      expect(withoutServerRuns.runs.report).toHaveBeenCalledTimes(1),
    );

    const cloud = makeCloud({
      rows: [user, stored("half", true)],
      run: null,
      telemetry: true,
    });
    const history = mount(cloud, { replyId });
    await history.load();
    await history.append({ parentId: "msg_u1", message: reply() });
    expect(cloud.threads.messages.create).toHaveBeenCalledTimes(1);
    await new Promise((resolve) => setTimeout(resolve, 20));
    expect(cloud.runs.report).not.toHaveBeenCalled();
  });

  it("uses the message's own id without a replyId", async () => {
    const cloud = makeCloud({ rows: [user], run: null });
    const history = mount(cloud);
    await history.load();
    await history.append({ parentId: "msg_u1", message: reply() });
    expect(
      vi.mocked(cloud.threads.messages.create).mock.calls[0]![1],
    ).toMatchObject({ external_id: "local-reply" });
  });

  it("leaves a reply that is still running to the backend", async () => {
    const cloud = makeCloud({ rows: [user], run: freshRun(null) });
    const history = mount(cloud, { replyId });
    await history.append({
      parentId: "msg_u1",
      message: reply({ type: "running" }),
    });
    expect(cloud.threads.messages.list).not.toHaveBeenCalled();
    expect(cloud.threads.messages.create).not.toHaveBeenCalled();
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

  it("keeps a thread that missed one beat as running when the server reports its interval", async () => {
    const quiet = { ...running, last_heartbeat_ms_ago: 35_000 };
    const threads = {
      current: [
        thread("t1", { ...quiet, heartbeat_interval_ms: 20_000 } as Run),
        thread("t2", quiet),
      ],
    };
    const adapter = createCloudThreadListAdapter({
      cloud: makeListCloud(threads),
      unstable_serverRuns: true,
    });
    await adapter.list();
    expect([...adapter.unstable_runningThreads!.getSnapshot()]).toEqual(["t1"]);
  });

  it("stays on when another adapter without the option is built on the same cloud", async () => {
    const threads = { current: [thread("t1", running)] };
    const cloud = makeListCloud(threads);
    const adapter = createCloudThreadListAdapter({
      cloud,
      unstable_serverRuns: true,
    });
    createCloudThreadListAdapter({ cloud });
    await adapter.list();
    expect(adapter.unstable_runningThreads!.getSnapshot().has("t1")).toBe(true);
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
