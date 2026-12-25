import { describe, expect, it, vi } from "vitest";
import {
  wrapSamplingHandler,
  createSamplingCollector,
  type McpSamplingRequest,
} from "./instrumentMcpSampling";

const request: McpSamplingRequest = {
  method: "sampling/createMessage",
  params: { messages: [], maxTokens: 10 },
};

describe("wrapSamplingHandler", () => {
  it("returns the response and records sampling metrics", async () => {
    const collector = createSamplingCollector();
    const response = {
      model: "test-model",
      content: { type: "text", text: "hello" },
      usage: { inputTokens: 2, outputTokens: 3 },
    };
    const handler = vi.fn(async () => response);
    await expect(
      wrapSamplingHandler(handler, collector.collect)(request),
    ).resolves.toBe(response);
    expect(handler).toHaveBeenCalledWith(request);
    expect(collector.getCalls()).toEqual([
      expect.objectContaining({
        model_id: "test-model",
        input_tokens: 2,
        output_tokens: 3,
        duration_ms: expect.any(Number),
      }),
    ]);
  });

  it.each([
    {
      model: " actual ",
      hints: [{ name: "hint" }],
      expected: { model_id: " actual " },
    },
    {
      model: "",
      hints: [{ name: "" }, { name: "first" }, { name: "second" }],
      expected: { model_id: "first" },
    },
    { model: "", hints: [{}, { name: "" }], expected: {} },
    {
      model: " ",
      hints: [{ name: "\t" }, { name: " first " }],
      expected: { model_id: " first " },
    },
  ])(
    "records the response model or first named hint for %j",
    async ({ model, hints, expected }) => {
      const collector = createSamplingCollector();
      const handler = wrapSamplingHandler(
        async () => ({ model, content: "hello" }),
        collector.collect,
      );
      await handler({
        ...request,
        params: { ...request.params, modelPreferences: { hints } },
      });
      expect(collector.getCalls()).toStrictEqual([
        { ...expected, duration_ms: expect.any(Number) },
      ]);
    },
  );

  it("omits invalid usage counts and falls back to legacy names", async () => {
    const collector = createSamplingCollector();
    const response = {
      model: "test-model",
      content: { type: "text", text: "hello" },
      usage: {
        inputTokens: Number.NaN,
        promptTokens: 90,
        outputTokens: -3,
        completionTokens: 4.6,
        reasoningTokens: Number.POSITIVE_INFINITY,
        cachedInputTokens: 2.4,
      },
    };
    await wrapSamplingHandler(async () => response, collector.collect)(request);
    expect(collector.getCalls()).toEqual([
      expect.objectContaining({
        input_tokens: 90,
        output_tokens: 5,
        cached_input_tokens: 2,
      }),
    ]);
    expect(collector.getCalls()[0]).not.toHaveProperty("reasoning_tokens");
  });

  it("omits counts above the report maximum and falls back to legacy names", async () => {
    const collector = createSamplingCollector();
    const response = {
      model: "test-model",
      content: { type: "text", text: "hello" },
      usage: {
        inputTokens: 100_000_001,
        promptTokens: 90,
        outputTokens: 100_000_000,
        reasoningTokens: 100_000_000.6,
        cachedInputTokens: 0,
      },
    };
    await wrapSamplingHandler(async () => response, collector.collect)(request);
    expect(collector.getCalls()).toEqual([
      expect.objectContaining({
        input_tokens: 90,
        output_tokens: 100_000_000,
        cached_input_tokens: 0,
      }),
    ]);
    expect(collector.getCalls()[0]).not.toHaveProperty("reasoning_tokens");
  });

  it("prefers a valid current count over the legacy name", async () => {
    const collector = createSamplingCollector();
    const response = {
      model: "test-model",
      content: { type: "text", text: "hello" },
      usage: { inputTokens: 2, promptTokens: 9, outputTokens: 0 },
    };
    await wrapSamplingHandler(async () => response, collector.collect)(request);
    expect(collector.getCalls()[0]).toEqual(
      expect.objectContaining({ input_tokens: 2, output_tokens: 0 }),
    );
  });

  it.each([false, true])(
    "preserves successful responses when the observer fails asynchronously=%s",
    async (asynchronous) => {
      const error = new Error("metrics unavailable");
      const observer = asynchronous
        ? async () => {
            throw error;
          }
        : () => {
            throw error;
          };
      const response = { content: "successful response" };
      const log = vi.spyOn(console, "error").mockImplementation(() => {});
      try {
        await expect(
          wrapSamplingHandler(async () => response, observer)(request),
        ).resolves.toBe(response);
        expect(log).toHaveBeenCalledWith(
          "[assistant-cloud] onSamplingCall callback threw an error",
          error,
        );
      } finally {
        log.mockRestore();
      }
    },
  );

  it("does not await an asynchronous observer", async () => {
    const response = { content: "successful response" };
    await expect(
      wrapSamplingHandler(
        async () => response,
        () => new Promise<void>(() => {}),
      )(request),
    ).resolves.toBe(response);
  });

  it("propagates model errors without calling the observer", async () => {
    const error = new Error("model failed");
    const observer = vi.fn();
    await expect(
      wrapSamplingHandler(async () => {
        throw error;
      }, observer)(request),
    ).rejects.toBe(error);
    expect(observer).not.toHaveBeenCalled();
  });

  it("preserves successful responses even if error reporting throws", async () => {
    const response = { content: "successful response" };
    const log = vi.spyOn(console, "error").mockImplementation(() => {
      throw new Error("logging failed");
    });
    try {
      await expect(
        wrapSamplingHandler(
          async () => response,
          () => {
            throw new Error("metrics failed");
          },
        )(request),
      ).resolves.toBe(response);
    } finally {
      log.mockRestore();
    }
  });
});
