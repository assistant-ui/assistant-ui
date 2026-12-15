import { describe, expect, it, vi } from "vitest";
import type { AssistantCloudAPI } from "./AssistantCloudAPI";
import {
  AssistantCloudThreadMessages,
  type CloudMessageRun,
} from "./AssistantCloudThreadMessages";
import { CloudResponseError } from "./cloudResponse";

const createCloudThreadMessages = () => {
  const makeRequest = vi.fn();
  const api = { makeRequest } as unknown as AssistantCloudAPI;
  return {
    messages: new AssistantCloudThreadMessages(api),
    makeRequest,
  };
};

describe("AssistantCloudThreadMessages responses", () => {
  it("deletes message IDs from the encoded thread path", async () => {
    const { messages, makeRequest } = createCloudThreadMessages();
    makeRequest.mockResolvedValue(undefined);

    await messages.delete("thread/1", ["msg_1", "msg_2"]);

    expect(makeRequest).toHaveBeenCalledWith("/threads/thread%2F1/messages", {
      method: "DELETE",
      body: { message_ids: ["msg_1", "msg_2"] },
    });
  });

  it("validates created message IDs", async () => {
    const { messages, makeRequest } = createCloudThreadMessages();
    const body = {
      parent_id: null,
      format: "aui/v0",
      content: {},
    };
    makeRequest.mockResolvedValueOnce({ message_id: "message-1" });

    await expect(messages.create("thread-1", body)).resolves.toEqual({
      message_id: "message-1",
    });

    makeRequest.mockResolvedValueOnce({});

    await expect(messages.create("thread-1", body)).rejects.toThrow(
      'Invalid Assistant Cloud response for "message_id": expected a string',
    );
  });

  it("submits and validates message feedback", async () => {
    const { messages, makeRequest } = createCloudThreadMessages();
    const body = { type: "positive" as const };
    makeRequest.mockResolvedValueOnce({
      feedback_id: "feedback-1",
      type: "positive",
    });

    await expect(
      messages.feedback("thread/1", "message/1", body),
    ).resolves.toStrictEqual({
      feedback_id: "feedback-1",
      type: "positive",
    });
    expect(makeRequest).toHaveBeenCalledWith(
      "/threads/thread%2F1/messages/message%2F1/feedback",
      { method: "POST", body: { type: "positive" } },
    );
    expect(makeRequest.mock.calls[0]![1].body).toStrictEqual({
      type: "positive",
    });

    const bodyWithComment = {
      type: "negative" as const,
      comment: "The response missed a detail",
    };
    makeRequest.mockResolvedValueOnce({
      feedback_id: "feedback-2",
      type: "negative",
      comment: "The response missed a detail",
    });

    await expect(
      messages.feedback("thread-1", "message-1", bodyWithComment),
    ).resolves.toEqual({
      feedback_id: "feedback-2",
      type: "negative",
      comment: "The response missed a detail",
    });
    expect(makeRequest).toHaveBeenLastCalledWith(
      "/threads/thread-1/messages/message-1/feedback",
      { method: "POST", body: bodyWithComment },
    );

    makeRequest.mockResolvedValueOnce({
      feedback_id: "feedback-1",
      type: "positive",
    });
    await messages.feedback("thread-1", "message-1", {
      type: "positive",
      comment: "   ",
    });
    expect(makeRequest.mock.lastCall![1].body).toStrictEqual({
      type: "positive",
    });

    makeRequest.mockResolvedValueOnce({
      feedback_id: "feedback-3",
      type: "positive",
      comment: null,
    });

    await expect(
      messages.feedback("thread-1", "message-1", body),
    ).resolves.toStrictEqual({
      feedback_id: "feedback-3",
      type: "positive",
      comment: null,
    });

    makeRequest.mockResolvedValueOnce({ type: "positive" });

    await expect(
      messages.feedback("thread-1", "message-1", body),
    ).rejects.toBeInstanceOf(CloudResponseError);

    makeRequest.mockResolvedValueOnce({
      feedback_id: "feedback-1",
      type: "neutral",
    });

    await expect(
      messages.feedback("thread-1", "message-1", body),
    ).rejects.toThrow('expected one of "positive", "negative"');
  });

  it("decodes canonical message responses without changing content", async () => {
    const { messages, makeRequest } = createCloudThreadMessages();
    makeRequest.mockResolvedValue({
      messages: [
        {
          id: "message-1",
          parent_id: null,
          height: 0,
          created_at: "2026-07-16T13:00:00.000Z",
          updated_at: "2026-07-16T13:05:00.987Z",
          format: "aui/v0",
          content: { created_at: "leave-this-string-untouched" },
        },
      ],
    });

    const result = await messages.list("thread-1");
    const message = result.messages[0]!;

    expect(message.created_at).toBeInstanceOf(Date);
    expect(message.updated_at).toBeInstanceOf(Date);
    expect(message.updated_at.toISOString()).toBe("2026-07-16T13:05:00.987Z");
    expect(message.content).toEqual({
      created_at: "leave-this-string-untouched",
    });
  });

  it("forwards the pagination query to the list endpoint", async () => {
    const { messages, makeRequest } = createCloudThreadMessages();
    makeRequest.mockResolvedValueOnce({ messages: [] });

    await messages.list("thread/1", {
      format: "aui/v0",
      limit: 200,
      after: "message-200",
    });

    expect(makeRequest).toHaveBeenCalledWith("/threads/thread%2F1/messages", {
      query: { format: "aui/v0", limit: 200, after: "message-200" },
    });
  });
});

