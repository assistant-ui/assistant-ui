// @vitest-environment node

import { describe, expect, it, vi } from "vitest";
import {
  unstable_createLangGraphStream,
  type CreateLangGraphStreamOptions,
  type LangGraphStreamClient,
} from "./createLangGraphStream";
import type { LangChainMessage } from "./types";
import type { LangGraphSendMessageConfig } from "./useLangGraphMessages";

const makeClient = () => {
  const stream = vi.fn(async function* (
    _threadId: string,
    _assistantId: string,
    _payload?: Parameters<LangGraphStreamClient["runs"]["stream"]>[2],
  ) {
    yield { event: "metadata", data: { thread_id: "t-1" } };
  });
  const client = { runs: { stream } } as unknown as LangGraphStreamClient;
  return { client, stream };
};

const initialize = async () => ({
  remoteId: "r-1",
  externalId: "t-1",
});

const humanMessage: LangChainMessage = {
  type: "human",
  content: "hi",
};

describe("unstable_createLangGraphStream", () => {
  const request = async ({
    options,
    messages = [humanMessage],
    config,
  }: {
    options?: Omit<CreateLangGraphStreamOptions, "client" | "assistantId">;
    messages?: LangChainMessage[];
    config?: LangGraphSendMessageConfig;
  } = {}) => {
    const { client, stream } = makeClient();
    const callback = unstable_createLangGraphStream({
      client,
      assistantId: "graph-1",
      ...options,
    });
    const abortSignal = new AbortController().signal;
    await callback(messages, { abortSignal, initialize, ...config });

    expect(stream).toHaveBeenCalledExactlyOnceWith(
      "t-1",
      "graph-1",
      expect.any(Object),
    );
    const payload = stream.mock.calls[0]?.[2];
    expect(payload?.signal).toBe(abortSignal);
    return payload;
  };

  it("forwards the abort signal and builds the default payload without optional keys", async () => {
    const payload = await request();
    expect(payload).toMatchObject({
      input: { messages: [humanMessage] },
      onDisconnect: "cancel",
      streamMode: ["messages", "updates", "custom"],
    });
    expect(payload).not.toHaveProperty("checkpoint");
    expect(payload).not.toHaveProperty("config");
    expect(payload).not.toHaveProperty("streamSubgraphs");
  });

  it("forwards streamSubgraphs when enabled", async () => {
    const payload = await request({ options: { streamSubgraphs: true } });
    expect(payload).toHaveProperty("streamSubgraphs", true);
  });

  it("honors custom streamMode and onDisconnect", async () => {
    const payload = await request({
      options: { streamMode: ["values"], onDisconnect: "continue" },
    });
    expect(payload).toMatchObject({
      streamMode: ["values"],
      onDisconnect: "continue",
    });
  });

  it("sends null input for a command without messages", async () => {
    const payload = await request({
      messages: [],
      config: { command: { resume: "go" } },
    });
    expect(payload).toMatchObject({ input: null, command: { resume: "go" } });
  });

  it("sends state as input without messages", async () => {
    const payload = await request({
      messages: [],
      config: { state: { theme: "dark" } },
    });
    expect(payload).toHaveProperty("input", { theme: "dark" });
  });

  it("merges state and messages with messages taking precedence", async () => {
    const payload = await request({
      config: { state: { messages: ["stale"], theme: "dark" } },
    });
    expect(payload).toHaveProperty("input", {
      messages: [humanMessage],
      theme: "dark",
    });
  });

  it("wraps checkpointId as checkpoint.checkpoint_id", async () => {
    const payload = await request({ config: { checkpointId: "cp-42" } });
    expect(payload).toHaveProperty("checkpoint", { checkpoint_id: "cp-42" });
  });

  it("forwards runConfig as config", async () => {
    const runConfig = { configurable: { model_name: "gpt-6-luna" } };
    const payload = await request({ config: { runConfig } });
    expect(payload).toHaveProperty("config", runConfig);
  });

  it("throws when initialize returns no externalId", async () => {
    const { client } = makeClient();
    const callback = unstable_createLangGraphStream({
      client,
      assistantId: "graph-1",
    });

    await expect(
      callback([humanMessage], {
        abortSignal: new AbortController().signal,
        initialize: async () => ({ remoteId: "r-1", externalId: undefined }),
      }),
    ).rejects.toThrow("Thread has not been initialized.");
  });
});
