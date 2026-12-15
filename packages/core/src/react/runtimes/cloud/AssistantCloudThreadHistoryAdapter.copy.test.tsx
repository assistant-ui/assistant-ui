// @vitest-environment jsdom

import { renderHook, waitFor } from "@testing-library/react";
import { AssistantCloud, CloudAPIError } from "assistant-cloud";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { ThreadAssistantMessage } from "../../../types/message";
import { useAssistantCloudThreadHistoryAdapter } from "./AssistantCloudThreadHistoryAdapter";
import { auiV0Encode } from "./auiV0";

const mocks = vi.hoisted(() => ({
  aui: undefined as unknown as import("@assistant-ui/store").AssistantClient,
}));

vi.mock("@assistant-ui/store", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@assistant-ui/store")>()),
  useAui: () => mocks.aui,
}));

const makeClient = () => {
  const live = {
    source: "threads",
    getState: () => ({ id: "local-thread", remoteId: "cloud-thread" }),
    initialize: vi.fn().mockResolvedValue({ remoteId: "cloud-thread" }),
  };
  const keyed = {
    source: "threads",
    getState: () => ({ id: "local-thread", remoteId: "cloud-thread" }),
    initialize: vi.fn().mockResolvedValue({ remoteId: "cloud-thread" }),
  };
  const item = vi.fn(() => keyed);
  mocks.aui = {
    threadListItem: live,
    threads: {
      item,
      getState: () => ({
        mainThreadId: "local-thread",
        threadItems: [{ id: "local-thread", remoteId: "cloud-thread" }],
      }),
    },
    thread: { getState: () => ({ isEmpty: false, suggestions: [] }) },
    on: () => () => {},
    subscribe: () => () => {},
  } as unknown as import("@assistant-ui/store").AssistantClient;
  return { live, keyed, item };
};

const makeCloud = (
  telemetry: { enabled?: boolean; messages?: boolean } = {},
) => {
  const list = vi.fn().mockResolvedValue({ messages: [] });
  const create = vi.fn().mockImplementation(async () => ({
    message_id: `cloud-${create.mock.calls.length}`,
  }));
  const feedback = vi.fn().mockResolvedValue({
    feedback_id: "feedback-1",
    type: "positive",
  });
  const report = vi.fn().mockResolvedValue(undefined);
  const { messages } = new AssistantCloud({
    baseUrl: "https://cloud.test",
    anonymous: true,
  }).threads;
  const cloud = {
    telemetry: { enabled: true, ...telemetry },
    threads: { messages: Object.assign(messages, { list, create, feedback }) },
    runs: { report },
    events: { track: vi.fn() },
  } as unknown as AssistantCloud;
  return { cloud, list, create, feedback, report };
};

const message = (id: string): ThreadAssistantMessage => ({
  id,
  role: "assistant",
  content: [{ type: "text", text: id }],
  status: { type: "complete", reason: "stop" },
  createdAt: new Date(0),
  metadata: {
    unstable_state: null,
    unstable_annotations: [],
    unstable_data: [],
    steps: [],
    custom: {},
  },
});

const row = (
  externalId: string,
  cloudId: string,
  content = auiV0Encode(message(externalId)),
) => ({
  id: cloudId,
  external_id: externalId,
  parent_id: null,
  height: 0,
  created_at: new Date(0),
  updated_at: new Date(0),
  format: "aui/v0",
  content,
});

afterEach(() => {
  vi.restoreAllMocks();
});

