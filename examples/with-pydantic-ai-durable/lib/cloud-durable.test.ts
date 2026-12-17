import type {
  ExportedMessageRepository,
  ThreadHistoryAdapter,
  ThreadMessage,
} from "@assistant-ui/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { withDurableRuns } from "./cloud-durable";

afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
});

const message = (id: string, role: "user" | "assistant") =>
  ({
    id,
    role,
    content: [{ type: "text", text: id }],
  }) as unknown as ThreadMessage;

const user = { parentId: null, message: message("u1", "user") };
const reply = { parentId: "u1", message: message("a1", "assistant") };

const setup = (
  stored: ExportedMessageRepository,
  thread: { running: boolean } | null | Error,
) => {
  const order: string[] = [];
  const history = {
    marker: "cloud",
    load: vi.fn(async () => {
      order.push("cloud");
      return stored;
    }),
    append: vi.fn(async function (this: unknown) {
      return this === history
        ? undefined
        : Promise.reject(new Error("unbound"));
    }),
  } as unknown as ThreadHistoryAdapter & { marker: string };
  const agent = {
    threadId: "durable-1",
    getThread: vi.fn(async (threadId: string, _signal?: AbortSignal) => {
      order.push(`durable:${threadId}`);
      if (thread instanceof Error) throw thread;
      return thread;
    }),
  };
  return { history: withDurableRuns(history, agent), agent, order };
};

describe("withDurableRuns", () => {
  it("reads the durable thread before Cloud, so a finished run is never resumed", async () => {
    const stored = { messages: [user, reply] };
    const { history, order } = setup(stored, { running: false });
    expect(await history.load()).toBe(stored);
    expect(order).toEqual(["durable:durable-1", "cloud"]);
  });

  it("keeps the resume Cloud's history asks for", async () => {
    const stored = { headId: "u1", messages: [user], unstable_resume: true };
    const { history } = setup(stored, { running: true });
    expect(await history.load()).toBe(stored);
  });

  it("follows a run the server reports before Cloud shows its lease", async () => {
    const { history } = setup({ messages: [user] }, { running: true });
    expect(await history.load()).toEqual({
      headId: "u1",
      messages: [user],
      unstable_resume: true,
    });
  });

  it("leaves a thread that ends with a stored reply as it is", async () => {
    const stored = { messages: [user, reply] };
    const { history } = setup(stored, { running: true });
    expect(await history.load()).toBe(stored);
  });

  it("retries, logs a warning, and loads from Cloud when the durable server cannot be read", async () => {
    vi.useFakeTimers();
    const warnSpy = vi.spyOn(console, "warn").mockImplementation(() => {});
    const stored = { messages: [user] };
    const error = new Error("unavailable");
    const { history, agent } = setup(stored, error);
    const loadPromise = history.load();
    await vi.advanceTimersByTimeAsync(250);
    expect(await loadPromise).toBe(stored);
    expect(agent.getThread).toHaveBeenCalledTimes(2);
    expect(warnSpy).toHaveBeenCalledTimes(1);
    expect(warnSpy).toHaveBeenCalledWith(
      "withDurableRuns: failed to read durable thread",
      { threadId: "durable-1", error },
    );
  });

  it("retries a transient getThread failure and resumes when the retry succeeds", async () => {
    vi.useFakeTimers();
    const warnSpy = vi.spyOn(console, "warn").mockImplementation(() => {});
    const stored = { messages: [user] };
    const historyAdapter = {
      load: vi.fn(async () => stored),
      append: vi.fn(async () => {}),
    } as unknown as ThreadHistoryAdapter;
    const agent = {
      threadId: "durable-1",
      getThread: vi
        .fn<
          (
            threadId: string,
            signal?: AbortSignal,
          ) => Promise<{ running: boolean } | null>
        >()
        .mockRejectedValueOnce(new Error("temporary outage"))
        .mockResolvedValueOnce({ running: true }),
    };
    const history = withDurableRuns(historyAdapter, agent);

    const loadPromise = history.load();
    await vi.advanceTimersByTimeAsync(250);
    expect(await loadPromise).toEqual({
      headId: "u1",
      messages: [user],
      unstable_resume: true,
    });
    expect(agent.getThread).toHaveBeenCalledTimes(2);
    expect(warnSpy).not.toHaveBeenCalled();
  });

  it("aborts and times out a stalled getThread, retries, logs, and falls back to Cloud", async () => {
    vi.useFakeTimers();
    const warnSpy = vi.spyOn(console, "warn").mockImplementation(() => {});
    const stored = { messages: [user] };
    const historyAdapter = {
      load: vi.fn(async () => stored),
      append: vi.fn(async () => {}),
    } as unknown as ThreadHistoryAdapter;
    const signals: (AbortSignal | undefined)[] = [];
    const agent = {
      threadId: "durable-1",
      getThread: vi.fn((_threadId: string, signal?: AbortSignal) => {
        signals.push(signal);
        return new Promise<{ running: boolean } | null>(() => {});
      }),
    };
    const history = withDurableRuns(historyAdapter, agent);

    const loadPromise = history.load();
    await vi.advanceTimersByTimeAsync(5_000);
    expect(signals[0]?.aborted).toBe(true);
    await vi.advanceTimersByTimeAsync(5_250);
    expect(signals[1]?.aborted).toBe(true);
    expect(await loadPromise).toBe(stored);
    expect(agent.getThread).toHaveBeenCalledTimes(2);
    expect(warnSpy).toHaveBeenCalledTimes(1);
  });

  it("passes everything else through to the Cloud history", async () => {
    const { history } = setup({ messages: [] }, null);
    expect((history as unknown as { marker: string }).marker).toBe("cloud");
    await expect(history.append(user)).resolves.toBeUndefined();
  });
});
