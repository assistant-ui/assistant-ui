import type {
  ExportedMessageRepository,
  ThreadHistoryAdapter,
  ThreadMessage,
} from "@assistant-ui/react";
import { describe, expect, it, vi } from "vitest";
import { withDurableRuns } from "./cloud-durable";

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
    getThread: vi.fn(async (threadId: string) => {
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

  it("loads from Cloud when the durable server cannot be read", async () => {
    const stored = { messages: [user] };
    const { history } = setup(stored, new Error("unavailable"));
    expect(await history.load()).toBe(stored);
  });

  it("passes everything else through to the Cloud history", async () => {
    const { history } = setup({ messages: [] }, null);
    expect((history as unknown as { marker: string }).marker).toBe("cloud");
    await expect(history.append(user)).resolves.toBeUndefined();
  });
});
