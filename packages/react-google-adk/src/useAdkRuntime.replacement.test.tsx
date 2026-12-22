// @vitest-environment jsdom

import { act, render, waitFor } from "@testing-library/react";
import { type FC } from "react";
import { describe, expect, it, onTestFinished, vi } from "vitest";
import { AssistantRuntimeProvider } from "@assistant-ui/core/react";
import type {
  AssistantRuntime,
  RemoteThreadListAdapter,
} from "@assistant-ui/core";
import { createAdkStream } from "./AdkClient";
import { useAdkRuntime } from "./useAdkRuntime";
import type {
  AdkEvent,
  AdkMessage,
  AdkStreamCallback,
  AdkThreadSnapshot,
} from "./types";
import { settleOutsideAct } from "./tests/settleOutsideAct";

const makeThreadListAdapter = (): RemoteThreadListAdapter => ({
  list: vi.fn(async () => ({
    threads: [
      {
        status: "regular" as const,
        remoteId: "adk-1",
        externalId: "adk-1",
        title: "ADK session",
      },
    ],
  })),
  initialize: vi.fn(async () => ({
    remoteId: "adk-1",
    externalId: "adk-1",
  })),
  rename: vi.fn(async () => {}),
  archive: vi.fn(async () => {}),
  unarchive: vi.fn(async () => {}),
  delete: vi.fn(async () => {}),
  generateTitle: vi.fn(async () => new ReadableStream() as never),
  fetch: vi.fn(async () => ({
    status: "regular" as const,
    remoteId: "adk-1",
    externalId: "adk-1",
    title: "ADK session",
  })),
});

const deferred = () => {
  let resolve!: () => void;
  const promise = new Promise<void>((r) => {
    resolve = r;
  });
  return { promise, resolve };
};

