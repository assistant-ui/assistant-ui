import { describe, expect, it, vi } from "vitest";
import type { LangChainBaseMessage } from "./types";
import type { ForkCheckpointClient } from "./findForkCheckpointInHistory";
import { resolveForkCheckpoint } from "./resolveForkCheckpoint";

const msg = (id: string): LangChainBaseMessage => ({
  _getType: () => "human",
  content: "",
  id,
});

type HistoryState = {
  values: Record<string, unknown>;
  checkpoint: { checkpoint_id?: string };
};

const makeClient = (history: HistoryState[]): ForkCheckpointClient => ({
  threads: {
    getHistory: vi.fn(async () => history as never),
  },
});

describe("resolveForkCheckpoint", () => {
  it("forks before a cancellation stub sent with the next input and carries the stub", async () => {
    const messages: LangChainBaseMessage[] = [
      msg("h1"),
      {
        ...msg("ai1"),
        _getType: () => "ai",
        tool_calls: [{ id: "call-1", name: "lookup", args: {} }],
      },
      {
        ...msg("cancel-stub"),
        _getType: () => "tool",
        tool_call_id: "call-1",
      },
      msg("h2"),
    ];
    const client = makeClient([
      {
        values: { messages },
        checkpoint: { checkpoint_id: "cp-h2" },
      },
      {
        values: { messages: messages.slice(0, 2) },
        checkpoint: { checkpoint_id: "cp-ai1" },
      },
    ]);

    const result = await resolveForkCheckpoint(
      client,
      "thread-1",
      messages,
      "cancel-stub",
      "h2",
      "messages",
      false,
    );

    expect(result).toEqual({ checkpointId: "cp-ai1", carried: [messages[2]] });
    expect(client.threads.getHistory).toHaveBeenCalledTimes(1);
  });

  it("finds the checkpoint before a source message that is not the head", async () => {
    const client = makeClient([
      {
        values: { messages: [msg("h1"), msg("a1")] },
        checkpoint: { checkpoint_id: "cp-before-h2" },
      },
    ]);

    const result = await resolveForkCheckpoint(
      client,
      "thread-1",
      [msg("h1"), msg("a1"), msg("h2"), msg("a2")],
      "a1",
      "h2",
      "messages",
    );

    expect(result).toEqual({ checkpointId: "cp-before-h2", carried: [] });
    expect(client.threads.getHistory).toHaveBeenCalled();
  });

  it("uses the edited source boundary after a joined multi-tool assistant turn", async () => {
    const ids = [
      "h-hi",
      "a-hi",
      "h-copy",
      "ai-a",
      "tool-a",
      "ai-b",
      "tool-b",
      "ai-c",
      "tool-c",
      "ai-summary",
      "h-followup",
      "a-followup",
    ];
    const messages = ids.map(msg);
    const client = makeClient([
      {
        values: { messages },
        checkpoint: { checkpoint_id: "cp-after-followup" },
      },
      {
        values: { messages: messages.slice(0, 10) },
        checkpoint: { checkpoint_id: "cp-before-followup" },
      },
      {
        values: { messages: messages.slice(0, 4) },
        checkpoint: { checkpoint_id: "cp-after-first-ai" },
      },
    ]);

    const result = await resolveForkCheckpoint(
      client,
      "thread-1",
      messages,
      "ai-a",
      "h-followup",
      "messages",
    );

    expect(result).toEqual({ checkpointId: "cp-before-followup", carried: [] });
  });

  it("uses the longest checkpoint prefix when a cancellation and followup share a step and carries the cancellation", async () => {
    const ids = [
      "h-hi",
      "a-hi",
      "h-copy",
      "ai-a",
      "tool-a",
      "ai-b",
      "tool-b",
      "ai-c",
      "cancel-c",
      "h-followup",
      "a-followup",
    ];
    const messages = ids.map(msg);
    const client = makeClient([
      {
        values: { messages },
        checkpoint: { checkpoint_id: "cp-after-followup" },
      },
      {
        values: { messages: messages.slice(0, 10) },
        checkpoint: { checkpoint_id: "cp-with-followup" },
      },
      {
        values: { messages: messages.slice(0, 7) },
        checkpoint: { checkpoint_id: "cp-tool-b" },
      },
      {
        values: { messages: messages.slice(0, 4) },
        checkpoint: { checkpoint_id: "cp-ai-a" },
      },
      {
        values: { messages: messages.slice(0, 8) },
        checkpoint: { checkpoint_id: "cp-ai-c" },
      },
    ]);

    const result = await resolveForkCheckpoint(
      client,
      "thread-1",
      messages,
      "ai-a",
      "h-followup",
      "messages",
    );

    expect(result).toEqual({ checkpointId: "cp-ai-c", carried: [messages[8]] });
    expect(client.threads.getHistory).toHaveBeenCalledTimes(1);
  });

  it("falls back to the parent checkpoint when a cancellation stub shares the edited message's step and carries the stub", async () => {
    const messages: LangChainBaseMessage[] = [
      msg("h1"),
      {
        ...msg("ai1"),
        _getType: () => "ai",
        tool_calls: [{ id: "call-1", name: "lookup", args: {} }],
      },
      {
        ...msg("cancel-stub"),
        _getType: () => "tool",
        tool_call_id: "call-1",
      },
      msg("h2"),
      { ...msg("a2"), _getType: () => "ai" },
    ];
    const client = makeClient([
      {
        values: { messages },
        checkpoint: { checkpoint_id: "cp-a2" },
      },
      {
        values: { messages: messages.slice(0, 4) },
        checkpoint: { checkpoint_id: "cp-h2" },
      },
      {
        values: { messages: messages.slice(0, 2) },
        checkpoint: { checkpoint_id: "cp-ai1" },
      },
    ]);

    const result = await resolveForkCheckpoint(
      client,
      "thread-1",
      messages,
      "ai1",
      "h2",
      "messages",
    );

    expect(result).toEqual({ checkpointId: "cp-ai1", carried: [messages[2]] });
  });

  it("matches the head's fork point in one history read", async () => {
    const client = makeClient([
      {
        values: { messages: [msg("h1")] },
        checkpoint: { checkpoint_id: "cp-h1" },
      },
    ]);

    const result = await resolveForkCheckpoint(
      client,
      "thread-1",
      [msg("h1"), msg("a1")],
      "h1",
      "a1",
      "messages",
    );

    expect(result).toEqual({ checkpointId: "cp-h1", carried: [] });
    expect(client.threads.getHistory).toHaveBeenCalledTimes(1);
  });

  it("matches the parent prefix through history search", async () => {
    const client = makeClient([
      {
        values: { messages: [msg("h1"), msg("a1")] },
        checkpoint: { checkpoint_id: "cp-full" },
      },
      {
        values: { messages: [msg("h1")] },
        checkpoint: { checkpoint_id: "cp-parent" },
      },
    ]);

    const result = await resolveForkCheckpoint(
      client,
      "thread-1",
      [msg("h1"), msg("a1")],
      "h1",
      undefined,
      "messages",
    );

    expect(result).toEqual({ checkpointId: "cp-parent", carried: [] });
  });

  it("returns null when a non-null parentId is not in the messages", async () => {
    const client = makeClient([]);

    const result = await resolveForkCheckpoint(
      client,
      "thread-1",
      [msg("h1"), msg("a1")],
      "missing",
      undefined,
      "messages",
    );

    expect(result).toBeNull();
    expect(client.threads.getHistory).not.toHaveBeenCalled();
  });

  it("forks the first message from the initial empty-message checkpoint", async () => {
    const client = makeClient([
      {
        values: { messages: [msg("h1"), msg("a1")] },
        checkpoint: { checkpoint_id: "cp-full" },
      },
      {
        values: { messages: [] },
        checkpoint: { checkpoint_id: "cp-initial" },
      },
    ]);

    const result = await resolveForkCheckpoint(
      client,
      "thread-1",
      [msg("h1"), msg("a1")],
      null,
      "h1",
      "messages",
    );

    expect(result).toEqual({ checkpointId: "cp-initial", carried: [] });
  });

  it("returns null when no checkpoint resolves", async () => {
    const client = makeClient([
      {
        values: { messages: [msg("other")] },
        checkpoint: { checkpoint_id: "cp-other" },
      },
    ]);

    const result = await resolveForkCheckpoint(
      client,
      "thread-1",
      [msg("h1")],
      "h1",
      undefined,
      "messages",
    );

    expect(result).toBeNull();
  });

  it("passes a history error to the caller", async () => {
    const client: ForkCheckpointClient = {
      threads: {
        getHistory: vi.fn(async () => {
          throw new Error("network");
        }),
      },
    };

    await expect(
      resolveForkCheckpoint(
        client,
        "thread-1",
        [msg("h1"), msg("a1")],
        "h1",
        undefined,
        "messages",
      ),
    ).rejects.toThrow("network");
  });
});
