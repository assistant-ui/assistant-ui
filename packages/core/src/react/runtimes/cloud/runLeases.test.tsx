// @vitest-environment jsdom

import { act, render, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { useAui, type AssistantClient } from "@assistant-ui/store";
import {
  CloudAPIError,
  type AssistantCloud,
  type CloudMessage,
} from "assistant-cloud";
import { AssistantRuntimeProvider } from "../../AssistantRuntimeProvider";
import type { AssistantRuntime } from "../../../runtime/api/assistant-runtime";
import {
  actSettled,
  deferred,
} from "../../../tests/remote-thread-list-test-helpers";
import { useLocalRuntime } from "../useLocalRuntime";
import { useRemoteThreadListRuntime } from "../useRemoteThreadListRuntime";
import { useCloudThreadListAdapter } from "./useCloudThreadListAdapter";
import { actionBarResumeDisabled } from "../../../store/primitive-predicates";
import { getMessageRunState } from "../../../runtime/utils/run-state";
import { ExportedMessageRepository } from "../../../runtime/utils/message-repository";
import type { MessageStatus } from "../../../types/message";
import { threadRuntimeCoreOf } from "../../../runtime/api/thread-runtime";
import { MessageByIndexProvider } from "../../providers/MessageByIndexProvider";
import { useActionBarRefreshRun } from "../../primitive-hooks/useActionBarRefreshRun";
import { useActionBarResume } from "../../primitive-hooks/useActionBarResume";
import { useAuiState } from "@assistant-ui/store";
import {
  AssistantCloudThreadHistoryAdapter,
  RUN_STATE_PAGE_SIZE,
} from "./AssistantCloudThreadHistoryAdapter";
import { useThreadResume } from "../../primitive-hooks/useThreadResume";

type RunResult = { content: { type: "text"; text: string }[] };

type ThreadRun = {
  status: "running";
  message_id: string | null;
  parent_id: string | null;
  last_heartbeat_ms_ago: number;
};

const lease = {
  lease_id: "lease_1",
  heartbeat_interval_ms: 20_000,
};

const makeCloud = (
  stored: CloudMessage[] = [],
  threadRun?: ThreadRun | null,
) => {
  let created = 0;
  const create = vi.fn(
    async (_threadId: string, body: { open_run?: true }) => ({
      message_id: `msg_${++created}`,
      ...(body.open_run ? { run: lease } : undefined),
    }),
  );
  const cloud = {
    threads: {
      list: vi.fn().mockResolvedValue({
        threads: stored.length
          ? [
              {
                id: "remote-1",
                title: "t",
                is_archived: false,
                external_id: null,
                metadata: null,
                created_at: new Date(0),
                updated_at: new Date(0),
                last_message_at: new Date(0),
              },
            ]
          : [],
      }),
      create: vi.fn(async () => ({ thread_id: "remote-1" })),
      update: vi.fn().mockResolvedValue(undefined),
      delete: vi.fn().mockResolvedValue(undefined),
      get: vi.fn(),
      messages: {
        list: vi.fn().mockResolvedValue({
          messages: stored,
          ...(threadRun !== undefined ? { run: threadRun } : undefined),
        }),
        create,
        update: vi.fn().mockResolvedValue(undefined),
        delete: vi.fn().mockResolvedValue(undefined),
      },
      runs: {
        open: vi.fn().mockResolvedValue(lease),
        heartbeat: vi.fn().mockResolvedValue({
          heartbeat_interval_ms: 20_000,
        }),
        end: vi.fn().mockResolvedValue(undefined),
      },
    },
    events: { track: vi.fn() },
    telemetry: { enabled: false },
    runs: { report: vi.fn().mockResolvedValue(undefined) },
    registerSdk: vi.fn(),
  } as unknown as AssistantCloud;
  return {
    cloud,
    messages: vi.mocked(cloud.threads.messages),
    threadRuns: vi.mocked(cloud.threads.runs),
  };
};

type StreamStep = { content: { type: "text"; text: string }[] };

const renderRuntime = async (
  cloud: AssistantCloud,
  options: {
    staleAfter?: number;
    stream?: () => AsyncGenerator<StreamStep, void>;
  } = {},
) => {
  const { stream, ...cloudOptions } = options;
  const runs: ReturnType<typeof deferred<RunResult>>[] = [];
  let runtime!: AssistantRuntime;
  let aui!: AssistantClient;
  const resume: {
    current: ReturnType<typeof useActionBarResume> | undefined;
  } = { current: undefined };
  const hooks: {
    refreshRun?: ReturnType<typeof useActionBarRefreshRun>;
    runState?: "in-progress" | "interrupted" | undefined;
    resume?: ReturnType<typeof useThreadResume>;
  } = {};
  const Capture = () => {
    aui = useAui();
    hooks.runState = useAuiState((s) => s.thread.runState);
    hooks.resume = useThreadResume();
    return null;
  };
  const CaptureResume = () => {
    hooks.refreshRun = useActionBarRefreshRun();
    resume.current = useActionBarResume();
    return null;
  };
  const ReplyResume = () => {
    const hasReply = useAuiState((s) => s.thread.messages.length >= 2);
    return hasReply ? (
      <MessageByIndexProvider index={1}>
        <CaptureResume />
      </MessageByIndexProvider>
    ) : null;
  };
  const Harness = () => {
    const adapter = useCloudThreadListAdapter({ cloud, ...cloudOptions });
    runtime = useRemoteThreadListRuntime({
      adapter,
      runtimeHook: function RuntimeHook() {
        return useLocalRuntime(
          stream
            ? { run: stream }
            : {
                run: () => {
                  const run = deferred<RunResult>();
                  runs.push(run);
                  return run.promise;
                },
              },
        );
      },
    });
    return (
      <AssistantRuntimeProvider runtime={runtime}>
        <Capture />
        <ReplyResume />
      </AssistantRuntimeProvider>
    );
  };
  const view = render(<Harness />);
  await actSettled(() => aui.threads.getLoadThreadsPromise());
  return {
    runs,
    hooks,
    unmount: view.unmount,
    getRuntime: () => runtime,
    getAui: () => aui,
    getResume: () => resume.current,
  };
};

const createCalls = (messages: ReturnType<typeof makeCloud>["messages"]) =>
  messages.create.mock.calls.map(([, body]) => body);

afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
});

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
const replyRow = (
  content: { type: "text"; text: string }[],
  run?: CloudMessage["run"],
): CloudMessage => ({
  id: "msg_2",
  parent_id: "msg_1",
  height: 1,
  created_at: at,
  updated_at: at,
  format: "aui/v0",
  content: {
    role: "assistant",
    content,
    status: { type: "incomplete", reason: "cancelled" },
  },
  ...(run ? { run } : undefined),
});
const threadRun = (
  last_heartbeat_ms_ago: number,
  message_id: string | null = null,
): ThreadRun => ({
  status: "running",
  message_id,
  parent_id: "msg_1",
  last_heartbeat_ms_ago,
});