describe("AssistantCloudThreadMessages paging", () => {
  it("decodes has_more and next_cursor when the server sends them", async () => {
    const { messages, makeRequest } = createCloudThreadMessages();
    makeRequest.mockResolvedValueOnce({
      messages: [],
      has_more: true,
      next_cursor: "message-9",
    });
    await expect(messages.list("thread-1")).resolves.toEqual({
      messages: [],
      run: null,
      has_more: true,
      next_cursor: "message-9",
    });

    makeRequest.mockResolvedValueOnce({ messages: [] });
    await expect(messages.list("thread-1")).resolves.toEqual({
      messages: [],
      run: null,
    });

    makeRequest.mockResolvedValueOnce({ messages: [], has_more: "yes" });
    await expect(messages.list("thread-1")).rejects.toBeInstanceOf(
      CloudResponseError,
    );
  });
});

describe("AssistantCloudThreadMessages.listPages", () => {
  const row = (id: string) => ({
    id,
    parent_id: null,
    height: 0,
    created_at: "2026-01-01T00:00:00.000Z",
    updated_at: "2026-01-01T00:00:00.000Z",
    format: "aui/v0",
    content: {},
  });

  it("yields metadata before following has_more past an empty page", async () => {
    const { messages, makeRequest } = createCloudThreadMessages();
    const run = {
      status: "running",
      message_id: null,
      parent_id: "parent",
      last_heartbeat_ms_ago: 50,
    };
    const full = Array.from({ length: 200 }, (_, i) => row(String(i)));
    makeRequest
      .mockResolvedValueOnce({
        messages: [],
        run,
        has_more: true,
        next_cursor: "opaque",
      })
      .mockResolvedValueOnce({ messages: full, has_more: false });

    const pages = messages.listPages("thread/1", "aui/v0");
    expect((await pages.next()).value).toEqual({
      messages: [],
      run,
      has_more: true,
      next_cursor: "opaque",
      readAt: expect.any(Number),
    });
    expect(makeRequest).toHaveBeenCalledTimes(1);
    expect((await pages.next()).value).toMatchObject({
      messages: full.map(({ id }) => ({ id })),
    });
    expect(makeRequest).toHaveBeenLastCalledWith(
      "/threads/thread%2F1/messages",
      {
        query: { format: "aui/v0", limit: 200, after: "opaque" },
      },
    );
    expect((await pages.next()).done).toBe(true);
  });

  it("uses the last ID on a full legacy page and ends on a short page", async () => {
    const { messages, makeRequest } = createCloudThreadMessages();
    makeRequest
      .mockResolvedValueOnce({
        messages: Array.from({ length: 200 }, (_, i) => row(String(i))),
        next_cursor: "ignored",
      })
      .mockResolvedValueOnce({ messages: [row("final")] });

    const sizes = [];
    for await (const page of messages.listPages("thread")) {
      sizes.push(page.messages.length);
    }
    expect(sizes).toEqual([200, 1]);
    expect(makeRequest.mock.calls).toEqual([
      ["/threads/thread/messages", { query: { limit: 200 } }],
      ["/threads/thread/messages", { query: { limit: 200, after: "199" } }],
    ]);
  });

  it("skips rows from earlier pages and ends on a complete replay", async () => {
    const { messages, makeRequest } = createCloudThreadMessages();
    makeRequest
      .mockResolvedValueOnce({ messages: [row("a")], has_more: true })
      .mockResolvedValueOnce({ messages: [row("a"), row("b")], has_more: true })
      .mockResolvedValueOnce({
        messages: [row("a")],
        has_more: true,
        next_cursor: "new-cursor",
      });

    const ids = [];
    for await (const page of messages.listPages("thread")) {
      ids.push(page.messages.map((message) => message.id));
    }
    expect(ids).toEqual([["a"], ["b"], []]);
    expect(
      makeRequest.mock.calls.map(([, options]) => options.query.after),
    ).toEqual([undefined, "a", "b"]);
  });

  it("yields fresh rows on a stationary cursor and stops", async () => {
    const { messages, makeRequest } = createCloudThreadMessages();
    makeRequest
      .mockResolvedValueOnce({
        messages: [row("a")],
        has_more: true,
        next_cursor: "cursor",
      })
      .mockResolvedValueOnce({
        messages: [row("b")],
        has_more: true,
        next_cursor: "cursor",
      });

    const ids = [];
    for await (const page of messages.listPages("thread")) {
      ids.push(...page.messages.map((message) => message.id));
    }
    expect(ids).toEqual(["a", "b"]);
    expect(makeRequest).toHaveBeenCalledTimes(2);
  });
});

