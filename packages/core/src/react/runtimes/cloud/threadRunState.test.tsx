// @vitest-environment jsdom

import { act, render, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { useAui, useAuiState, type AssistantClient } from "@assistant-ui/store";
import type { AssistantCloud, CloudMessage } from "assistant-cloud";
import { AssistantRuntimeProvider } from "../../AssistantRuntimeProvider";
import type { AssistantRuntime } from "../../../runtime/api/assistant-runtime";
import {
  actSettled,
  deferred,
} from "../../../tests/remote-thread-list-test-helpers";
import { useLocalRuntime } from "../useLocalRuntime";
import { useRemoteThreadListRuntime } from "../useRemoteThreadListRuntime";
import { useCloudThreadListAdapter } from "./useCloudThreadListAdapter";
import { RUN_STATE_PAGE_SIZE } from "./AssistantCloudThreadHistoryAdapter";

type ThreadRun = {
  status: "running";
  message_id: string | null;
  parent_id: string | null;
  last_heartbeat_ms_ago: number;
};

const at = new Date(0);
const userRow: CloudMessage = {
  id: "msg_1",
  parent_id: null,
  height: 0,
  created_at: at,
  updated_at: at,
  format: "aui/v0",
  content: { role: "user", content: [{ type: "text", text: "hello" }] },
};
const threadRun = (last_heartbeat_ms_ago: number): ThreadRun => ({
  status: "running",
  message_id: null,
  parent_id: "msg_1",
  last_heartbeat_ms_ago,
});

const makeCloud = (stored: CloudMessage[], run: ThreadRun | null) =>
  ({
    threads: {
      list: vi.fn().mockResolvedValue({
        threads: [
          {
            id: "remote-1",
            title: "t",
            is_archived: false,
            external_id: null,
            metadata: null,
            created_at: at,
            updated_at: at,
            last_message_at: at,
          },
        ],
      }),
      create: vi.fn(async () => ({ thread_id: "remote-1" })),
      update: vi.fn().mockResolvedValue(undefined),
      delete: vi.fn().mockResolvedValue(undefined),
      get: vi.fn(),
      messages: {
        list: vi.fn().mockResolvedValue({ messages: stored, run }),
        create: vi.fn(),
        update: vi.fn().mockResolvedValue(undefined),
      },
      runs: {
        heartbeat: vi.fn(),
        end: vi.fn().mockResolvedValue(undefined),
      },
    },
    events: { track: vi.fn() },
    telemetry: { enabled: false },
    runs: { report: vi.fn().mockResolvedValue(undefined) },
    registerSdk: vi.fn(),
  }) as unknown as AssistantCloud;

const renderRuntime = async (
  cloud: AssistantCloud,
  options: { staleAfter?: number } = {},
) => {
  let runtime!: AssistantRuntime;
  let aui!: AssistantClient;
  const hooks: { runState?: "in-progress" | "interrupted" | undefined } = {};
  const Capture = () => {
    aui = useAui();
    hooks.runState = useAuiState((s) => s.thread.runState);
    return null;
  };
  const Harness = () => {
    const adapter = useCloudThreadListAdapter({ cloud, ...options });
    runtime = useRemoteThreadListRuntime({
      adapter,
      runtimeHook: function RuntimeHook() {
        return useLocalRuntime({ run: () => deferred<never>().promise });
      },
    });
    return (
      <AssistantRuntimeProvider runtime={runtime}>
        <Capture />
      </AssistantRuntimeProvider>
    );
  };
  const view = render(<Harness />);
  await actSettled(() => aui.threads.getLoadThreadsPromise());
  await actSettled(() => runtime.threads.switchToThread("remote-1"));
  return { hooks, unmount: view.unmount, getAui: () => aui };
};

afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
});

