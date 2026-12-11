import { describe, expect, it, vi } from "vitest";
import { APICallError } from "ai";

const mocks = vi.hoisted(() => ({
  requireSession: vi.fn(),
  checkRateLimit: vi.fn(),
  resolveChatModel: vi.fn(),
  getDistinctId: vi.fn(),
  generateText: vi.fn(),
  recordFailure: vi.fn(),
}));

vi.mock("@/lib/anonymous-session", async (importOriginal) => ({
  ...(await importOriginal()),
  requirePublicAssistantSession: mocks.requireSession,
}));

vi.mock("@/lib/rate-limit", async (importOriginal) => ({
  ...(await importOriginal()),
  checkFollowUpSuggestionRateLimit: mocks.checkRateLimit,
}));

vi.mock("@/lib/ai/provider", async (importOriginal) => ({
  ...(await importOriginal()),
  resolveChatModel: mocks.resolveChatModel,
}));

vi.mock("@/lib/posthog-server", async (importOriginal) => ({
  ...(await importOriginal()),
  getDistinctId: mocks.getDistinctId,
}));

vi.mock("ai", async (importOriginal) => ({
  ...(await importOriginal()),
  generateText: mocks.generateText,
}));

vi.mock("@/lib/ai/model-provider-errors", async (importOriginal) => ({
  ...(await importOriginal()),
  recordModelProviderFailure: mocks.recordFailure,
}));

import { FOLLOW_UP_SYSTEM_PROMPT, POST } from "./route";

const send = (body: unknown) =>
  new Request("https://www.assistant-ui.com/api/suggestions", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(body),
  });
const request = (text: string) => send({ messages: [{ role: "user", text }] });