describe("useAdkRuntime replacement runs", () => {
  it.each([
    { label: "events after cancellation", cancelFirst: true, failFirst: false },
    {
      label: "events without cancellation",
      cancelFirst: false,
      failFirst: false,
    },
    {
      label: "errors without cancellation",
      cancelFirst: false,
      failFirst: true,
    },
  ])("ignores superseded run $label", async ({ cancelFirst, failFirst }) => {
    const gates = [deferred(), deferred()];
    const resumed = [deferred(), deferred()];
    let calls = 0;
    const stream = vi.fn(async function* (): AsyncGenerator<AdkEvent> {
      const call = calls++;
      await gates[call]!.promise;
      resumed[call]!.resolve();
      if (call === 0 && failFirst) throw new Error("stale run failed");
      yield {
        id: `event-${call}`,
        invocationId: `run-${call}`,
        author: "agent",
        content: { role: "model", parts: [{ text: `done-${call}` }] },
      };
    });
    const sessionAdapter = makeThreadListAdapter();
    const capture: { runtime: AssistantRuntime | null } = { runtime: null };

    const Inner: FC = () => {
      const runtime = useAdkRuntime({
        stream,
        sessionAdapter,
        unstable_allowCancellation: true,
      });
      capture.runtime = runtime;
      return (
        <AssistantRuntimeProvider runtime={runtime}>
          {null}
        </AssistantRuntimeProvider>
      );
    };

    await act(async () => {
      render(<Inner />);
    });
    await waitFor(() => expect(capture.runtime).not.toBeNull());
    await settleOutsideAct(() =>
      capture.runtime!.threads.switchToThread("adk-1"),
    );

    act(() => {
      capture.runtime!.thread.append({
        role: "user",
        content: [{ type: "text", text: "first" }],
      });
    });
    await waitFor(() => expect(stream).toHaveBeenCalledTimes(1));

    await act(async () => {
      if (cancelFirst) await capture.runtime!.thread.cancelRun();
      capture.runtime!.thread.append({
        role: "user",
        content: [{ type: "text", text: "second" }],
      });
    });
    await waitFor(() => expect(stream).toHaveBeenCalledTimes(2));

    await act(async () => {
      gates[0]!.resolve();
      await resumed[0]!.promise;
    });

    const messagesAfterFirstSettles = JSON.stringify(
      capture.runtime!.thread.getState().messages,
    );
    expect(messagesAfterFirstSettles).toContain("second");
    expect(messagesAfterFirstSettles).not.toContain("done-0");
    expect(capture.runtime!.thread.getState().isRunning).toBe(true);

    await act(async () => {
      gates[1]!.resolve();
      await resumed[1]!.promise;
    });
    expect(
      JSON.stringify(capture.runtime!.thread.getState().messages),
    ).toContain("done-1");
    expect(capture.runtime!.thread.getState().isRunning).toBe(false);
  });

  const mountWithCheckpoint = async (
    stream: AdkStreamCallback,
    getCheckpointId: (
      sessionId: string,
      parents: AdkMessage[],
    ) => Promise<string | null>,
    allowCancellation = false,
    load?: () => Promise<AdkThreadSnapshot>,
  ) => {
    const capture: { runtime: AssistantRuntime | null } = { runtime: null };
    const Inner: FC = () => {
      const runtime = useAdkRuntime({
        stream,
        sessionAdapter: makeThreadListAdapter(),
        getCheckpointId,
        unstable_allowCancellation: allowCancellation,
        ...(load ? { load } : {}),
      });
      capture.runtime = runtime;
      return (
        <AssistantRuntimeProvider runtime={runtime}>
          {null}
        </AssistantRuntimeProvider>
      );
    };
    await act(async () => {
      render(<Inner />);
    });
    await waitFor(() => expect(capture.runtime).not.toBeNull());
    await settleOutsideAct(() =>
      capture.runtime!.threads.switchToThread("adk-1"),
    );
    return capture.runtime!;
  };

  const loadRewindHistory = async (): Promise<AdkThreadSnapshot> => ({
    messages: [
      { type: "human", id: "q1", content: "first" },
      { type: "ai", id: "a1", content: "first answer" },
      { type: "human", id: "q2", content: "second" },
      { type: "ai", id: "a2", content: "old answer" },
      { type: "human", id: "q3", content: "later" },
    ],
  });

  const replaceSecondTurn = (
    runtime: AssistantRuntime,
    action: "edit" | "regenerate",
  ) =>
    act(async () => {
      if (action === "edit") {
        runtime.thread.append({
          role: "user",
          parentId: "a1",
          sourceId: "q2",
          content: [{ type: "text", text: "edited" }],
        });
      } else {
        runtime.thread.getMessageById("a2").reload();
      }
    });

  it.each(["edit", "regenerate"] as const)(
    "accepts a legacy proxy %s without a rewind header",
    async (action) => {
      const fetch = vi
        .fn<typeof globalThis.fetch>()
        .mockResolvedValue(
          new Response(
            'data: {"id":"fresh","author":"agent","content":{"role":"model","parts":[{"text":"new answer"}]}}\n\n',
            { headers: { "Content-Type": "text/event-stream" } },
          ),
        );
      vi.stubGlobal("fetch", fetch);
      onTestFinished(() => {
        vi.unstubAllGlobals();
      });
      const runtime = await mountWithCheckpoint(
        createAdkStream({ api: "/api/adk" }),
        async () => "inv-2",
        false,
        loadRewindHistory,
      );
      await replaceSecondTurn(runtime, action);
      await waitFor(() => expect(fetch).toHaveBeenCalledOnce());
      await waitFor(() =>
        expect(runtime.thread.getState().isRunning).toBe(false),
      );
      expect(
        runtime.thread.getState().messages.map((message) => message.content[0]),
      ).toMatchObject([
        { text: "first" },
        { text: "first answer" },
        { text: action === "edit" ? "edited" : "second" },
        { text: "new answer" },
      ]);
    },
  );

  it.each(["edit", "regenerate"] as const)(
    "restores the original thread for a rejected proxy %s",
    async (action) => {
      const fetch = vi.fn<typeof globalThis.fetch>().mockResolvedValue(
        new Response(
          'data: {"id":"stale","author":"agent","content":{"parts":[{"text":"wrong history"}]}}\n\n',
          {
            headers: {
              "Content-Type": "text/event-stream",
              "X-Assistant-UI-ADK-Rewound": "0",
            },
          },
        ),
      );
      vi.stubGlobal("fetch", fetch);
      onTestFinished(() => {
        vi.unstubAllGlobals();
      });
      const runtime = await mountWithCheckpoint(
        createAdkStream({ api: "/api/adk" }),
        async () => "inv-2",
        false,
        loadRewindHistory,
      );
      await replaceSecondTurn(runtime, action);
      await waitFor(() => expect(fetch).toHaveBeenCalledOnce());
      await waitFor(() =>
        expect(runtime.thread.getState().isRunning).toBe(false),
      );
      expect(runtime.thread.getState().messages.map((m) => m.id)).toEqual([
        "q1",
        "a1",
        "q2",
        "a2",
        "q3",
      ]);
    },
  );

  it.each(["edit", "regenerate"] as const)(
    "rewinds a direct %s and sends its user input once",
    async (action) => {
      onTestFinished(() => {
        vi.unstubAllGlobals();
      });
      const fetch = vi
        .fn<typeof globalThis.fetch>()
        .mockImplementation(async (url) =>
          String(url).endsWith("/rewind")
            ? Response.json({
                id: "adk-1",
                events: [
                  {
                    id: "stored-1",
                    invocationId: "inv-1",
                    author: "user",
                    content: { parts: [{ text: "first" }] },
                  },
                  {
                    id: "stored-2",
                    invocationId: "inv-2",
                    author: "user",
                    content: { parts: [{ text: "second" }] },
                    customMetadata: { assistant_ui_message_id: "q2" },
                  },
                  {
                    author: "user",
                    actions: { rewindBeforeInvocationId: "inv-2" },
                  },
                ],
              })
            : new Response(
                'data: {"id":"new","author":"agent","content":{"parts":[{"text":"new answer"}]}}\n\n',
                { headers: { "Content-Type": "text/event-stream" } },
              ),
        );
      vi.stubGlobal("fetch", fetch);
      const getCheckpointId = vi.fn(
        async (_sessionId: string, _parents: AdkMessage[]) => "inv-2",
      );
      const runtime = await mountWithCheckpoint(
        createAdkStream({ api: "/adk", appName: "app", userId: "user" }),
        getCheckpointId,
        false,
        loadRewindHistory,
      );
      await replaceSecondTurn(runtime, action);
      await waitFor(() => expect(getCheckpointId).toHaveBeenCalledOnce());
      await waitFor(() =>
        expect(runtime.thread.getState().isRunning).toBe(false),
      );
      expect(fetch.mock.calls.map(([url]) => url)).toEqual([
        "/adk/apps/app/users/user/sessions/adk-1/rewind",
        "/adk/run_sse",
      ]);
      const [sessionId, parents] = getCheckpointId.mock.calls[0]!;
      expect(sessionId).toBe("adk-1");
      expect(parents.map((message) => message.id)).toEqual(
        action === "edit" ? ["q1", "a1"] : ["q1", "a1", "q2"],
      );
      const text = action === "edit" ? "edited" : "second";
      const messages = runtime.thread.getState().messages;
      expect(messages.map((message) => message.content[0])).toMatchObject([
        { text: "first" },
        { text: "first answer" },
        { text },
        { text: "new answer" },
      ]);
      expect(JSON.parse(fetch.mock.calls[1]![1]!.body as string)).toMatchObject(
        {
          newMessage: { role: "user", parts: [{ text }] },
          customMetadata: { assistant_ui_message_id: messages[2]!.id },
        },
      );
    },
  );

  it.each([
    ["edit", "failure"],
    ["regenerate", "failure"],
    ["edit", "cancel"],
    ["regenerate", "cancel"],
  ] as const)(
    "keeps the rewind after direct %s on %s before the first event",
    async (action, outcome) => {
      const run = deferred();
      const fetch = vi
        .fn<typeof globalThis.fetch>()
        .mockResolvedValueOnce(
          Response.json({
            events: [
              {
                id: "q2",
                author: "user",
                invocationId: "inv-2",
                content: { parts: [{ text: "second" }] },
              },
            ],
          }),
        )
        .mockImplementationOnce(async () => {
          await run.promise;
          return new Response(null, { status: 503 });
        });
      vi.stubGlobal("fetch", fetch);
      onTestFinished(() => {
        vi.unstubAllGlobals();
      });
      const runtime = await mountWithCheckpoint(
        createAdkStream({ api: "/adk", appName: "app", userId: "user" }),
        async () => "inv-2",
        true,
        loadRewindHistory,
      );
      await replaceSecondTurn(runtime, action);
      await waitFor(() =>
        expect(fetch.mock.calls.map(([url]) => url)).toEqual([
          "/adk/apps/app/users/user/sessions/adk-1/rewind",
          "/adk/run_sse",
        ]),
      );
      await act(async () => {
        if (outcome === "cancel") await runtime.thread.cancelRun();
        run.resolve();
      });
      await waitFor(() =>
        expect(runtime.thread.getState().isRunning).toBe(false),
      );
      const ids = runtime.thread
        .getState()
        .messages.map((message) => message.id);
      expect(ids.slice(0, 2)).toEqual(["q1", "a1"]);
      expect(ids).not.toContain("a2");
      expect(ids).not.toContain("q3");
      if (action === "edit") expect(ids).not.toContain("q2");
    },
  );

  it("keeps one user message and no extra branch when the first ADK event is delayed", async () => {
    const firstEvent = deferred();
    const stream = vi.fn(async function* (
      _messages: AdkMessage[],
    ): AsyncGenerator<AdkEvent> {
      await firstEvent.promise;
      yield {
        id: "stored-agent",
        invocationId: "run-1",
        author: "agent",
        content: { parts: [{ text: "Hello" }] },
      };
    });
    const runtime = await mountWithCheckpoint(stream, async () => null);
    act(() => {
      runtime.thread.append({
        role: "user",
        content: [{ type: "text", text: "Hi" }],
      });
    });
    await waitFor(() => expect(stream).toHaveBeenCalledOnce());
    const sentUser = stream.mock.calls[0]![0].find(
      (message) => message.type === "human",
    )!;
    expect(runtime.thread.getState().messages[0]?.id).toBe(sentUser.id);

    await act(async () => {
      firstEvent.resolve();
    });
    await waitFor(() =>
      expect(runtime.thread.getState().isRunning).toBe(false),
    );
    expect(
      runtime.thread.getState().messages.map((message) => message.id),
    ).toEqual([sentUser.id, "run-1:ai"]);
    expect(
      runtime.thread.export().messages.map(({ message }) => message.id),
    ).toEqual([sentUser.id, "run-1:ai"]);
    expect(
      runtime.thread.getMessageById(sentUser.id).getState().branchCount,
    ).toBe(1);
  });

  it("starts one run with both staged messages", async () => {
    const stream = vi.fn(async function* (
      _messages: AdkMessage[],
    ): AsyncGenerator<AdkEvent> {});
    const runtime = await mountWithCheckpoint(stream, async () => null);

    await act(async () => {
      runtime.thread.append({
        role: "user",
        content: [{ type: "text", text: "first" }],
        startRun: false,
      });
    });
    await act(async () => {
      runtime.thread.append({
        role: "user",
        content: [{ type: "text", text: "second" }],
        startRun: false,
      });
    });
    const parentId = runtime.thread.getState().messages[1]!.id;

    await act(async () => {
      await runtime.thread.startRun({ parentId });
    });

    expect(stream).toHaveBeenCalledTimes(1);
    expect(stream.mock.calls[0]![0]).toMatchObject([
      { type: "human", content: "first" },
      { type: "human", content: "second" },
    ]);
  });

  it("removes a user turn when its request fails before the first event", async () => {
    const failure = new Error("ADK request failed: 409 Conflict");
    const consoleError = vi
      .spyOn(console, "error")
      .mockImplementation(() => {});
    try {
      const stream = vi.fn(async function* (): AsyncGenerator<AdkEvent> {
        throw failure;
      });
      const previousMessages: AdkMessage[] = [
        { id: "u0", type: "human", content: "first" },
        { id: "a0", type: "ai", content: "first answer" },
        { id: "u1", type: "human", content: "second" },
        { id: "a1", type: "ai", content: "second answer" },
      ];
      const runtime = await mountWithCheckpoint(
        stream,
        async () => null,
        false,
        async () => ({ messages: previousMessages }),
      );
      await waitFor(() =>
        expect(runtime.thread.getState().messages.map(({ id }) => id)).toEqual([
          "u0",
          "a0",
          "u1",
          "a1",
        ]),
      );

      await act(async () => {
        await runtime.thread.append({
          role: "user",
          content: [{ type: "text", text: "hello" }],
        });
      });

      expect(stream).toHaveBeenCalledOnce();
      expect(consoleError).toHaveBeenCalledWith(
        "[assistant-ui] Message append failed",
        failure,
      );
      expect(runtime.thread.getState().messages.map(({ id }) => id)).toEqual([
        "u0",
        "a0",
        "u1",
        "a1",
      ]);
    } finally {
      consoleError.mockRestore();
    }
  });

  it("starts an edit made while a run streams from the truncated thread", async () => {
    const releaseStale = deferred();
    const checkpoint = deferred();
    let calls = 0;
    const stream = vi.fn(async function* (): AsyncGenerator<AdkEvent> {
      const call = calls++;
      if (call === 0) {
        yield {
          id: "stale-1",
          invocationId: "run-0",
          author: "agent",
          content: { role: "model", parts: [{ text: "stale partial" }] },
        };
        await releaseStale.promise;
        yield {
          id: "stale-2",
          invocationId: "run-0",
          author: "agent",
          content: { role: "model", parts: [{ text: "stale late" }] },
        };
        return;
      }
      yield {
        id: "fresh",
        invocationId: "run-1",
        author: "agent",
        content: { role: "model", parts: [{ text: "fresh answer" }] },
      };
    });
    const runtime = await mountWithCheckpoint(stream, async () => {
      await checkpoint.promise;
      return "cp-1";
    });

    act(() => {
      runtime.thread.append({
        role: "user",
        content: [{ type: "text", text: "original question" }],
      });
    });
    await waitFor(() =>
      expect(JSON.stringify(runtime.thread.getState().messages)).toContain(
        "stale partial",
      ),
    );
    const original = runtime.thread.getState().messages[0]!;

    await act(async () => {
      runtime.thread.append({
        role: "user",
        parentId: null,
        sourceId: original.id,
        content: [{ type: "text", text: "edited question" }],
      });
    });
    await act(async () => {
      releaseStale.resolve();
      await Promise.resolve();
    });
    await act(async () => {
      checkpoint.resolve();
    });
    await waitFor(() =>
      expect(runtime.thread.getState().isRunning).toBe(false),
    );

    const messages = JSON.stringify(runtime.thread.getState().messages);
    expect(messages).toContain("edited question");
    expect(messages).toContain("fresh answer");
    expect(messages).not.toContain("original question");
    expect(messages).not.toContain("stale");
  });

  it("starts a reload made while a run streams from the truncated thread", async () => {
    const releaseStale = deferred();
    const checkpoint = deferred();
    let calls = 0;
    const stream = vi.fn(async function* (): AsyncGenerator<AdkEvent> {
      const call = calls++;
      if (call === 0) {
        yield {
          id: "stale-1",
          invocationId: "run-0",
          author: "agent",
          content: { role: "model", parts: [{ text: "stale partial" }] },
        };
        await releaseStale.promise;
        yield {
          id: "stale-2",
          invocationId: "run-0",
          author: "agent",
          content: { role: "model", parts: [{ text: "stale late" }] },
        };
        return;
      }
      yield {
        id: "fresh",
        invocationId: "run-1",
        author: "agent",
        content: { role: "model", parts: [{ text: "fresh answer" }] },
      };
    });
    const runtime = await mountWithCheckpoint(stream, async () => {
      await checkpoint.promise;
      return "cp-1";
    });

    act(() => {
      runtime.thread.append({
        role: "user",
        content: [{ type: "text", text: "original question" }],
      });
    });
    await waitFor(() =>
      expect(JSON.stringify(runtime.thread.getState().messages)).toContain(
        "stale partial",
      ),
    );
    const answer = runtime.thread.getState().messages[1]!;

    await act(async () => {
      runtime.thread.getMessageById(answer.id).reload();
    });
    expect(runtime.thread.getState().isRunning).toBe(true);
    await act(async () => {
      releaseStale.resolve();
      await Promise.resolve();
    });
    const duringLookup = JSON.stringify(runtime.thread.getState().messages);
    expect(duringLookup).toContain("original question");
    expect(duringLookup).not.toContain("stale");
    await act(async () => {
      checkpoint.resolve();
    });
    await waitFor(() =>
      expect(runtime.thread.getState().isRunning).toBe(false),
    );

    expect(stream).toHaveBeenCalledTimes(2);
    expect(stream.mock.calls[1]).toEqual([
      [],
      expect.objectContaining({ checkpointId: "cp-1" }),
    ]);
    const messages = JSON.stringify(runtime.thread.getState().messages);
    expect(messages).toContain("original question");
    expect(messages).toContain("fresh answer");
    expect(messages).not.toContain("stale");
  });

  it("reports the thread running while an edit looks up its checkpoint", async () => {
    const checkpoint = deferred();
    const stream = vi.fn(async function* (): AsyncGenerator<AdkEvent> {
      yield {
        id: "answer",
        invocationId: "run",
        author: "agent",
        content: { role: "model", parts: [{ text: "answer" }] },
      };
    });
    const runtime = await mountWithCheckpoint(stream, async () => {
      await checkpoint.promise;
      return "cp-1";
    });

    await act(async () => {
      runtime.thread.append({
        role: "user",
        content: [{ type: "text", text: "question" }],
      });
    });
    await waitFor(() =>
      expect(runtime.thread.getState().isRunning).toBe(false),
    );
    const original = runtime.thread.getState().messages[0]!;

    await act(async () => {
      runtime.thread.append({
        role: "user",
        parentId: null,
        sourceId: original.id,
        content: [{ type: "text", text: "edited question" }],
      });
    });
    expect(runtime.thread.getState().isRunning).toBe(true);
    expect(runtime.thread.getState().messages[0]!.content).toEqual([
      expect.objectContaining({ text: "edited question" }),
    ]);

    await act(async () => {
      checkpoint.resolve();
    });
    await waitFor(() =>
      expect(runtime.thread.getState().isRunning).toBe(false),
    );
    expect(stream).toHaveBeenCalledTimes(2);
    expect(
      runtime.thread
        .getState()
        .messages.map((m) => (m.content[0] as { text: string }).text),
    ).toEqual(["edited question", "answer"]);
  });

  it("stops an edit that is still looking up its checkpoint", async () => {
    const checkpoint = deferred();
    const stream = vi.fn(async function* (): AsyncGenerator<AdkEvent> {
      yield {
        id: "answer",
        invocationId: "run",
        author: "agent",
        content: { role: "model", parts: [{ text: "answer" }] },
      };
    });
    const runtime = await mountWithCheckpoint(
      stream,
      async () => {
        await checkpoint.promise;
        return "cp-1";
      },
      true,
    );

    await act(async () => {
      runtime.thread.append({
        role: "user",
        content: [{ type: "text", text: "question" }],
      });
    });
    await waitFor(() =>
      expect(runtime.thread.getState().isRunning).toBe(false),
    );
    const original = runtime.thread.getState().messages[0]!;

    await act(async () => {
      runtime.thread.append({
        role: "user",
        parentId: null,
        sourceId: original.id,
        content: [{ type: "text", text: "edited question" }],
      });
    });
    expect(runtime.thread.getState().isRunning).toBe(true);

    await act(async () => {
      runtime.thread.cancelRun();
    });
    expect(runtime.thread.getState().isRunning).toBe(false);
    await act(async () => {
      checkpoint.resolve();
    });
    expect(stream).toHaveBeenCalledTimes(1);
    expect(
      runtime.thread
        .getState()
        .messages.map((m) => (m.content[0] as { text: string }).text),
    ).toEqual(["question", "answer"]);
  });

  const reloadAndStop = async () => {
    const checkpoint = deferred();
    let calls = 0;
    const stream = vi.fn(async function* (): AsyncGenerator<AdkEvent> {
      const call = calls++;
      yield {
        id: `answer-${call}`,
        invocationId: `run-${call}`,
        author: "agent",
        content: { role: "model", parts: [{ text: `answer ${call}` }] },
      };
    });
    const getCheckpointId = vi.fn(async () => {
      await checkpoint.promise;
      return "cp-1";
    });
    const runtime = await mountWithCheckpoint(stream, getCheckpointId, true);

    await act(async () => {
      runtime.thread.append({
        role: "user",
        content: [{ type: "text", text: "question" }],
      });
    });
    await waitFor(() =>
      expect(runtime.thread.getState().isRunning).toBe(false),
    );
    const answer = runtime.thread.getState().messages[1]!;

    await act(async () => {
      runtime.thread.getMessageById(answer.id).reload();
    });
    expect(JSON.stringify(runtime.thread.getState().messages)).not.toContain(
      "answer 0",
    );
    expect(runtime.thread.getState().isRunning).toBe(true);

    await act(async () => {
      runtime.thread.cancelRun();
    });
    return { runtime, stream, checkpoint, getCheckpointId };
  };

  const texts = (runtime: AssistantRuntime) =>
    runtime.thread
      .getState()
      .messages.map((m) => (m.content[0] as { text: string }).text);

  it("restores the thread when a reload is stopped while it looks up its checkpoint", async () => {
    const { runtime, stream, checkpoint } = await reloadAndStop();

    expect(runtime.thread.getState().isRunning).toBe(false);
    expect(texts(runtime)).toEqual(["question", "answer 0"]);

    await act(async () => {
      checkpoint.resolve();
    });
    expect(stream).toHaveBeenCalledTimes(1);
    expect(texts(runtime)).toEqual(["question", "answer 0"]);
  });

  it("sends the next message after a stopped reload without a checkpoint", async () => {
    const { runtime, stream, checkpoint, getCheckpointId } =
      await reloadAndStop();

    await act(async () => {
      runtime.thread.append({
        role: "user",
        content: [{ type: "text", text: "follow-up" }],
      });
    });
    await act(async () => {
      checkpoint.resolve();
    });
    await waitFor(() =>
      expect(runtime.thread.getState().isRunning).toBe(false),
    );

    expect(stream).toHaveBeenCalledTimes(2);
    const [, followUpConfig] = stream.mock.calls[1] as unknown as [
      unknown,
      object,
    ];
    expect(followUpConfig).not.toHaveProperty("checkpointId");
    expect(getCheckpointId).toHaveBeenCalledTimes(1);
    expect(texts(runtime)).toEqual([
      "question",
      "answer 0",
      "follow-up",
      "answer 1",
    ]);
  });

  it("keeps a message sent during a reload's checkpoint lookup when Stop follows", async () => {
    const checkpoint = deferred();
    const followUpGate = deferred();
    let calls = 0;
    const stream = vi.fn(async function* (): AsyncGenerator<AdkEvent> {
      const call = calls++;
      if (call === 1) await followUpGate.promise;
      yield {
        id: `answer-${call}`,
        invocationId: `run-${call}`,
        author: "agent",
        content: { role: "model", parts: [{ text: `answer ${call}` }] },
      };
    });
    const runtime = await mountWithCheckpoint(
      stream,
      async () => {
        await checkpoint.promise;
        return "cp-1";
      },
      true,
    );

    await act(async () => {
      runtime.thread.append({
        role: "user",
        content: [{ type: "text", text: "question" }],
      });
    });
    await waitFor(() =>
      expect(runtime.thread.getState().isRunning).toBe(false),
    );
    const answer = runtime.thread.getState().messages[1]!;

    await act(async () => {
      runtime.thread.getMessageById(answer.id).reload();
    });
    await act(async () => {
      runtime.thread.append({
        role: "user",
        content: [{ type: "text", text: "follow-up" }],
      });
    });
    await waitFor(() => expect(stream).toHaveBeenCalledTimes(2));
    await act(async () => {
      runtime.thread.cancelRun();
    });
    await act(async () => {
      followUpGate.resolve();
      checkpoint.resolve();
    });

    expect(stream).toHaveBeenCalledTimes(2);
    const messages = JSON.stringify(runtime.thread.getState().messages);
    expect(messages).toContain("follow-up");
    expect(messages).not.toContain("answer 0");
  });

  it("restores the turn a pending reload truncated when Stop interrupts an edit made during its lookup", async () => {
    const lookups = [deferred(), deferred()];
    const waiting = [...lookups];
    const stream = vi.fn(async function* (): AsyncGenerator<AdkEvent> {
      yield {
        id: "answer",
        invocationId: "run",
        author: "agent",
        content: { role: "model", parts: [{ text: "answer 0" }] },
      };
    });
    const runtime = await mountWithCheckpoint(
      stream,
      async () => {
        await waiting.shift()!.promise;
        return "cp-1";
      },
      true,
    );

    await act(async () => {
      runtime.thread.append({
        role: "user",
        content: [{ type: "text", text: "question" }],
      });
    });
    await waitFor(() =>
      expect(runtime.thread.getState().isRunning).toBe(false),
    );
    const [original, answer] = runtime.thread.getState().messages;

    await act(async () => {
      runtime.thread.getMessageById(answer!.id).reload();
    });
    await act(async () => {
      runtime.thread.append({
        role: "user",
        parentId: null,
        sourceId: original!.id,
        content: [{ type: "text", text: "edited question" }],
      });
    });
    await act(async () => {
      runtime.thread.cancelRun();
    });
    await act(async () => {
      lookups[0]!.resolve();
      lookups[1]!.resolve();
    });

    expect(stream).toHaveBeenCalledTimes(1);
    expect(texts(runtime)).toEqual(["question", "answer 0"]);
  });

  it("keeps a history load that lands while a reload looks up its checkpoint when Stop follows", async () => {
    const checkpoint = deferred();
    const initialLoad = deferred();
    const loaded = deferred();
    let loadCount = 0;
    const stream = vi.fn(async function* (): AsyncGenerator<AdkEvent> {
      yield {
        id: "answer",
        invocationId: "run",
        author: "agent",
        content: { role: "model", parts: [{ text: "answer 0" }] },
      };
    });
    const getCheckpointId = vi.fn(async () => {
      await checkpoint.promise;
      return "cp-1";
    });
    const load = vi.fn(async (): Promise<AdkThreadSnapshot> => {
      if (++loadCount === 1) {
        await initialLoad.promise;
        return { messages: [] };
      }
      await loaded.promise;
      return {
        messages: [
          {
            id: "h-1",
            type: "ai",
            content: [{ type: "text", text: "loaded" }],
          },
        ],
      };
    });
    const runtime = await mountWithCheckpoint(
      stream,
      getCheckpointId,
      true,
      load,
    );

    await waitFor(() => expect(load).toHaveBeenCalledTimes(1));
    await act(async () => {
      initialLoad.resolve();
    });

    await act(async () => {
      runtime.thread.append({
        role: "user",
        content: [{ type: "text", text: "question" }],
      });
    });
    await waitFor(() =>
      expect(JSON.stringify(runtime.thread.getState().messages)).toContain(
        "answer 0",
      ),
    );
    const answer = runtime.thread
      .getState()
      .messages.find((m) => JSON.stringify(m).includes("answer 0"))!;

    let refetch!: Promise<void>;
    await act(async () => {
      runtime.thread.getMessageById(answer.id).reload();
      await Promise.resolve();
      expect(getCheckpointId).toHaveBeenCalledTimes(1);
      refetch = runtime.threads.reloadMainThread();
      expect(load).toHaveBeenCalledTimes(2);
      loaded.resolve();
      await refetch;
    });
    await waitFor(() => expect(texts(runtime)).toEqual(["loaded"]));
    await act(async () => {
      runtime.thread.cancelRun();
    });
    await act(async () => {
      checkpoint.resolve();
    });

    expect(stream).toHaveBeenCalledTimes(1);
    expect(texts(runtime)).toEqual(["loaded"]);
  });

  it("sends a message sent while an edit looks up its checkpoint instead of the edit", async () => {
    const checkpoint = deferred();
    const stream = vi.fn(async function* (): AsyncGenerator<AdkEvent> {
      yield {
        id: "answer",
        invocationId: "run",
        author: "agent",
        content: { role: "model", parts: [{ text: "answer" }] },
      };
    });
    const runtime = await mountWithCheckpoint(stream, async () => {
      await checkpoint.promise;
      return "cp-1";
    });

    await act(async () => {
      runtime.thread.append({
        role: "user",
        content: [{ type: "text", text: "question" }],
      });
    });
    await waitFor(() =>
      expect(runtime.thread.getState().isRunning).toBe(false),
    );
    const original = runtime.thread.getState().messages[0]!;

    await act(async () => {
      runtime.thread.append({
        role: "user",
        parentId: null,
        sourceId: original.id,
        content: [{ type: "text", text: "edited question" }],
      });
    });
    await act(async () => {
      runtime.thread.append({
        role: "user",
        content: [{ type: "text", text: "follow-up" }],
      });
    });
    await act(async () => {
      checkpoint.resolve();
    });
    await waitFor(() =>
      expect(runtime.thread.getState().isRunning).toBe(false),
    );

    expect(stream).toHaveBeenCalledTimes(2);
    expect(JSON.stringify(stream.mock.calls[1])).toContain("follow-up");
    expect(JSON.stringify(stream.mock.calls)).not.toContain("edited question");
  });

  it("stops an edit that is still looking up its checkpoint when a staged edit replaces it", async () => {
    const checkpoint = deferred();
    const stream = vi.fn(async function* (): AsyncGenerator<AdkEvent> {
      yield {
        id: "answer",
        invocationId: "run",
        author: "agent",
        content: { role: "model", parts: [{ text: "answer" }] },
      };
    });
    const runtime = await mountWithCheckpoint(stream, async () => {
      await checkpoint.promise;
      return "cp-1";
    });

    await act(async () => {
      runtime.thread.append({
        role: "user",
        content: [{ type: "text", text: "question" }],
      });
    });
    await waitFor(() =>
      expect(runtime.thread.getState().isRunning).toBe(false),
    );
    const original = runtime.thread.getState().messages[0]!;

    await act(async () => {
      runtime.thread.append({
        role: "user",
        parentId: null,
        sourceId: original.id,
        content: [{ type: "text", text: "edited question" }],
      });
    });
    await act(async () => {
      runtime.thread.append({
        role: "user",
        parentId: null,
        sourceId: original.id,
        content: [{ type: "text", text: "staged question" }],
        startRun: false,
      });
    });
    expect(runtime.thread.getState().isRunning).toBe(false);
    await act(async () => {
      checkpoint.resolve();
    });

    expect(stream).toHaveBeenCalledTimes(1);
    expect(
      runtime.thread
        .getState()
        .messages.map((m) => (m.content[0] as { text: string }).text),
    ).toEqual(["staged question"]);
  });
});