describe("thread run state before the reply is stored", () => {
  it("shows a thread whose fresh lease from another tab answers the last message as in progress", async () => {
    const { hooks, getAui } = await renderRuntime(
      makeCloud([userRow], threadRun(2_000)),
    );
    await waitFor(() => expect(hooks.runState).toBe("in-progress"));
    expect(getAui().thread.getState().messages).toHaveLength(1);
  });

  it("turns a quiet lease into interrupted once it crosses staleAfter", async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    const { hooks } = await renderRuntime(makeCloud([userRow], threadRun(0)), {
      staleAfter: 1_000,
    });
    await waitFor(() => expect(hooks.runState).toBe("in-progress"));
    // staleAfter plus the 500 ms margin, before the 2 s poll reads a fresh beat.
    await act(async () => {
      await vi.advanceTimersByTimeAsync(1_500);
    });
    await waitFor(() => expect(hooks.runState).toBe("interrupted"));
  });

  it.each([
    ["a stale lease", threadRun(60_000)],
    ["no lease", null],
  ])(
    "shows a thread ending with the user's message and %s as interrupted",
    async (_label, run) => {
      const { hooks } = await renderRuntime(makeCloud([userRow], run));
      await waitFor(() => expect(hooks.runState).toBe("interrupted"));
    },
  );

  it("refreshes an expired lease even if its short read fails", async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    const cloud = makeCloud([userRow], threadRun(0));
    const { hooks } = await renderRuntime(cloud, { staleAfter: 3_000 });
    await waitFor(() => expect(hooks.runState).toBe("in-progress"));
    const list = vi.mocked(cloud.threads.messages.list);
    list.mockRejectedValueOnce(new Error("offline"));
    await act(async () => {
      await vi.advanceTimersByTimeAsync(3_500);
    });
    expect(hooks.runState).toBe("in-progress");
  });

  it("can rediscover a live lease after leaving its branch during a short read", async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    const other = { ...userRow, id: "other" };
    const cloud = makeCloud([userRow, other], threadRun(0));
    const { hooks, getAui } = await renderRuntime(cloud, { staleAfter: 3_000 });
    await waitFor(() => expect(hooks.runState).toBe("in-progress"));
    const next = deferred<{ messages: CloudMessage[]; run: ThreadRun }>();
    vi.mocked(cloud.threads.messages.list).mockReturnValueOnce(next.promise);
    await act(async () => {
      await vi.advanceTimersByTimeAsync(3_500);
    });
    const select = (branchId: string) =>
      act(async () =>
        getAui().thread.__internal_getRuntime!()
          .getMessageByIndex(0)
          .switchToBranch({ branchId }),
      );
    await select("other");
    expect(getAui().thread.getState().messages[0]?.id).toBe("other");
    await act(async () =>
      next.resolve({ messages: [userRow, other], run: threadRun(0) }),
    );
    await select("msg_1");
    expect(hooks.runState).toBe("in-progress");
  });

  it("reads a thread another tab is answering with short reads, and reads it whole once the reply is stored", async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    const cloud = makeCloud([userRow], threadRun(0));
    const list = vi.mocked(cloud.threads.messages.list);
    const { hooks, getAui } = await renderRuntime(cloud, { staleAfter: 3_000 });
    await waitFor(() => expect(hooks.runState).toBe("in-progress"));
    const fullReads = () =>
      list.mock.calls.filter(
        ([, query]) => query?.limit !== RUN_STATE_PAGE_SIZE,
      ).length;
    const loads = fullReads();

    // Each poll comes 500 ms after the lease would turn stale: staleAfter plus the margin.
    await act(async () => {
      await vi.advanceTimersByTimeAsync(3_500);
    });
    await waitFor(() =>
      expect(
        list.mock.calls.some(
          ([, query]) => query?.limit === RUN_STATE_PAGE_SIZE,
        ),
      ).toBe(true),
    );
    expect(fullReads()).toBe(loads);
    expect(hooks.runState).toBe("in-progress");

    const reply: CloudMessage = {
      id: "msg_2",
      parent_id: "msg_1",
      height: 1,
      created_at: at,
      updated_at: at,
      format: "aui/v0",
      content: {
        role: "assistant",
        content: [{ type: "text", text: "answer" }],
        status: { type: "complete", reason: "stop" },
      },
    };
    list.mockResolvedValue({ messages: [reply, userRow], run: null });
    await act(async () => {
      await vi.advanceTimersByTimeAsync(3_500);
    });
    await waitFor(() =>
      expect(getAui().thread.getState().messages).toHaveLength(2),
    );
    expect(fullReads()).toBeGreaterThan(loads);
    expect(hooks.runState).toBeUndefined();
  });

  it.each(["first", "second"] as const)(
    "keeps one provider's run state when the %s provider on the same thread unmounts",
    async (which) => {
      const first = await renderRuntime(makeCloud([userRow], threadRun(2_000)));
      const second = await renderRuntime(
        makeCloud([userRow], threadRun(2_000)),
      );
      await waitFor(() => expect(first.hooks.runState).toBe("in-progress"));
      await waitFor(() => expect(second.hooks.runState).toBe("in-progress"));

      const [gone, kept] =
        which === "first" ? [first, second] : [second, first];
      gone.unmount();
      await new Promise((resolve) => setTimeout(resolve, 50));
      expect(kept.hooks.runState).toBe("in-progress");
    },
  );
});
