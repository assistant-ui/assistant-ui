// @vitest-environment jsdom

import { spawn, spawnSync, type ChildProcess } from "node:child_process";
import { once } from "node:events";
import { mkdtempSync, rmSync } from "node:fs";
import { createServer } from "node:net";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { useEffect, useMemo, useState } from "react";
import { act, cleanup, render, waitFor } from "@testing-library/react";
import {
  AssistantCloud,
  AssistantRuntimeProvider,
  useAui,
  useAuiState,
  useCloudThreadListRuntime,
  useRuntimeAdapters,
  type AssistantRuntime,
  type ThreadMessage,
} from "@assistant-ui/react";
import { useAgUiRuntime } from "@assistant-ui/react-ag-ui";
import { afterAll, afterEach, beforeAll, describe, expect, it } from "vitest";
import { durableServerRuns, withDurableRuns } from "./cloud-durable";
import { DurableHttpAgent } from "./durable-agent";
import { startFakeCloud, type FakeCloud } from "./testing/fake-cloud";

// The real Python server (`server/main.py`) holds the run leases of an in-memory Assistant Cloud; tabs are thread list runtimes wired as `app/CloudRuntimeProvider.tsx` wires them.

// Same text as DEMO_ANSWER in server/main.py.
const ANSWER =
  "This answer streams slowly on purpose. Close the tab or reload the page " +
  "while it is still writing. The run keeps going on the server, and when " +
  "you come back the thread picks up where the stream is now and finishes. " +
  "Every word you see was written once, in order, by the same run.";
const USER = "demo-user-1";

type AssistantClient = ReturnType<typeof useAui>;

const freePort = () =>
  new Promise<number>((resolve, reject) => {
    const server = createServer();
    server.listen(0, "127.0.0.1", () => {
      const address = server.address();
      server.close(() =>
        typeof address === "object" && address
          ? resolve(address.port)
          : reject(new Error("no port")),
      );
    });
  });

const textOf = (message: ThreadMessage | undefined) =>
  (message?.content ?? [])
    .map((part) => (part.type === "text" ? part.text : ""))
    .join("");

const wordsOf = (text: string) => text.trim().split(" ").filter(Boolean).length;

let cloud: FakeCloud;
let server: ChildProcess;
let durableUrl: string;
let dataDir: string;

type Tab = {
  aui: () => AssistantClient;
  runtime: () => AssistantRuntime;
  /** Kills the tab the way a reload does: open requests die, nothing is cleaned up first. */
  crash: () => void;
  close: () => void;
};

const openTab = async (): Promise<Tab> => {
  const crashed = new AbortController();
  const client = new AssistantCloud({
    baseUrl: cloud.baseUrl,
    apiKey: "test-key",
    userId: USER,
    workspaceId: USER,
    telemetry: false,
  });
  let aui: AssistantClient | undefined;
  let runtime!: AssistantRuntime;
  const Capture = () => {
    aui = useAui();
    return null;
  };
  const useDurableThreadRuntime = () => {
    const threadId = useAuiState(
      (s) => s.threadListItem.externalId ?? s.threadListItem.id,
    );
    const [agent] = useState(
      () =>
        new DurableHttpAgent({
          baseUrl: durableUrl,
          threadId,
          headers: { "X-User-Id": USER },
          fetch: (url, init) =>
            fetch(url, {
              ...init,
              signal: init?.signal
                ? AbortSignal.any([init.signal, crashed.signal])
                : crashed.signal,
            }),
        }),
    );
    useEffect(() => {
      agent.threadId = threadId;
    }, [agent, threadId]);
    const cloudHistory = useRuntimeAdapters()?.history;
    const history = useMemo(
      () => cloudHistory && withDurableRuns(cloudHistory, agent),
      [cloudHistory, agent],
    );
    return useAgUiRuntime({
      agent,
      joinStrategy: "concat-content",
      ...(history ? { adapters: { history } } : undefined),
    });
  };
  const App = () => {
    runtime = useCloudThreadListRuntime({
      cloud: client,
      runtimeHook: useDurableThreadRuntime,
      unstable_serverRuns: durableServerRuns,
      create: async (threadId) => ({ externalId: threadId }),
    });
    return (
      <AssistantRuntimeProvider runtime={runtime}>
        <Capture />
      </AssistantRuntimeProvider>
    );
  };
  const view = render(<App />);
  await waitFor(() => expect(aui).toBeDefined());
  await act(async () => {
    await aui!.threads.getLoadThreadsPromise();
  });
  return {
    aui: () => aui!,
    runtime: () => runtime,
    crash: () => {
      crashed.abort();
      view.unmount();
    },
    close: () => view.unmount(),
  };
};