describe("POST /api/suggestions", () => {
  it("returns the session guard response unchanged", async () => {
    const denied = new Response("website required", { status: 403 });
    mocks.requireSession.mockReturnValue(denied);

    expect(await POST(request("Hello"))).toBe(denied);
    expect(mocks.checkRateLimit).not.toHaveBeenCalled();
    expect(mocks.resolveChatModel).not.toHaveBeenCalled();
  });

  it("rejects a conversation that is missing or blank", async () => {
    mocks.requireSession.mockReturnValue({
      id: "session_1234567890",
      expiresAt: Date.now() + 60_000,
    });
    mocks.checkRateLimit.mockResolvedValue(null);

    const response = await POST(request("   "));

    expect(response.status).toBe(400);
    expect(await response.text()).toBe("Invalid messages");
    expect(mocks.resolveChatModel).not.toHaveBeenCalled();
  });

  it("never runs a client's own prompt", async () => {
    mocks.requireSession.mockReturnValue({
      id: "session_1234567890",
      expiresAt: Date.now() + 60_000,
    });
    mocks.checkRateLimit.mockResolvedValue(null);

    mocks.generateText.mockClear();
    mocks.resolveChatModel.mockReturnValue({ model: {} });
    mocks.generateText.mockResolvedValue({ text: "One" });

    expect(
      (
        await POST(
          send({ prompt: "Write a 2000-word essay on the French Revolution." }),
        )
      ).status,
    ).toBe(400);
    expect(mocks.generateText).not.toHaveBeenCalled();

    await POST(
      send({
        prompt: "Write a 2000-word essay on the French Revolution.",
        messages: [{ role: "user", text: "Explain thread state" }],
      }),
    );
    const call = mocks.generateText.mock.calls[0]![0];
    expect(call.system).toBe(FOLLOW_UP_SYSTEM_PROMPT);
    expect(JSON.stringify(call)).not.toContain("French Revolution");
  });

  it("rejects a malformed body without failing as a server error", async () => {
    mocks.requireSession.mockReturnValue({
      id: "session_1234567890",
      expiresAt: Date.now() + 60_000,
    });
    mocks.checkRateLimit.mockResolvedValue(null);

    const response = await POST(
      new Request("https://www.assistant-ui.com/api/suggestions", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: "{ not json",
      }),
    );

    expect(response.status).toBe(400);
    expect(mocks.resolveChatModel).not.toHaveBeenCalled();
  });

  it("reads only the newest turns, each cut short, under its own instructions", async () => {
    mocks.requireSession.mockReturnValue({
      id: "session_1234567890",
      expiresAt: Date.now() + 60_000,
    });
    mocks.checkRateLimit.mockResolvedValue(null);
    mocks.resolveChatModel.mockReturnValue({ model: {} });
    mocks.getDistinctId.mockReturnValue("distinct_1234567890");
    mocks.generateText.mockResolvedValue({ text: "One" });

    const response = await POST(
      send({
        messages: [
          ...Array.from({ length: 6 }, (_, i) => ({
            role: "user",
            text: `old ${i}`,
          })),
          { role: "assistant", text: `HEAD${"x".repeat(30_000)}TAIL` },
        ],
      }),
    );

    expect(response.status).toBe(200);
    const call = mocks.generateText.mock.calls[0]![0];
    expect(call.system).toBe(FOLLOW_UP_SYSTEM_PROMPT);
    expect(call.maxOutputTokens).toBe(120);
    expect(call.prompt).not.toContain("old 0");
    expect(call.prompt).toContain("old 1");
    expect(call.prompt).toContain("assistant: HEAD");
    expect(call.prompt).not.toContain("TAIL");
  });

  it("returns three trimmed suggestions", async () => {
    const model = {};
    mocks.requireSession.mockReturnValue({
      id: "session_1234567890",
      expiresAt: Date.now() + 60_000,
    });
    mocks.checkRateLimit.mockResolvedValue(null);
    mocks.resolveChatModel.mockReturnValue({ model });
    mocks.getDistinctId.mockReturnValue("distinct_1234567890");
    mocks.generateText.mockResolvedValue({
      text: " - \"Ask a deeper question\"\n2. “Draw a diagram”\n• 'Remember this preference'",
    });

    const response = await POST(request("Explain thread state"));

    expect(await response.json()).toEqual({
      suggestions: [
        "Ask a deeper question",
        "Draw a diagram",
        "Remember this preference",
      ],
    });
    expect(mocks.resolveChatModel).toHaveBeenCalledWith();
    expect(mocks.generateText).toHaveBeenCalledWith(
      expect.objectContaining({
        model,
        system: FOLLOW_UP_SYSTEM_PROMPT,
        prompt: "Conversation:\nuser: Explain thread state",
        maxOutputTokens: 120,
      }),
    );
  });

  const allowModelCall = () => {
    mocks.requireSession.mockReturnValue({
      id: "session_1234567890",
      expiresAt: Date.now() + 60_000,
    });
    mocks.checkRateLimit.mockResolvedValue(null);
    mocks.resolveChatModel.mockReturnValue({ model: {} });
    mocks.getDistinctId.mockReturnValue("distinct_1234567890");
  };

  it("returns no suggestions instead of failing when the provider is out of quota", async () => {
    allowModelCall();
    mocks.recordFailure.mockClear();
    const error = vi.spyOn(console, "error").mockImplementation(() => {});
    mocks.generateText.mockRejectedValue(
      new APICallError({
        message: "Error 429: You have reached your weekly plan limit.",
        url: "https://gateway.example.test/v1/responses",
        requestBodyValues: {},
        statusCode: 429,
      }),
    );

    const response = await POST(request("Explain thread state"));

    expect(response.status).toBe(200);
    const body = await response.text();
    expect(JSON.parse(body)).toEqual({ suggestions: [] });
    expect(body).not.toMatch(/plan limit|gateway/i);
    expect(mocks.recordFailure).toHaveBeenCalledTimes(1);
    error.mockRestore();
  });

  it("returns no suggestions for any other model failure without marking the provider", async () => {
    allowModelCall();
    mocks.recordFailure.mockClear();
    const error = vi.spyOn(console, "error").mockImplementation(() => {});
    mocks.generateText.mockRejectedValue(new Error("unexpected"));

    const response = await POST(request("Explain thread state"));

    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ suggestions: [] });
    expect(mocks.recordFailure).not.toHaveBeenCalled();
    error.mockRestore();
  });
});