describe("cloud run leases", () => {
  it("opens the thread's lease at run start without storing a reply; the settled write stores it as the holder and ends the lease", async () => {
    const { cloud, messages, threadRuns } = makeCloud();
    const { runs, getAui } = await renderRuntime(cloud);

    await act(async () => {
      getAui().thread.append("hello");
    });
    await waitFor(() => expect(runs).toHaveLength(1));
    await waitFor(() =>
      expect(threadRuns.open).toHaveBeenCalledWith("remote-1", {
        parent_id: "msg_1",
      }),
    );
    expect(createCalls(messages).map((body) => body.content.role)).toEqual([
      "user",
    ]);

    await act(async () => {
      runs[0]!.resolve({ content: [{ type: "text", text: "hi" }] });
    });
    await waitFor(() =>
      expect(threadRuns.end).toHaveBeenCalledWith("remote-1", "lease_1", {
        reason: "done",
      }),
    );
    const reply = createCalls(messages)[1]!;
    expect(reply).toMatchObject({
      parent_id: "msg_1",
      lease_id: "lease_1",
      content: { role: "assistant", content: [{ type: "text", text: "hi" }] },
    });
    expect(reply.open_run).toBeUndefined();
    expect(createCalls(messages)).toHaveLength(2);
    expect(messages.update).not.toHaveBeenCalled();
  });

  it("stores the reply on the first checkpoint that has content and updates it on the next", async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    const { cloud, messages, threadRuns } = makeCloud();
    const gates = [deferred<void>(), deferred<void>(), deferred<void>()];
    const { getAui } = await renderRuntime(cloud, {
      async *stream() {
        await gates[0]!.promise;
        yield { content: [{ type: "text", text: "Step one" }] };
        await gates[1]!.promise;
        yield { content: [{ type: "text", text: "Step one, two" }] };
        await gates[2]!.promise;
      },
    });
    await act(async () => {
      getAui().thread.append("hello");
    });
    await waitFor(() => expect(threadRuns.open).toHaveBeenCalled());

    // Empty so far: the checkpoint stores nothing.
    await act(async () => {
      await vi.advanceTimersByTimeAsync(20_000);
    });
    expect(createCalls(messages)).toHaveLength(1);

    await act(async () => {
      gates[0]!.resolve();
      await vi.advanceTimersByTimeAsync(20_000);
    });
    await waitFor(() => expect(createCalls(messages)).toHaveLength(2));
    expect(createCalls(messages)[1]).toMatchObject({
      parent_id: "msg_1",
      lease_id: "lease_1",
      content: { content: [{ type: "text", text: "Step one" }] },
    });

    await act(async () => {
      gates[1]!.resolve();
      await vi.advanceTimersByTimeAsync(20_000);
    });
    await waitFor(() =>
      expect(messages.update).toHaveBeenCalledWith("remote-1", "msg_2", {
        content: expect.objectContaining({
          content: [{ type: "text", text: "Step one, two" }],
        }),
        lease_id: "lease_1",
      }),
    );
    expect(threadRuns.end).not.toHaveBeenCalled();

    await act(async () => {
      gates[2]!.resolve();
    });
    await waitFor(() =>
      expect(threadRuns.end).toHaveBeenCalledWith("remote-1", "lease_1", {
        reason: "done",
      }),
    );
    expect(createCalls(messages)).toHaveLength(2);
  });

  it("stores a running reply first seen with content on the first checkpoint", async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    const { cloud, messages, threadRuns } = makeCloud();
    const { getAui, getRuntime } = await renderRuntime(cloud);
    await act(async () => {
      getAui().thread.append({
        role: "user",
        content: [{ type: "text", text: "hello" }],
        startRun: false,
      });
    });
    await waitFor(() => expect(createCalls(messages)).toHaveLength(1));
    const user = getAui().thread.getState().messages[0]!;

    // A run joined mid-stream: its reply arrives already running, with content.
    await act(async () => {
      getRuntime().thread.import({
        headId: "joined",
        messages: [
          { parentId: null, message: user },
          {
            parentId: user.id,
            message: {
              id: "joined",
              role: "assistant",
              createdAt: new Date(),
              content: [{ type: "text", text: "Joined" }],
              status: { type: "running" },
              metadata: {
                unstable_state: null,
                unstable_annotations: [],
                unstable_data: [],
                steps: [],
                custom: {},
              },
            },
          },
        ],
      });
    });
    await waitFor(() => expect(threadRuns.open).toHaveBeenCalled());
    expect(createCalls(messages)).toHaveLength(1);

    await act(async () => {
      await vi.advanceTimersByTimeAsync(20_000);
    });
    await waitFor(() => expect(createCalls(messages)).toHaveLength(2));
    expect(createCalls(messages)[1]).toMatchObject({
      parent_id: "msg_1",
      lease_id: "lease_1",
      content: { content: [{ type: "text", text: "Joined" }] },
    });
  });

  it("leaves no message when the run dies before its first write", async () => {
    const { cloud, messages, threadRuns } = makeCloud();
    const { runs, getAui, unmount } = await renderRuntime(cloud);
    await act(async () => {
      getAui().thread.append("hello");
    });
    await waitFor(() => expect(runs).toHaveLength(1));
    await waitFor(() => expect(threadRuns.open).toHaveBeenCalled());

    // The tab goes away mid-run.
    unmount();
    await new Promise((resolve) => setTimeout(resolve, 50));
    expect(createCalls(messages).map((body) => body.content.role)).toEqual([
      "user",
    ]);
    expect(messages.update).not.toHaveBeenCalled();
    expect(threadRuns.end).not.toHaveBeenCalled();
  });

  it("ends the lease when the running reply is deleted before its first write", async () => {
    const { cloud, messages, threadRuns } = makeCloud();
    const { runs, getAui, getRuntime } = await renderRuntime(cloud);
    await act(async () => {
      getAui().thread.append("hello");
    });
    await waitFor(() => expect(runs).toHaveLength(1));
    await waitFor(() => expect(threadRuns.open).toHaveBeenCalled());

    const reply = getAui().thread.getState().messages[1]!;
    await act(async () => getRuntime().thread.deleteMessage(reply.id));
    await waitFor(() =>
      expect(threadRuns.end).toHaveBeenCalledWith("remote-1", "lease_1", {
        reason: "cancelled",
      }),
    );
    expect(createCalls(messages).map((body) => body.content.role)).toEqual([
      "user",
    ]);
  });

  it("stores the reply of a run a newer run superseded, without beating, ending or opening a run", async () => {
    const { cloud, messages, threadRuns } = makeCloud();
    vi.spyOn(console, "warn").mockImplementation(() => {});
    threadRuns.open.mockResolvedValue({ ...lease, heartbeat_interval_ms: 10 });
    threadRuns.heartbeat.mockRejectedValue(
      new CloudAPIError("ended", 409, "run_ended"),
    );
    const { runs, getAui } = await renderRuntime(cloud);

    await act(async () => {
      getAui().thread.append("hello");
    });
    await waitFor(() => expect(runs).toHaveLength(1));
    await waitFor(() => expect(threadRuns.heartbeat).toHaveBeenCalled());

    await act(async () => {
      runs[0]!.resolve({ content: [{ type: "text", text: "hi" }] });
    });
    await waitFor(() =>
      expect(getAui().thread.getState().isRunning).toBe(false),
    );
    await act(async () => {
      await new Promise((resolve) => setTimeout(resolve, 50));
    });
    const creates = createCalls(messages);
    expect(creates).toHaveLength(2);
    expect(creates[1]).toMatchObject({
      lease_id: "lease_1",
      content: { role: "assistant", content: [{ type: "text", text: "hi" }] },
    });
    expect(threadRuns.end).not.toHaveBeenCalled();
    expect(threadRuns.open).toHaveBeenCalledTimes(1);
    expect(threadRuns.heartbeat).toHaveBeenCalledTimes(1);
  });

  it("loads a superseded reply as an earlier branch of the newer run's reply, which stays current", async () => {
    // The server dates a superseded run's reply when it was superseded, so it lists before the newer run's.
    const reply = (id: string, text: string): CloudMessage => ({
      ...replyRow([{ type: "text", text }]),
      id,
      content: {
        role: "assistant",
        content: [{ type: "text", text }],
        status: { type: "complete", reason: "stop" },
      },
    });
    const { cloud, threadRuns } = makeCloud([
      reply("msg_3", "newer"),
      reply("msg_2", "superseded"),
      userRow,
    ]);
    const { getRuntime, getAui, hooks } = await renderRuntime(cloud);
    await actSettled(() => getRuntime().threads.switchToThread("remote-1"));
    await waitFor(() =>
      expect(getAui().thread.getState().messages).toHaveLength(2),
    );

    const current = getAui().thread.message({ index: 1 }).getState();
    expect(current.id).toBe("msg_3");
    expect(current.branchCount).toBe(2);
    expect(current.branchNumber).toBe(2);
    expect(getAui().thread.getState().isRunning).toBe(false);
    expect(hooks.runState).toBeUndefined();
    expect(threadRuns.open).not.toHaveBeenCalled();
  });

  it("opens on a newer run that has stored nothing yet, not on a superseded reply stored after it opened", async () => {
    const superseded: CloudMessage = {
      ...replyRow([{ type: "text", text: "superseded" }]),
      content: {
        role: "assistant",
        content: [{ type: "text", text: "superseded" }],
        status: { type: "complete", reason: "stop" },
      },
    };
    const { cloud } = makeCloud([superseded, userRow], threadRun(1_000));
    const { getRuntime, getAui, hooks } = await renderRuntime(cloud);
    await actSettled(() => getRuntime().threads.switchToThread("remote-1"));
    await waitFor(() => expect(hooks.runState).toBe("in-progress"));
    expect(
      getAui()
        .thread.getState()
        .messages.map((m) => m.id),
    ).toEqual(["msg_1"]);
  });

  it("opens on the newer run's reply while it runs, even when a superseded reply is listed after it", async () => {
    const reply = (
      id: string,
      text: string,
      run?: CloudMessage["run"],
    ): CloudMessage => ({
      ...replyRow([{ type: "text", text }], run),
      id,
      content: {
        role: "assistant",
        content: [{ type: "text", text }],
        status: { type: "complete", reason: "stop" },
      },
    });
    const { cloud } = makeCloud(
      [
        reply("msg_2", "superseded"),
        reply("msg_3", "newer", {
          status: "running",
          last_heartbeat_ms_ago: 1_000,
        }),
        userRow,
      ],
      threadRun(1_000, "msg_3"),
    );
    const { getRuntime, getAui } = await renderRuntime(cloud);
    await actSettled(() => getRuntime().threads.switchToThread("remote-1"));
    await waitFor(() =>
      expect(getAui().thread.getState().messages).toHaveLength(2),
    );
    const current = getAui().thread.message({ index: 1 }).getState();
    expect(current.id).toBe("msg_3");
    expect(current.branchCount).toBe(2);
    // Branches follow the listing, which put the newer reply first.
    expect(current.branchNumber).toBe(1);
  });

  it("does not settle a tracked run when detach stops its thread's runtime", async () => {
    const { cloud, threadRuns } = makeCloud();
    const { runs, getAui, getRuntime } = await renderRuntime(cloud);
    await act(async () => {
      getAui().thread.append("hello");
    });
    await waitFor(() => expect(runs).toHaveLength(1));
    await waitFor(() => expect(threadRuns.open).toHaveBeenCalled());

    const id = getAui().threadListItem.getState().id;
    const timers = vi.spyOn(globalThis, "setTimeout");
    await act(async () => getRuntime().threads.getItemById(id).detach());
    await waitFor(() =>
      expect(getRuntime().threads.getState().mainThreadId).not.toBe(id),
    );
    await act(async () => {
      await new Promise((resolve) => setTimeout(resolve, 50));
    });
    // Settling arms the 3 s grace timer for the runtime's own settled write.
    expect(timers.mock.calls.map(([, delay]) => delay)).not.toContain(3_000);
    expect(threadRuns.end).not.toHaveBeenCalled();
  });

  it("keeps a held run open when the page hides or unloads", async () => {
    const { cloud, threadRuns } = makeCloud();
    const { runs, getAui } = await renderRuntime(cloud);
    await act(async () => {
      getAui().thread.append("hello");
    });
    await waitFor(() => expect(runs).toHaveLength(1));
    await waitFor(() => expect(threadRuns.open).toHaveBeenCalled());

    await act(async () => {
      window.dispatchEvent(new Event("pagehide"));
      window.dispatchEvent(new Event("beforeunload"));
      document.dispatchEvent(new Event("visibilitychange"));
    });
    expect(threadRuns.end).not.toHaveBeenCalled();
    expect(getAui().thread.getState().isRunning).toBe(true);
  });

  it("shows a thread whose fresh lease from another tab answers the last message as in progress, with no Resume", async () => {
    const { cloud } = makeCloud([userRow], threadRun(2_000));
    const { getRuntime, getAui, hooks } = await renderRuntime(cloud);
    await actSettled(() => getRuntime().threads.switchToThread("remote-1"));
    await waitFor(() => expect(hooks.runState).toBe("in-progress"));
    expect(getAui().thread.getState().messages).toHaveLength(1);
    expect(hooks.resume?.disabled).toBe(true);
  });

  it.each([
    ["a stale lease", threadRun(60_000)],
    ["no lease", null],
  ])(
    "shows a thread ending with the user's message and %s as interrupted; Resume runs from that message without a branch",
    async (_label, run) => {
      const { cloud, messages, threadRuns } = makeCloud([userRow], run);
      const { runs, getRuntime, getAui, hooks } = await renderRuntime(cloud);
      await actSettled(() => getRuntime().threads.switchToThread("remote-1"));
      await waitFor(() => expect(hooks.runState).toBe("interrupted"));
      await waitFor(() => expect(hooks.resume?.disabled).toBe(false));

      await act(async () => {
        hooks.resume!.resume();
      });
      await waitFor(() => expect(runs).toHaveLength(1));
      await waitFor(() =>
        expect(threadRuns.open).toHaveBeenCalledWith("remote-1", {
          parent_id: "msg_1",
        }),
      );
      expect(hooks.runState).toBe("in-progress");
      expect(getAui().thread.getState().isRunning).toBe(true);
      await act(async () => {
        runs[0]!.resolve({ content: [{ type: "text", text: "answer" }] });
      });
      await waitFor(() => expect(createCalls(messages)).toHaveLength(1));
      expect(createCalls(messages)[0]).toMatchObject({
        parent_id: "msg_1",
        lease_id: "lease_1",
      });
      const branch = getAui().thread.getState().messages;
      expect(branch.map((m) => m.role)).toEqual(["user", "assistant"]);
      expect(getAui().thread.message({ index: 1 }).getState().branchCount).toBe(
        1,
      );
      expect(hooks.runState).toBeUndefined();
    },
  );

  it("shows a stale reply that stored content as an ordinary error; Regenerate branches beside it", async () => {
    const { cloud, messages, threadRuns } = makeCloud(
      [
        replyRow([{ type: "text", text: "partial" }], {
          status: "running",
          last_heartbeat_ms_ago: 60_000,
        }),
        userRow,
      ],
      threadRun(60_000, "msg_2"),
    );
    const { runs, getRuntime, getAui } = await renderRuntime(cloud);
    await actSettled(() => getRuntime().threads.switchToThread("remote-1"));
    await waitFor(() =>
      expect(getAui().thread.getState().messages).toHaveLength(2),
    );

    const stale = getAui().thread.getState().messages[1]!;
    expect(stale.status).toEqual({
      type: "incomplete",
      reason: "error",
      error: {
        code: "run_stale",
        message: "This response was interrupted before it finished.",
      },
    });
    expect(getMessageRunState(stale)).toBeUndefined();
    expect(
      actionBarResumeDisabled({
        thread: getAui().thread.getState(),
        message: { ...stale, isLast: true, runState: undefined },
      } as unknown as Parameters<typeof actionBarResumeDisabled>[0]),
    ).toBe(true);

    await act(async () => {
      getAui().thread.message({ index: 1 }).reload();
    });
    await waitFor(() => expect(runs).toHaveLength(1));
    await waitFor(() =>
      expect(threadRuns.open).toHaveBeenCalledWith("remote-1", {
        parent_id: "msg_1",
      }),
    );
    expect(createCalls(messages)).toHaveLength(0);
    const branch = getAui().thread.getState().messages;
    expect(branch[1]!.id).not.toBe("msg_2");
    expect(getAui().thread.message({ index: 1 }).getState().branchCount).toBe(
      2,
    );
  });

  it.each<[string, { type: "text"; text: string }[]]>([
    ["no parts", []],
    ["an empty text part", [{ type: "text", text: "" }]],
  ])(
    "shows an empty stale reply an earlier client stored as stale; Resume deletes it and runs its user message again in place",
    async (_label, content) => {
      const { cloud, messages, threadRuns } = makeCloud(
        [
          replyRow(content, {
            status: "running",
            last_heartbeat_ms_ago: 60_000,
          }),
          userRow,
        ],
        threadRun(60_000, "msg_2"),
      );
      const { runs, getRuntime, getAui, getResume } =
        await renderRuntime(cloud);
      await actSettled(() => getRuntime().threads.switchToThread("remote-1"));
      await waitFor(() =>
        expect(getAui().thread.getState().messages).toHaveLength(2),
      );
      expect(getMessageRunState(getAui().thread.getState().messages[1]!)).toBe(
        "stale",
      );
      await waitFor(() => expect(getResume()?.disabled).toBe(false));

      await act(async () => {
        getResume()!.resume();
      });
      await waitFor(() => expect(runs).toHaveLength(1));
      await waitFor(() =>
        expect(threadRuns.open).toHaveBeenCalledWith("remote-1", {
          parent_id: "msg_1",
        }),
      );
      expect(messages.delete).toHaveBeenCalledWith("remote-1", ["msg_2"]);
      const branch = getAui().thread.getState().messages;
      expect(branch[1]!.id).not.toBe("msg_2");
      expect(getAui().thread.message({ index: 1 }).getState().branchCount).toBe(
        1,
      );

      await act(async () => {
        runs[0]!.resolve({ content: [{ type: "text", text: "hi" }] });
      });
      await waitFor(() => expect(createCalls(messages)).toHaveLength(1));
      expect(createCalls(messages)[0]).toMatchObject({
        parent_id: "msg_1",
        lease_id: "lease_1",
      });
      expect(messages.delete).toHaveBeenCalledTimes(1);
    },
  );

  it("skips unchanged run states as the reply grows and polls the first earlier run when history changes", async () => {
    const { cloud } = makeCloud([userRow]);
    const { getRuntime } = await renderRuntime(cloud);
    await actSettled(() => getRuntime().threads.switchToThread("remote-1"));
    const thread = getRuntime().thread;
    await waitFor(() => expect(thread.getState().messages).toHaveLength(1));
    vi.useFakeTimers();
    const poll = vi
      .spyOn(AssistantCloudThreadHistoryAdapter.prototype, "readRunState")
      .mockResolvedValue({
        state: { status: "in-progress", staleInMs: 1_000 },
        updatedAt: 0,
      });
    let reads = 0;
    const status = (code: string): MessageStatus => ({
      type: "incomplete",
      reason: "error",
      error: {
        get code() {
          reads++;
          return code;
        },
      },
    });
    const stale = status("run_stale");
    const { messages } = ExportedMessageRepository.fromArray([
      { id: "first", role: "assistant", content: "", status: stale },
      { role: "user", content: "continue" },
      { id: "second", role: "assistant", content: "", status: stale },
      { role: "user", content: "again" },
      { role: "assistant", content: "one" },
    ]);
    const publish = () => act(async () => thread.import({ messages }));
    await publish();
    expect(reads).toBeGreaterThan(0);
    reads = 0;
    const head = messages.at(-1)!;
    head.message = {
      ...head.message,
      content: [{ type: "text", text: "one, two" }] as const,
    };
    await publish();
    expect(reads).toBe(0);

    for (const index of [0, 2]) {
      const item = messages[index]!;
      item.message = { ...item.message, status: status("run_in_progress") };
    }
    await publish();
    reads = 0;
    await act(async () => {
      await vi.advanceTimersByTimeAsync(4_000);
    });
    expect(poll.mock.calls.map(([id]) => id)).toEqual(["first", "first"]);
    expect(reads).toBe(0);
  });

  it("shows a stored reply another tab is still writing as in progress on the reply", async () => {
    vi.useFakeTimers({ toFake: ["Date"] });
    const { cloud } = makeCloud(
      [
        replyRow([{ type: "text", text: "so far" }], {
          status: "running",
          last_heartbeat_ms_ago: 2_000,
        }),
        userRow,
      ],
      threadRun(2_000, "msg_2"),
    );
    const { getRuntime, getAui } = await renderRuntime(cloud);
    await actSettled(() => getRuntime().threads.switchToThread("remote-1"));
    await waitFor(() =>
      expect(getAui().thread.getState().messages).toHaveLength(2),
    );
    const remote = getAui().thread.getState().messages[1]!;
    expect(remote.status).toMatchObject({
      error: { code: "run_in_progress", stale_in_ms: 28_000 },
    });
    expect(getMessageRunState(remote)).toBe("in-progress");
  });

  it("refreshes only its own runtime when thread item ids match, including after the other runtime unmounts", async () => {
    const mount = async () => {
      const { cloud, messages } = makeCloud([
        replyRow([{ type: "text", text: "partial" }], {
          status: "running",
          last_heartbeat_ms_ago: 0,
        }),
        userRow,
      ]);
      const runtime = await renderRuntime(cloud);
      await actSettled(() =>
        runtime.getRuntime().threads.switchToThread("remote-1"),
      );
      await waitFor(() =>
        expect(runtime.hooks.refreshRun?.disabled).toBe(false),
      );
      messages.list.mockClear();
      return { ...runtime, list: messages.list };
    };
    const first = await mount();
    const second = await mount();
    expect(first.getAui().threadListItem.getState().id).toBe(
      second.getAui().threadListItem.getState().id,
    );

    await act(async () => first.hooks.refreshRun!.refresh());
    expect.soft(first.list).toHaveBeenCalledTimes(1);
    expect.soft(second.list).not.toHaveBeenCalled();

    second.unmount();
    first.list.mockClear();
    await act(async () => first.hooks.refreshRun!.refresh());
    expect(first.list).toHaveBeenCalledTimes(1);
  });

  it("reads the thread one refresh at a time, so the later refresh is the one shown", async () => {
    const rows = (text: string) => [
      replyRow([{ type: "text", text }], {
        status: "running",
        last_heartbeat_ms_ago: 0,
      }),
      userRow,
    ];
    const { cloud, messages } = makeCloud(rows("one"));
    const { getRuntime, getAui } = await renderRuntime(cloud);
    await actSettled(() => getRuntime().threads.switchToThread("remote-1"));
    const text = () => getAui().thread.getState().messages[1]?.content;
    await waitFor(() =>
      expect(text()).toEqual([{ type: "text", text: "one" }]),
    );

    const reads: ReturnType<typeof deferred<{ messages: CloudMessage[] }>>[] =
      [];
    messages.list.mockImplementation(async (_threadId, query) => {
      if (query?.limit === RUN_STATE_PAGE_SIZE)
        return { messages: rows("one") };
      const read = deferred<{ messages: CloudMessage[] }>();
      reads.push(read);
      return read.promise;
    });
    const refresh = () =>
      threadRuntimeCoreOf(getAui().thread.__internal_getRuntime?.())!
        .__internal_refreshRun!();

    const first = refresh();
    const second = refresh();
    await waitFor(() => expect(reads).toHaveLength(1));
    await act(async () => {
      await new Promise((resolve) => setTimeout(resolve, 20));
    });
    expect(reads).toHaveLength(1);

    await act(async () => {
      reads[0]!.resolve({ messages: rows("two") });
      await first;
    });
    expect(text()).toEqual([{ type: "text", text: "two" }]);
    await waitFor(() => expect(reads).toHaveLength(2));
    await act(async () => {
      reads[1]!.resolve({ messages: rows("three") });
      await second;
    });
    expect(text()).toEqual([{ type: "text", text: "three" }]);
  });

  it("keeps one poll on the selected branch after an earlier read returns", async () => {
    const active = { status: "running", last_heartbeat_ms_ago: 0 } as const;
    const rows = [
      replyRow([], active),
      { ...replyRow([]), id: "idle" },
      { ...replyRow([], active), id: "other" },
      userRow,
    ];
    const { cloud, messages } = makeCloud(rows, threadRun(0, "msg_2"));
    const { getRuntime, getAui, unmount } = await renderRuntime(cloud);
    await actSettled(() => getRuntime().threads.switchToThread("remote-1"));
    const head = () => getAui().thread.getState().messages.at(-1)?.id;
    await waitFor(() => expect(head()).toBe("msg_2"));

    vi.useFakeTimers();
    const first = deferred<{ messages: CloudMessage[] }>();
    let reads = 0;
    let refreshes = 0;
    messages.list.mockImplementation(async (_, query) => {
      if (query?.limit === RUN_STATE_PAGE_SIZE) {
        reads++;
        if (reads === 1) return first.promise;
        return { messages: rows.slice(1) };
      }
      refreshes++;
      return { messages: rows };
    });
    const select = async (branchId: string) => {
      await act(async () =>
        getRuntime().thread.getMessageByIndex(1).switchToBranch({ branchId }),
      );
      expect(head()).toBe(branchId);
    };
    const tick = () =>
      act(async () => {
        await vi.advanceTimersByTimeAsync(10_000);
      });
    await select("idle");
    await select("msg_2");
    await tick();
    expect(reads).toBe(1);
    await select("idle");
    await select("other");
    await act(async () => first.resolve({ messages: rows }));
    await tick();
    expect(reads).toBe(2);
    expect(refreshes).toBe(0);
    expect(head()).toBe("other");
    unmount();
    await tick();
    expect(reads).toBe(2);
  });

  it("follows a run another session drives until it goes quiet, refreshes on request, and flips back on a late beat", async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    const textRow = (
      text: string,
      run: CloudMessage["run"],
      updatedAt: number,
    ): CloudMessage => ({
      id: "msg_2",
      parent_id: "msg_1",
      height: 1,
      created_at: at,
      updated_at: new Date(updatedAt),
      format: "aui/v0",
      content: {
        role: "assistant",
        content: [{ type: "text", text }],
        status: { type: "incomplete", reason: "cancelled" },
      },
      ...(run ? { run } : undefined),
    });
    let rows = [
      textRow("Step one", { status: "running", last_heartbeat_ms_ago: 0 }, 1),
      userRow,
    ];
    const { cloud, messages } = makeCloud(rows);
    messages.list.mockImplementation(async () => ({ messages: rows }));
    const { getRuntime, getAui, hooks } = await renderRuntime(cloud, {
      staleAfter: 3_000,
    });
    await actSettled(() => getRuntime().threads.switchToThread("remote-1"));
    const reply = () => getAui().thread.getState().messages[1];
    await waitFor(() =>
      expect(reply()?.status).toMatchObject({
        error: { code: "run_in_progress", message: "Running in another tab…" },
      }),
    );

    rows = [
      textRow(
        "Step one, step two",
        { status: "running", last_heartbeat_ms_ago: 0 },
        2,
      ),
      userRow,
    ];
    await act(async () => hooks.refreshRun!.refresh());
    expect(reply()?.content).toEqual([
      { type: "text", text: "Step one, step two" },
    ]);

    const readsBefore = messages.list.mock.calls.length;
    // Each poll comes 500 ms after the run would turn stale: staleAfter plus the margin.
    await act(async () => {
      await vi.advanceTimersByTimeAsync(3_500);
    });
    await waitFor(() =>
      expect(
        messages.list.mock.calls
          .slice(readsBefore)
          .some(([, query]) => query?.limit === 20),
      ).toBe(true),
    );

    rows = [
      textRow(
        "Step one, step two",
        { status: "running", last_heartbeat_ms_ago: 3_000 },
        2,
      ),
      userRow,
    ];
    await act(async () => {
      await vi.advanceTimersByTimeAsync(3_500);
    });
    await waitFor(() =>
      expect(reply()?.status).toMatchObject({
        error: { code: "run_stale" },
      }),
    );

    rows = [
      textRow(
        "Step one, step two, three",
        { status: "running", last_heartbeat_ms_ago: 100 },
        4,
      ),
      userRow,
    ];
    await act(async () => hooks.refreshRun!.refresh());
    expect(reply()?.status).toMatchObject({
      error: { code: "run_in_progress" },
    });

    rows = [textRow("All three steps", undefined, 5), userRow];
    await act(async () => hooks.refreshRun!.refresh());
    expect(reply()?.content).toEqual([
      { type: "text", text: "All three steps" },
    ]);
    expect(getMessageRunState(reply()!)).toBeUndefined();
  });
});