const messagesOf = (tab: Tab) => tab.aui().thread.getState().messages;
const replyOf = (tab: Tab) => {
  const last = messagesOf(tab).at(-1);
  return last?.role === "assistant" ? last : undefined;
};

/** Sends "hello" on the tab's new thread and waits until the answer is partly there. */
const startRun = async (tab: Tab) => {
  act(() => {
    tab.aui().thread.append("hello");
  });
  await waitFor(
    () => expect(wordsOf(textOf(replyOf(tab)))).toBeGreaterThan(4),
    { timeout: 15_000 },
  );
  const thread = cloud.threads.at(-1)!;
  await waitFor(() =>
    expect(thread.rows.some((row) => row.content.role === "assistant")).toBe(
      true,
    ),
  );
  return thread;
};

const openThread = async (tab: Tab, threadId: string) => {
  await act(async () => {
    await tab.runtime().threads.switchToThread(threadId);
  });
};

const settled = async (tab: Tab) =>
  waitFor(
    () => {
      const state = tab.aui().thread.getState();
      expect(state.isRunning).toBe(false);
      expect(textOf(replyOf(tab))).toBe(`${ANSWER} `);
    },
    { timeout: 30_000 },
  );

const leaseCalls = () =>
  cloud.calls.filter(
    (call) =>
      call.method === "POST" && /^\/threads\/[^/]+\/runs/.test(call.path),
  );

/** Nothing but the server opened, beat or ended a lease, and only the server wrote a reply. */
const expectServerOwnedRuns = () => {
  expect(leaseCalls().every((call) => call.caller === "server")).toBe(true);
  for (const thread of cloud.threads)
    for (const row of thread.rows)
      if (row.content.role === "assistant")
        expect(new Set(row.writtenBy)).toEqual(new Set(["server"]));
};