describe("Assistant Cloud backend transcript copy", () => {
  it("copies changed messages oldest first with external parents and no run report", async () => {
    const { keyed, item } = makeClient();
    const { cloud, list, create, report } = makeCloud();
    const { result } = renderHook(() =>
      useAssistantCloudThreadHistoryAdapter({ current: cloud }),
    );
    const branch = [message("a"), message("b"), message("c")];

    await result.current.unstable_copy!(branch, ["b", "c"]);

    expect(item).toHaveBeenCalledWith({ id: "local-thread" });
    expect(keyed.initialize).toHaveBeenCalledOnce();
    expect(list).toHaveBeenCalledWith("cloud-thread", { limit: 200 });
    expect(create.mock.calls.map(([, body]) => body)).toMatchObject([
      { external_id: "a", parent_id: null },
      { external_id: "b", parent_external_id: "a", parent_id: null },
      { external_id: "c", parent_external_id: "b", parent_id: null },
    ]);
    expect(create.mock.calls[0]![1]).not.toHaveProperty("parent_external_id");
    expect(report).not.toHaveBeenCalled();

    await result.current.unstable_copy!(branch, ["c"]);
    expect(list).toHaveBeenCalledOnce();
    expect(create.mock.calls.map(([, body]) => body.external_id)).toEqual([
      "a",
      "b",
      "c",
      "c",
    ]);
  });

  it("copies through an assistant-cloud 0.2 client, whose messages have no listPages", async () => {
    makeClient();
    const list = vi.fn().mockResolvedValue({ messages: [row("a", "cloud-a")] });
    const create = vi.fn().mockResolvedValue({ message_id: "cloud-b" });
    const cloud = {
      telemetry: { enabled: true },
      threads: {
        messages: {
          list,
          create,
          update: vi.fn(),
          delete: vi.fn(),
          feedback: vi.fn(),
        },
      },
      runs: { report: vi.fn() },
      events: { track: vi.fn() },
    } as unknown as AssistantCloud;
    const { result } = renderHook(() =>
      useAssistantCloudThreadHistoryAdapter({ current: cloud }),
    );

    await result.current.unstable_copy!([message("a"), message("b")], ["b"]);

    expect(list).toHaveBeenCalledWith("cloud-thread", { limit: 200 });
    expect(create.mock.calls.map(([, body]) => body)).toMatchObject([
      { external_id: "b", parent_external_id: "a" },
    ]);
  });

  it("skips and then closes on refusals from an assistant-cloud 0.2 client's own CloudAPIError", async () => {
    class OtherCopyCloudAPIError extends Error {
      readonly status: number;

      constructor(message: string, status: number) {
        super(message);
        this.status = status;
        this.name = "CloudAPIError";
      }
    }
    makeClient();
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    const list = vi.fn().mockResolvedValue({ messages: [row("a", "cloud-a")] });
    const create = vi.fn(
      async (
        _threadId: string,
        body: { external_id: string; parent_external_id?: string },
      ) => {
        if (body.external_id === "b") {
          throw new OtherCopyCloudAPIError(
            "Content exceeds the maximum length",
            400,
          );
        }
        if (body.external_id === "d") {
          throw new OtherCopyCloudAPIError("Thread not found", 404);
        }
        return { message_id: `cloud-${body.external_id}` };
      },
    );
    const cloud = {
      telemetry: { enabled: true },
      threads: {
        messages: {
          list,
          create,
          update: vi.fn(),
          delete: vi.fn(),
          feedback: vi.fn(),
        },
      },
      runs: { report: vi.fn() },
      events: { track: vi.fn() },
    } as unknown as AssistantCloud;
    const { result } = renderHook(() =>
      useAssistantCloudThreadHistoryAdapter({ current: cloud }),
    );
    const branch = [message("a"), message("b"), message("c"), message("d")];

    await result.current.unstable_copy!(branch, ["b", "c"]);
    await result.current.unstable_copy!(branch, ["d"]);
    await result.current.unstable_copy!(branch, ["d"]);

    expect(
      create.mock.calls.map(([, body]) => [
        body.external_id,
        body.parent_external_id,
      ]),
    ).toEqual([
      ["b", "a"],
      ["c", "a"],
      ["d", "c"],
    ]);
    expect(warn).toHaveBeenCalledTimes(2);
    expect(warn.mock.calls.map(([text]) => text)).toEqual([
      "[assistant-ui] The cloud refused the copy of message b; the dashboard shows the conversation without it.",
      "[assistant-ui] The cloud refused copies to thread cloud-thread; the dashboard shows the conversation as far as it was copied.",
    ]);
  });

  it("backfills missing ancestors, skips stored messages, and maps feedback", async () => {
    makeClient();
    const { cloud, list, create, feedback } = makeCloud();
    list.mockResolvedValueOnce({ messages: [row("a", "stored-a")] });
    const { result } = renderHook(() =>
      useAssistantCloudThreadHistoryAdapter({ current: cloud }),
    );
    const branch = [message("a"), message("b"), message("c")];

    await result.current.unstable_copy!(branch, ["c"]);

    expect(create.mock.calls.map(([, body]) => body.external_id)).toEqual([
      "b",
      "c",
    ]);
    expect(create.mock.calls[0]![1].parent_external_id).toBe("a");
    result.current.feedback.submit({
      message: branch[2]!,
      type: "positive",
    });
    await waitFor(() => expect(feedback).toHaveBeenCalledOnce());
    expect(feedback).toHaveBeenCalledWith("cloud-thread", "cloud-2", {
      type: "positive",
    });
  });

  it("merges stored interaction logs into a changed tool call without duplicates", async () => {
    makeClient();
    const { cloud, list, create } = makeCloud();
    const first = {
      type: "action" as const,
      occurredAt: 1,
      payload: { choice: "a" },
    };
    const second = {
      type: "action" as const,
      occurredAt: 2,
      payload: { choice: "b" },
    };
    const toolMessage = (entries: (typeof first)[]) => ({
      ...message("a"),
      content: [
        {
          type: "tool-call" as const,
          toolCallId: "call-1",
          toolName: "choose",
          args: {},
          argsText: "{}",
          unstable_interactions: { entries },
        },
      ],
    });
    list.mockResolvedValueOnce({
      messages: [row("a", "stored-a", auiV0Encode(toolMessage([first])))],
    });
    const { result } = renderHook(() =>
      useAssistantCloudThreadHistoryAdapter({ current: cloud }),
    );

    await result.current.unstable_copy!([toolMessage([first, second])], ["a"]);

    expect(create).toHaveBeenCalledOnce();
    expect(
      create.mock.calls[0]![1].content.content[0].unstable_interactions,
    ).toEqual({ entries: [first, second] });
  });

  it.each([{ enabled: false }, { messages: false }])(
    "offers no copy when telemetry is disabled by %o",
    async (telemetry) => {
      makeClient();
      const { cloud } = makeCloud(telemetry);
      const { result } = renderHook(() =>
        useAssistantCloudThreadHistoryAdapter({ current: cloud }),
      );

      expect(result.current.unstable_copy).toBeUndefined();
    },
  );

  it("offers the copy for a cloud without telemetry settings", () => {
    makeClient();
    const { cloud } = makeCloud();
    delete (cloud as { telemetry?: unknown }).telemetry;
    const { result } = renderHook(() =>
      useAssistantCloudThreadHistoryAdapter({ current: cloud }),
    );

    expect(result.current.unstable_copy).toBeTypeOf("function");
  });

  it("skips a message the cloud refuses and copies the later ones without it", async () => {
    makeClient();
    const { cloud, create } = makeCloud();
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    create.mockImplementation(
      async (_threadId: string, body: { external_id: string }) => {
        if (body.external_id === "b") {
          throw new CloudAPIError("Content exceeds the maximum length", 400);
        }
        return { message_id: `cloud-${body.external_id}` };
      },
    );
    const { result } = renderHook(() =>
      useAssistantCloudThreadHistoryAdapter({ current: cloud }),
    );
    const branch = [message("a"), message("b"), message("c")];

    await result.current.unstable_copy!(branch, ["a", "b", "c"]);
    await result.current.unstable_copy!(branch, ["c"]);
    await result.current.unstable_copy!(branch, ["b"]);

    expect(
      create.mock.calls.map(([, body]) => [
        body.external_id,
        body.parent_external_id,
      ]),
    ).toEqual([
      ["a", undefined],
      ["b", "a"],
      ["c", "a"],
      ["c", "a"],
      ["b", "a"],
    ]);
    expect(warn).toHaveBeenCalledTimes(2);
  });

  it.each([402, 404])(
    "stops copying a thread whose first message the cloud refuses (%i)",
    async (status) => {
      makeClient();
      const { cloud, create } = makeCloud();
      const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
      create.mockRejectedValue(new CloudAPIError("Refused", status));
      const { result } = renderHook(() =>
        useAssistantCloudThreadHistoryAdapter({ current: cloud }),
      );
      const branch = [message("a"), message("b"), message("c")];

      await result.current.unstable_copy!(branch, ["a", "b", "c"]);
      await result.current.unstable_copy!(branch, ["c"]);

      expect(create).toHaveBeenCalledOnce();
      expect(warn).toHaveBeenCalledOnce();
    },
  );

  it("stops copying a thread after two refusals and no accepted message", async () => {
    makeClient();
    const { cloud, create } = makeCloud();
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    create.mockRejectedValue(
      new CloudAPIError("Unrecognized key: external_id", 400),
    );
    const { result } = renderHook(() =>
      useAssistantCloudThreadHistoryAdapter({ current: cloud }),
    );
    const branch = [message("a"), message("b"), message("c")];

    await result.current.unstable_copy!(branch, ["a", "b", "c"]);
    await result.current.unstable_copy!(branch, ["c"]);

    expect(create.mock.calls.map(([, body]) => body.external_id)).toEqual([
      "a",
      "b",
    ]);
    expect(warn).toHaveBeenCalledTimes(2);
  });

  it("keeps copying after an oversized first message", async () => {
    makeClient();
    const { cloud, create } = makeCloud();
    vi.spyOn(console, "warn").mockImplementation(() => {});
    create.mockImplementation(
      async (_threadId: string, body: { external_id: string }) => {
        if (body.external_id === "a") {
          throw new CloudAPIError("Content exceeds the maximum length", 400);
        }
        return { message_id: `cloud-${body.external_id}` };
      },
    );
    const { result } = renderHook(() =>
      useAssistantCloudThreadHistoryAdapter({ current: cloud }),
    );
    const branch = [message("a"), message("b"), message("c")];

    await result.current.unstable_copy!(branch, ["a", "b", "c"]);

    expect(
      create.mock.calls.map(([, body]) => [
        body.external_id,
        body.parent_external_id,
      ]),
    ).toEqual([
      ["a", undefined],
      ["b", undefined],
      ["c", "b"],
    ]);
  });

  it("stops copying a thread the cloud reports gone after it stored earlier messages", async () => {
    makeClient();
    const { cloud, create } = makeCloud();
    vi.spyOn(console, "warn").mockImplementation(() => {});
    create
      .mockResolvedValueOnce({ message_id: "cloud-a" })
      .mockRejectedValueOnce(new CloudAPIError("Thread not found", 404));
    const { result } = renderHook(() =>
      useAssistantCloudThreadHistoryAdapter({ current: cloud }),
    );
    const branch = [message("a"), message("b"), message("c")];

    await result.current.unstable_copy!(branch, ["a", "b", "c"]);
    await result.current.unstable_copy!(branch, ["c"]);

    expect(create.mock.calls.map(([, body]) => body.external_id)).toEqual([
      "a",
      "b",
    ]);
  });

  it.each([401, 403, 408, 429])(
    "stops at a message the cloud cannot take right now (%i)",
    async (status) => {
      makeClient();
      const { cloud, create } = makeCloud();
      create
        .mockResolvedValueOnce({ message_id: "cloud-a" })
        .mockRejectedValueOnce(new CloudAPIError("Try again later", status));
      const { result } = renderHook(() =>
        useAssistantCloudThreadHistoryAdapter({ current: cloud }),
      );

      await expect(
        result.current.unstable_copy!([message("a"), message("b")], ["b"]),
      ).rejects.toThrow("Try again later");
    },
  );

  it("stops on a failed write and retries from that message", async () => {
    makeClient();
    const { cloud, create } = makeCloud();
    create
      .mockResolvedValueOnce({ message_id: "cloud-a" })
      .mockRejectedValueOnce(new Error("write failed"));
    const { result } = renderHook(() =>
      useAssistantCloudThreadHistoryAdapter({ current: cloud }),
    );
    const branch = [message("a"), message("b"), message("c")];

    await expect(result.current.unstable_copy!(branch, ["c"])).rejects.toThrow(
      "write failed",
    );
    await result.current.unstable_copy!(branch, ["c"]);

    expect(create.mock.calls.map(([, body]) => body.external_id)).toEqual([
      "a",
      "b",
      "b",
      "c",
    ]);
  });

  it("pages the stored inventory with the last cloud message id", async () => {
    makeClient();
    const { cloud, list, create } = makeCloud();
    list
      .mockResolvedValueOnce({
        messages: Array.from({ length: 200 }, (_, index) =>
          row(`stored-${index}`, `cloud-${index}`),
        ),
      })
      .mockResolvedValueOnce({ messages: [row("a", "cloud-a")] });
    const { result } = renderHook(() =>
      useAssistantCloudThreadHistoryAdapter({ current: cloud }),
    );

    await result.current.unstable_copy!([message("a"), message("b")], ["b"]);

    expect(list.mock.calls).toEqual([
      ["cloud-thread", { limit: 200 }],
      ["cloud-thread", { limit: 200, after: "cloud-199" }],
    ]);
    expect(create.mock.calls.map(([, body]) => body.external_id)).toEqual([
      "b",
    ]);
  });

  it("follows has_more past a short inventory page", async () => {
    makeClient();
    const { cloud, list, create } = makeCloud();
    list
      .mockResolvedValueOnce({
        messages: [row("stored-0", "cloud-0")],
        has_more: true,
        next_cursor: "cursor-0",
      })
      .mockResolvedValueOnce({
        messages: [row("a", "cloud-a")],
        has_more: false,
        next_cursor: null,
      });
    const { result } = renderHook(() =>
      useAssistantCloudThreadHistoryAdapter({ current: cloud }),
    );

    await result.current.unstable_copy!([message("a"), message("b")], ["b"]);

    expect(list.mock.calls).toEqual([
      ["cloud-thread", { limit: 200 }],
      ["cloud-thread", { limit: 200, after: "cursor-0" }],
    ]);
    // "a" was on the second page, so only "b" is written.
    expect(create.mock.calls.map(([, body]) => body.external_id)).toEqual([
      "b",
    ]);
  });

  it("follows next_cursor past an empty inventory page", async () => {
    makeClient();
    const { cloud, list, create } = makeCloud();
    list
      .mockResolvedValueOnce({
        messages: [],
        has_more: true,
        next_cursor: "cursor-0",
      })
      .mockResolvedValueOnce({
        messages: [row("a", "cloud-a")],
        has_more: false,
        next_cursor: null,
      });
    const { result } = renderHook(() =>
      useAssistantCloudThreadHistoryAdapter({ current: cloud }),
    );

    await result.current.unstable_copy!([message("a"), message("b")], ["b"]);

    expect(list.mock.calls).toEqual([
      ["cloud-thread", { limit: 200 }],
      ["cloud-thread", { limit: 200, after: "cursor-0" }],
    ]);
    expect(create.mock.calls.map(([, body]) => body.external_id)).toEqual([
      "b",
    ]);
  });

  it("ends the inventory walk when a cursor replays an earlier page", async () => {
    makeClient();
    const { cloud, list, create } = makeCloud();
    const page = (from: number) => ({
      messages: Array.from({ length: 200 }, (_, index) =>
        row(`stored-${from + index}`, `cloud-${from + index}`),
      ),
    });
    list.mockImplementation(
      async (_threadId: string, query: { after?: string }) => {
        if (list.mock.calls.length > 5) throw new Error("The walk repeats.");
        return query.after === "cloud-199" ? page(200) : page(0);
      },
    );
    const { result } = renderHook(() =>
      useAssistantCloudThreadHistoryAdapter({ current: cloud }),
    );

    await result.current.unstable_copy!([message("a")], ["a"]);

    expect(list.mock.calls.map(([, query]) => query.after)).toEqual([
      undefined,
      "cloud-199",
      "cloud-399",
    ]);
    expect(create.mock.calls.map(([, body]) => body.external_id)).toEqual([
      "a",
    ]);
  });

  it("leaves ids longer than 255 characters out of the branch", async () => {
    makeClient();
    const { cloud, create } = makeCloud();
    const { result } = renderHook(() =>
      useAssistantCloudThreadHistoryAdapter({ current: cloud }),
    );
    const longId = "x".repeat(256);

    await result.current.unstable_copy!(
      [message("a"), message(longId), message("b")],
      ["b"],
    );

    expect(create.mock.calls.map(([, body]) => body.external_id)).toEqual([
      "a",
      "b",
    ]);
    expect(create.mock.calls[1]![1].parent_external_id).toBe("a");
  });
});