describe("AssistantCloudThreadMessages run leases", () => {
  it("opens a run on create and decodes the lease", async () => {
    const { messages, makeRequest } = createCloudThreadMessages();
    makeRequest.mockResolvedValueOnce({
      message_id: "msg_1",
      lease_id: "lease_1",
      heartbeat_interval_ms: 20000,
    });

    await expect(
      messages.create("t1", {
        parent_id: null,
        format: "aui/v0",
        content: {},
        open_run: true,
      }),
    ).resolves.toEqual({
      message_id: "msg_1",
      run: {
        lease_id: "lease_1",
        heartbeat_interval_ms: 20000,
      },
    });
    expect(makeRequest.mock.calls[0]![1].body).toMatchObject({
      open_run: true,
    });

    makeRequest.mockResolvedValueOnce({ message_id: "msg_1" });
    await messages.create("t1", {
      parent_id: null,
      format: "aui/v0",
      content: {},
      external_id: "e1",
      lease_id: "lease_1",
    });
    expect(makeRequest.mock.calls[1]![1].body).toMatchObject({
      lease_id: "lease_1",
    });
    expect(makeRequest.mock.calls[1]![1].body).not.toHaveProperty("open_run");
  });

  it("sends the lease id on update", async () => {
    const { messages, makeRequest } = createCloudThreadMessages();
    makeRequest.mockResolvedValueOnce(undefined);
    await messages.update("t1", "msg_1", { content: {}, lease_id: "lease_1" });
    expect(makeRequest).toHaveBeenCalledWith("/threads/t1/messages/msg_1", {
      method: "PUT",
      body: { content: {}, lease_id: "lease_1" },
    });
  });

  it("decodes listed messages with an ended run", async () => {
    const { messages, makeRequest } = createCloudThreadMessages();
    const run: CloudMessageRun = {
      status: "ended",
      last_heartbeat_ms_ago: 1200,
    };
    makeRequest.mockResolvedValueOnce({
      messages: [
        {
          id: "msg_1",
          parent_id: null,
          height: 0,
          created_at: "2026-01-01T00:00:00.000Z",
          updated_at: "2026-01-01T00:00:00.000Z",
          format: "aui/v0",
          content: {},
          run,
        },
      ],
    });

    const result = await messages.list("t1");
    expect(result.messages[0]!.run).toEqual({
      status: "ended",
      last_heartbeat_ms_ago: 1200,
    });
    expect(result.run).toBeNull();
  });

  it("decodes the run state of listed messages", async () => {
    const { messages, makeRequest } = createCloudThreadMessages();
    const row = {
      id: "msg_1",
      parent_id: null,
      height: 0,
      created_at: "2026-01-01T00:00:00.000Z",
      updated_at: "2026-01-01T00:00:00.000Z",
      format: "aui/v0",
      content: {},
    };
    makeRequest.mockResolvedValueOnce({
      messages: [
        { ...row, run: { status: "running", last_heartbeat_ms_ago: 1200 } },
        { ...row, id: "msg_3", run: null },
      ],
    });

    const { messages: listed } = await messages.list("t1");
    expect(listed.map((m) => m.run)).toEqual([
      { status: "running", last_heartbeat_ms_ago: 1200 },
      undefined,
    ]);

    makeRequest.mockResolvedValueOnce({
      messages: [],
      run: {
        status: "running",
        message_id: null,
        parent_id: "msg_1",
        last_heartbeat_ms_ago: 500,
      },
    });
    expect((await messages.list("t1")).run).toEqual({
      status: "running",
      message_id: null,
      parent_id: "msg_1",
      last_heartbeat_ms_ago: 500,
    });
    makeRequest.mockResolvedValueOnce({
      messages: [],
      run: { status: "running", parent_id: "msg_1", last_heartbeat_ms_ago: 0 },
    });
    await expect(messages.list("t1")).rejects.toThrow("run.message_id");
    makeRequest.mockResolvedValueOnce({ messages: [], run: null });
    expect((await messages.list("t1")).run).toBeNull();
    makeRequest.mockResolvedValueOnce({ messages: [] });
    expect((await messages.list("t1")).run).toBeNull();

    makeRequest.mockResolvedValueOnce({
      messages: [{ ...row, run: { status: "paused" } }],
    });
    await expect(messages.list("t1")).rejects.toThrow(CloudResponseError);
  });

  it("rejects a malformed heartbeat interval on the listed run", async () => {
    const { messages, makeRequest } = createCloudThreadMessages();
    const run = {
      status: "running",
      message_id: null,
      parent_id: "msg_1",
      last_heartbeat_ms_ago: 500,
    };

    makeRequest.mockResolvedValueOnce({
      messages: [],
      run: { ...run, heartbeat_interval_ms: 20000 },
    });
    expect((await messages.list("t1")).run).toEqual({
      ...run,
      heartbeat_interval_ms: 20000,
    });

    for (const heartbeat_interval_ms of ["20000", null, 0, -1]) {
      makeRequest.mockResolvedValueOnce({
        messages: [],
        run: { ...run, heartbeat_interval_ms },
      });
      await expect(messages.list("t1")).rejects.toThrow(
        "run.heartbeat_interval_ms",
      );
    }
  });

  it("keeps a message run's heartbeat interval and rejects a malformed one", async () => {
    const { messages, makeRequest } = createCloudThreadMessages();
    const row = {
      id: "msg_1",
      parent_id: null,
      height: 0,
      created_at: "2026-01-01T00:00:00.000Z",
      updated_at: "2026-01-01T00:00:00.000Z",
      format: "aui/v0",
      content: {},
    };
    const run = { status: "running", last_heartbeat_ms_ago: 1200 };

    makeRequest.mockResolvedValueOnce({
      messages: [{ ...row, run: { ...run, heartbeat_interval_ms: 5000 } }],
    });
    expect((await messages.list("t1")).messages[0]?.run).toEqual({
      ...run,
      heartbeat_interval_ms: 5000,
    });

    for (const heartbeat_interval_ms of ["5000", null, 0, -1]) {
      makeRequest.mockResolvedValueOnce({
        messages: [{ ...row, run: { ...run, heartbeat_interval_ms } }],
      });
      await expect(messages.list("t1")).rejects.toThrow(
        "messages[0].run.heartbeat_interval_ms",
      );
    }
  });
});