describe("Assistant Cloud with a durable server that holds the run lease", () => {
  beforeAll(async () => {
    if (spawnSync("uv", ["--version"]).status !== 0) {
      throw new Error(
        "Install uv from https://docs.astral.sh/uv/getting-started/installation/ and rerun `pnpm test:e2e`.",
      );
    }
    // jsdom reports the page as hidden, and a hidden page does not poll the thread list.
    Object.defineProperty(document, "hidden", {
      configurable: true,
      get: () => false,
    });
    cloud = await startFakeCloud();
    const port = await freePort();
    durableUrl = `http://127.0.0.1:${port}`;
    dataDir = mkdtempSync(join(tmpdir(), "durable-cloud-"));
    server = spawn(
      "uv",
      [
        "run",
        "--locked",
        "uvicorn",
        "main:app",
        "--port",
        String(port),
        "--log-level",
        "warning",
      ],
      {
        cwd: join(__dirname, "..", "server"),
        env: {
          ...process.env,
          OPENAI_API_KEY: "",
          DATABASE_URL: "",
          REDIS_URL: "",
          DEMO_WORD_DELAY: "0.08",
          SQLITE_PATH: join(dataDir, "threads.db"),
          ASSISTANT_API_KEY: "test-key",
          ASSISTANT_BASE_URL: cloud.baseUrl,
        },
        stdio: "inherit",
      },
    );
    await waitFor(
      async () => {
        const response = await fetch(`${durableUrl}/threads`, {
          headers: { "X-User-Id": USER },
        });
        expect(response.ok).toBe(true);
      },
      { timeout: 60_000, interval: 250 },
    );
  }, 90_000);

  afterEach(async () => {
    await act(async () => cleanup());
    // Runs of a finished test end before the next one reads the list.
    await waitFor(
      () =>
        expect(
          cloud.threads.flatMap((t) => t.leases.map((l) => l.status)),
        ).not.toContain("running"),
      { timeout: 30_000 },
    );
    cloud.calls.length = 0;
  });

  afterAll(async () => {
    if (server?.exitCode === null && server.signalCode === null) {
      const closed = once(server, "close");
      server.kill();
      await closed;
    }
    await cloud?.close();
    if (dataDir) rmSync(dataDir, { recursive: true, force: true });
  });

  it("shows the live answer at once after a reload mid-answer", async () => {
    const first = await openTab();
    const thread = await startRun(first);
    const [lease] = thread.leases;
    expect(lease).toMatchObject({ status: "running", openedBy: "server" });
    const seen = textOf(replyOf(first));
    expect(seen.length).toBeLessThan(ANSWER.length);

    first.crash();
    const second = await openTab();
    const openedAt = Date.now();
    await openThread(second, thread.id);

    // The reloaded tab follows the run from its stream, long before the 30 s a tab's lease takes to go stale.
    await waitFor(() => {
      expect(second.aui().thread.getState().isRunning).toBe(true);
      expect(textOf(replyOf(second)).length).toBeGreaterThanOrEqual(
        seen.length,
      );
    });
    expect(Date.now() - openedAt).toBeLessThan(5_000);
    const statuses: unknown[] = [];
    const unsubscribe = second.runtime().thread.subscribe(() => {
      for (const message of messagesOf(second)) statuses.push(message.status);
    });
    expect(second.aui().thread.getState().runState).toBe("in-progress");

    await settled(second);
    unsubscribe();
    // Never "Running in another tab…", never interrupted.
    expect(JSON.stringify(statuses)).not.toContain("run_in_progress");
    expect(JSON.stringify(statuses)).not.toContain("run_stale");
    expect(messagesOf(second).map((m) => m.role)).toEqual([
      "user",
      "assistant",
    ]);
    expect(replyOf(second)?.status).toMatchObject({ type: "complete" });

    await waitFor(() => expect(lease).toMatchObject({ status: "ended" }));
    expect(lease!.reason).toBe("done");
    expect(thread.leases).toHaveLength(1);
    const replies = thread.rows.filter((r) => r.content.role === "assistant");
    expect(replies).toHaveLength(1);
    expect(replies[0]!.content.status).toEqual({
      type: "complete",
      reason: "unknown",
    });
    expect(replies[0]!.content.content).toEqual([
      { type: "text", text: `${ANSWER} ` },
    ]);
    expectServerOwnedRuns();

    // A later load reads the stored answer and follows nothing.
    second.close();
    const third = await openTab();
    await openThread(third, thread.id);
    await waitFor(() =>
      expect(messagesOf(third).map(textOf)).toEqual(["hello", `${ANSWER} `]),
    );
    expect(third.aui().thread.getState().isRunning).toBe(false);
    third.close();
  }, 90_000);

  it("finishes and stores a run nobody watches", async () => {
    const tab = await openTab();
    const thread = await startRun(tab);
    tab.crash();

    await waitFor(
      () => expect(thread.leases[0]).toMatchObject({ status: "ended" }),
      { timeout: 30_000 },
    );
    const reply = thread.rows.find((r) => r.content.role === "assistant")!;
    expect(reply.content.content).toEqual([
      { type: "text", text: `${ANSWER} ` },
    ]);
    expectServerOwnedRuns();
  }, 60_000);

  it("lets two tabs follow one run, and stores one reply", async () => {
    const first = await openTab();
    const thread = await startRun(first);
    const second = await openTab();
    await openThread(second, thread.id);

    await waitFor(() => {
      expect(second.aui().thread.getState().isRunning).toBe(true);
      expect(wordsOf(textOf(replyOf(second)))).toBeGreaterThan(4);
    });
    expect(first.aui().thread.getState().isRunning).toBe(true);

    await Promise.all([settled(first), settled(second)]);
    await waitFor(() =>
      expect(thread.leases[0]).toMatchObject({ status: "ended" }),
    );
    expect(thread.leases).toHaveLength(1);
    expect(thread.rows.map((row) => row.content.role)).toEqual([
      "user",
      "assistant",
    ]);
    expectServerOwnedRuns();

    // The tab that started the run answers under the stored reply: its next message chains to the server's row.
    const reply = thread.rows[1]!;
    act(() => {
      first.aui().thread.append("again");
    });
    await waitFor(() => expect(thread.rows.length).toBeGreaterThan(2), {
      timeout: 15_000,
    });
    expect(thread.rows[2]).toMatchObject({
      parent_id: reply.id,
      createdBy: "browser",
    });
    await settled(first);
    await waitFor(() =>
      expect(thread.leases[1]).toMatchObject({ status: "ended" }),
    );
    expect(thread.leases).toHaveLength(2);
    expect(thread.leases[0]!.sequence).toEqual(expect.any(Number));
    expect(thread.leases[1]!.sequence).toBeGreaterThan(
      thread.leases[0]!.sequence!,
    );
    expect(thread.rows.map((row) => row.content.role)).toEqual([
      "user",
      "assistant",
      "user",
      "assistant",
    ]);
    expect(thread.rows[3]).toMatchObject({
      parent_id: thread.rows[2]!.id,
      createdBy: "server",
    });
    expectServerOwnedRuns();
    first.close();
    second.close();
  }, 120_000);

  it("stops the run from a tab that did not start it", async () => {
    const first = await openTab();
    const thread = await startRun(first);
    const second = await openTab();
    await openThread(second, thread.id);
    await waitFor(() =>
      expect(second.aui().thread.getState().isRunning).toBe(true),
    );

    act(() => {
      second.aui().thread.cancelRun();
    });

    await waitFor(() =>
      expect(thread.leases[0]).toMatchObject({
        status: "ended",
        reason: "cancelled",
      }),
    );
    const reply = thread.rows.find((r) => r.content.role === "assistant")!;
    expect(reply.content.status).toEqual({
      type: "incomplete",
      reason: "cancelled",
    });
    const partial = reply.content.content[0].text as string;
    expect(ANSWER.startsWith(partial.trimEnd())).toBe(true);
    expect(partial.length).toBeLessThan(ANSWER.length);
    expectServerOwnedRuns();
    first.close();
    second.close();
  }, 60_000);

  it("shows a running thread in the list of a tab that has not opened it", async () => {
    const first = await openTab();
    const thread = await startRun(first);

    // The second tab sits on a new thread; the running one is only a list item.
    const second = await openTab();
    const item = () =>
      second
        .aui()
        .threads.getState()
        .threadItems.find((t) => t.remoteId === thread.id);
    await waitFor(() => expect(item()?.isRunning).toBe(true));
    expect(second.aui().threadListItem.getState().remoteId).not.toBe(thread.id);

    first.crash();
    await waitFor(
      () => expect(thread.leases[0]).toMatchObject({ status: "ended" }),
      { timeout: 30_000 },
    );
    // The list is read again while a thread runs, so the spinner clears without a reload.
    await waitFor(() => expect(item()?.isRunning).toBe(false), {
      timeout: 10_000,
    });
    second.close();
  }, 90_000);
});
