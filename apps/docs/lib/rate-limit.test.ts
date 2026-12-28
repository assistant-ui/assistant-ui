import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  results: new Map<string, boolean>(),
  errors: new Map<string, Error>(),
  calls: [] as Array<{ prefix: string; key: string; rate?: number }>,
  remaining: new Map<string, number>(),
  configs: new Map<string, { limit: number; window: string }>(),
}));

vi.mock("@upstash/redis", async (importOriginal) => ({
  ...(await importOriginal()),
  Redis: { fromEnv: () => ({}) },
}));

vi.mock("@upstash/ratelimit", async (importOriginal) => ({
  ...(await importOriginal()),
  Ratelimit: class MockRatelimit {
    static fixedWindow(limit: number, window: string) {
      return { limit, window };
    }

    private readonly prefix: string;

    constructor({
      prefix,
      limiter,
    }: {
      prefix?: string;
      limiter: { limit: number; window: string };
    }) {
      this.prefix = prefix ?? "legacy";
      mocks.configs.set(this.prefix, limiter);
    }

    async getRemaining(key: string) {
      mocks.calls.push({ prefix: this.prefix, key });
      const error = mocks.errors.get(this.prefix);
      if (error) throw error;
      const limit = mocks.configs.get(this.prefix)?.limit ?? 0;
      return {
        remaining: mocks.remaining.get(this.prefix) ?? limit,
        reset: Date.now() + 30_000,
        limit,
      };
    }

    async limit(key: string, options?: { rate?: number }) {
      mocks.calls.push({
        prefix: this.prefix,
        key,
        ...(options?.rate !== undefined ? { rate: options.rate } : {}),
      });
      const error = mocks.errors.get(this.prefix);
      if (error) throw error;
      return {
        success: mocks.results.get(this.prefix) ?? true,
        reset: Date.now() + 30_000,
      };
    }
  },
}));

import {
  DOCS_CHAT_DAILY_LIMIT_MESSAGE,
  checkAnonymousSessionIssuanceRateLimit,
  checkContactSalesRateLimit,
  checkMcpDocsToolRateLimit,
  checkMcpTemplateToolRateLimit,
  checkPublicAssistantRateLimit,
  checkXuluxDownloadProxyRateLimit,
} from "./rate-limit";

beforeEach(() => {
  vi.spyOn(console, "error").mockImplementation(() => {});
  mocks.calls.length = 0;
  mocks.results.clear();
  mocks.errors.clear();
  mocks.remaining.clear();
});

afterEach(() => {
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
});

describe("public assistant rate limits", () => {
  const request = () =>
    new Request("https://www.assistant-ui.com/api/chat", {
      headers: {
        "x-vercel-forwarded-for": "203.0.113.10",
        "x-forwarded-for": "198.51.100.99",
      },
    });

  it("uses generous anonymous defaults with a global ceiling", async () => {
    await checkPublicAssistantRateLimit(request(), "session_1234567890");

    expect(mocks.configs.get("aui:public-assistant:ip:burst")).toEqual({
      limit: 5,
      window: "30s",
    });
    expect(mocks.configs.get("aui:public-assistant:ip:daily")).toEqual({
      limit: 2_000,
      window: "1d",
    });
    expect(mocks.configs.get("aui:public-assistant:session:daily")).toEqual({
      limit: 500,
      window: "1d",
    });
    expect(mocks.configs.get("aui:public-assistant:global:daily")).toEqual({
      limit: 20_000,
      window: "1d",
    });
    expect(mocks.configs.get("aui:public-assistant:global:alert")).toEqual({
      limit: 1,
      window: "10m",
    });
    expect(
      mocks.configs.get("aui:public-assistant:session-issuance:daily"),
    ).toEqual({
      limit: 1_000,
      window: "1d",
    });
  });

  it("enforces IP, signed-session, and global ceilings", async () => {
    await expect(
      checkPublicAssistantRateLimit(request(), "session_1234567890"),
    ).resolves.toBeNull();

    expect(mocks.calls).toEqual([
      {
        prefix: "aui:public-assistant:ip:burst",
        key: "203.0.113.10",
      },
      {
        prefix: "aui:public-assistant:ip:daily",
        key: "203.0.113.10",
      },
      {
        prefix: "aui:public-assistant:session:daily",
        key: "session_1234567890",
      },
      { prefix: "aui:public-assistant:global:daily", key: "all" },
    ]);
  });

  it.each([
    ["aui:public-assistant:ip:burst", 1],
    ["aui:public-assistant:ip:daily", 2],
    ["aui:public-assistant:session:daily", 3],
    ["aui:public-assistant:global:daily", 5],
  ] as const)(
    "stops after an exhausted %s limit",
    async (prefix, expectedCalls) => {
      mocks.results.set(prefix, false);

      const response = await checkPublicAssistantRateLimit(
        request(),
        "session_1234567890",
      );

      expect(response?.status).toBe(429);
      expect(mocks.calls).toHaveLength(expectedCalls);
    },
  );

  it("fails closed when the rate-limit store is unavailable", async () => {
    mocks.errors.set(
      "aui:public-assistant:ip:burst",
      new Error("Redis unavailable"),
    );

    const response = await checkPublicAssistantRateLimit(
      request(),
      "session_1234567890",
    );

    expect(response?.status).toBe(503);
    expect(console.error).toHaveBeenCalledWith(
      expect.stringContaining("public_assistant_rate_limit_unavailable"),
    );
  });

  it("falls back to the first forwarded IP outside Vercel", async () => {
    const forwardedRequest = new Request(
      "https://www.assistant-ui.com/api/chat",
      { headers: { "x-forwarded-for": "198.51.100.4, 10.0.0.1" } },
    );

    await checkPublicAssistantRateLimit(forwardedRequest, "session_1234567890");

    expect(mocks.calls[0]).toEqual({
      prefix: "aui:public-assistant:ip:burst",
      key: "198.51.100.4",
    });
  });

  it("ignores an untrusted forwarded IP in production", async () => {
    vi.stubEnv("NODE_ENV", "production");
    const forwardedRequest = new Request(
      "https://www.assistant-ui.com/api/chat",
      { headers: { "x-forwarded-for": "198.51.100.4" } },
    );

    const response = await checkPublicAssistantRateLimit(
      forwardedRequest,
      "session_1234567890",
    );

    expect(response?.status).toBe(503);
    expect(mocks.calls).toHaveLength(0);
  });

  it("accepts a forwarded IP from an explicitly trusted proxy", async () => {
    vi.stubEnv("NODE_ENV", "production");
    vi.stubEnv("AUI_TRUST_X_FORWARDED_FOR", "1");
    const forwardedRequest = new Request(
      "https://www.assistant-ui.com/api/chat",
      { headers: { "x-forwarded-for": "198.51.100.4" } },
    );

    await checkPublicAssistantRateLimit(forwardedRequest, "session_1234567890");

    expect(mocks.calls[0]?.key).toBe("198.51.100.4");
  });

  it("fails closed and logs when no client IP is available", async () => {
    const response = await checkPublicAssistantRateLimit(
      new Request("https://www.assistant-ui.com/api/chat"),
      "session_1234567890",
    );

    expect(response?.status).toBe(503);
    expect(mocks.calls).toHaveLength(0);
    expect(console.error).toHaveBeenCalledWith(
      expect.stringContaining("public_assistant_client_ip_missing"),
    );
  });

  it("returns Retry-After when a quota is exhausted", async () => {
    mocks.results.set("aui:public-assistant:ip:burst", false);

    const response = await checkPublicAssistantRateLimit(
      request(),
      "session_1234567890",
    );

    expect(response?.headers.get("retry-after")).toBe("30");
  });

  it("rate limits the global ceiling alert", async () => {
    mocks.results.set("aui:public-assistant:global:daily", false);
    mocks.results.set("aui:public-assistant:global:alert", false);

    const response = await checkPublicAssistantRateLimit(
      request(),
      "session_1234567890",
    );

    expect(response?.status).toBe(429);
    expect(console.error).not.toHaveBeenCalled();
  });

  it("limits anonymous-session rotation by IP", async () => {
    await expect(
      checkAnonymousSessionIssuanceRateLimit(request()),
    ).resolves.toBeNull();

    expect(mocks.calls).toEqual([
      {
        prefix: "aui:public-assistant:session-issuance:burst",
        key: "203.0.113.10",
      },
      {
        prefix: "aui:public-assistant:session-issuance:daily",
        key: "203.0.113.10",
      },
    ]);
  });
});

describe.each([
  {
    prefix: "aui:mcp-template",
    log: "mcp_template",
    check: checkMcpTemplateToolRateLimit,
    url: "https://www.assistant-ui.com/api/mcp",
    method: "POST",
    burst: 15,
    daily: 500,
    global: 5_000,
  },
  {
    prefix: "aui:mcp-docs",
    log: "mcp_docs",
    check: checkMcpDocsToolRateLimit,
    url: "https://www.assistant-ui.com/api/mcp",
    method: "POST",
    burst: 60,
    daily: 5_000,
    global: 100_000,
  },
  {
    prefix: "aui:xulux-download",
    log: "xulux_download",
    check: checkXuluxDownloadProxyRateLimit,
    url: "https://www.assistant-ui.com/api/xulux/download-proxy?templateId=demo",
    method: "GET",
    burst: 10,
    daily: 200,
    global: 2_000,
  },
])("$prefix rate limits", (channel) => {
  const { prefix, log, check, url, method } = channel;
  const request = () =>
    new Request(url, {
      method,
      headers: { "x-vercel-forwarded-for": "203.0.113.10" },
    });

  it("sets the burst, daily and global limits and the alert window", async () => {
    await check(request());

    expect(mocks.configs.get(`${prefix}:ip:burst`)).toEqual({
      limit: channel.burst,
      window: "60s",
    });
    expect(mocks.configs.get(`${prefix}:ip:daily`)).toEqual({
      limit: channel.daily,
      window: "1d",
    });
    expect(mocks.configs.get(`${prefix}:global:daily`)).toEqual({
      limit: channel.global,
      window: "1d",
    });
    expect(mocks.configs.get(`${prefix}:global:alert`)).toEqual({
      limit: 1,
      window: "10m",
    });
  });

  it("keys the per-client buckets by IP, the ceiling globally", async () => {
    await expect(check(request())).resolves.toBeNull();

    expect(mocks.calls).toEqual([
      { prefix: `${prefix}:ip:burst`, key: "203.0.113.10" },
      { prefix: `${prefix}:ip:daily`, key: "203.0.113.10" },
      { prefix: `${prefix}:global:daily`, key: "all" },
    ]);
  });

  it.each([
    [`${prefix}:ip:burst`, 1],
    [`${prefix}:ip:daily`, 2],
    [`${prefix}:global:daily`, 4],
  ] as const)(
    "stops after an exhausted %s limit",
    async (bucket, expectedCalls) => {
      mocks.results.set(bucket, false);

      const response = await check(request());

      expect(response?.status).toBe(429);
      expect(response?.headers.get("retry-after")).toBe("30");
      expect(mocks.calls).toHaveLength(expectedCalls);
    },
  );

  it("rate limits the global ceiling alert", async () => {
    mocks.results.set(`${prefix}:global:daily`, false);
    mocks.results.set(`${prefix}:global:alert`, false);

    const response = await check(request());

    expect(response?.status).toBe(429);
    expect(console.error).not.toHaveBeenCalled();
  });

  it("logs once when the global ceiling is reached", async () => {
    mocks.results.set(`${prefix}:global:daily`, false);

    await check(request());

    expect(console.error).toHaveBeenCalledExactlyOnceWith(
      expect.stringContaining(`${log}_global_limit_exceeded`),
    );
  });

  it("fails closed when no client IP is available", async () => {
    const response = await check(new Request(url, { method }));

    expect(response?.status).toBe(503);
    expect(mocks.calls).toHaveLength(0);
    expect(console.error).toHaveBeenCalledWith(
      expect.stringContaining(`${log}_client_ip_missing`),
    );
  });

  it("fails closed when the rate-limit store is unavailable", async () => {
    mocks.errors.set(`${prefix}:ip:burst`, new Error("Redis down"));

    const response = await check(request());

    expect(response?.status).toBe(503);
    expect(console.error).toHaveBeenCalledWith(
      expect.stringContaining(`${log}_rate_limit_unavailable`),
    );
  });
});

describe("contact sales limits", () => {
  const request = () =>
    new Request("https://www.assistant-ui.com/api/contact-sales", {
      method: "POST",
      headers: { "x-vercel-forwarded-for": "203.0.113.10" },
    });

  it("caps emails per IP and overall", async () => {
    await checkContactSalesRateLimit(request());

    expect(mocks.configs.get("aui:contact-sales:ip:burst")).toEqual({
      limit: 3,
      window: "10m",
    });
    expect(mocks.configs.get("aui:contact-sales:ip:daily")).toEqual({
      limit: 10,
      window: "1d",
    });
    expect(mocks.configs.get("aui:contact-sales:global:daily")).toEqual({
      limit: 200,
      window: "1d",
    });
  });

  it("keys the per-client buckets by IP, the ceiling globally", async () => {
    await expect(checkContactSalesRateLimit(request())).resolves.toBeNull();

    expect(mocks.calls).toEqual([
      { prefix: "aui:contact-sales:ip:burst", key: "203.0.113.10" },
      { prefix: "aui:contact-sales:ip:daily", key: "203.0.113.10" },
      { prefix: "aui:contact-sales:global:daily", key: "all" },
    ]);
  });

  it.each([
    ["aui:contact-sales:ip:burst", 1],
    ["aui:contact-sales:ip:daily", 2],
    ["aui:contact-sales:global:daily", 3],
  ] as const)(
    "stops after an exhausted %s limit",
    async (prefix, expectedCalls) => {
      mocks.results.set(prefix, false);

      const response = await checkContactSalesRateLimit(request());

      expect(response?.status).toBe(429);
      expect(mocks.calls).toHaveLength(expectedCalls);
    },
  );

  it("fails closed when no client IP is available", async () => {
    const response = await checkContactSalesRateLimit(
      new Request("https://www.assistant-ui.com/api/contact-sales"),
    );

    expect(response?.status).toBe(503);
    expect(mocks.calls).toHaveLength(0);
    expect(console.error).toHaveBeenCalledWith(
      expect.stringContaining("contact_sales_client_ip_missing"),
    );
  });

  it("fails closed when the rate-limit store is unavailable", async () => {
    mocks.errors.set("aui:contact-sales:ip:burst", new Error("Redis down"));

    const response = await checkContactSalesRateLimit(request());

    expect(response?.status).toBe(503);
    expect(console.error).toHaveBeenCalledWith(
      expect.stringContaining("contact_sales_rate_limit_unavailable"),
    );
  });
});

describe("docs search limits", () => {
  const request = () =>
    new Request(
      "https://www.assistant-ui.com/api/search/suggest?query=save+history",
      { headers: { "x-vercel-forwarded-for": "203.0.113.10" } },
    );

  it("has independent per-IP and global budgets", async () => {
    const { checkDocsSearchRateLimit } = await import("./rate-limit");
    expect(await checkDocsSearchRateLimit(request())).toBeNull();
    expect(mocks.calls).toEqual([
      { prefix: "aui:docs-search:ip:burst", key: "203.0.113.10" },
      { prefix: "aui:docs-search:ip:daily", key: "203.0.113.10" },
      { prefix: "aui:docs-search:global:daily", key: "all" },
    ]);
  });

  it.each([
    "aui:docs-search:ip:burst",
    "aui:docs-search:ip:daily",
    "aui:docs-search:global:daily",
  ])("blocks when %s is exhausted", async (prefix) => {
    const { checkDocsSearchRateLimit } = await import("./rate-limit");
    mocks.results.set(prefix, false);
    expect((await checkDocsSearchRateLimit(request()))?.status).toBe(429);
  });

  it("fails closed if the limiter is unavailable or the IP is missing", async () => {
    const { checkDocsSearchRateLimit } = await import("./rate-limit");
    mocks.errors.set("aui:docs-search:ip:burst", new Error("unavailable"));
    expect((await checkDocsSearchRateLimit(request()))?.status).toBe(503);
    mocks.errors.clear();
    expect(
      (
        await checkDocsSearchRateLimit(
          new Request("https://www.assistant-ui.com/api/search/suggest"),
        )
      )?.status,
    ).toBe(503);
  });
});

describe("docs assistant limits", () => {
  it("does not charge the address for a session already past its limit", async () => {
    const { checkDocsChatRateLimit } = await import("./rate-limit");
    mocks.results.set("aui:docs-chat:session:daily", false);
    await checkDocsChatRateLimit(
      new Request("https://www.assistant-ui.com/api/doc/chat", {
        headers: { "x-vercel-forwarded-for": "203.0.113.10" },
      }),
      "session_1234567890",
    );
    expect(mocks.calls.map((call) => call.prefix)).toEqual([
      "aui:docs-chat:session:daily",
    ]);
  });

  const request = () =>
    new Request("https://www.assistant-ui.com/api/doc/chat", {
      headers: { "x-vercel-forwarded-for": "203.0.113.10" },
    });

  it("caps questions per address and per session each day", async () => {
    const { checkDocsChatRateLimit } = await import("./rate-limit");
    expect(
      await checkDocsChatRateLimit(request(), "session_1234567890"),
    ).toBeNull();
    expect(mocks.calls).toEqual([
      { prefix: "aui:docs-chat:session:daily", key: "session_1234567890" },
      { prefix: "aui:docs-chat:ip:daily", key: "203.0.113.10" },
    ]);
    expect(mocks.configs.get("aui:docs-chat:ip:daily")).toEqual({
      limit: 100,
      window: "1d",
    });
    expect(mocks.configs.get("aui:docs-chat:session:daily")).toEqual({
      limit: 40,
      window: "1d",
    });
  });

  it.each(["aui:docs-chat:ip:daily", "aui:docs-chat:session:daily"])(
    "answers 429 with Retry-After when %s is spent",
    async (prefix) => {
      const { checkDocsChatRateLimit } = await import("./rate-limit");
      mocks.results.set(prefix, false);
      const response = await checkDocsChatRateLimit(
        request(),
        "session_1234567890",
      );
      expect(response?.status).toBe(429);
      expect(response?.headers.get("Retry-After")).toMatch(/^\d+$/);
      await expect(response?.text()).resolves.toBe(
        DOCS_CHAT_DAILY_LIMIT_MESSAGE,
      );
    },
  );

  it("fails closed if the limiter is unavailable or the IP is missing", async () => {
    const { checkDocsChatRateLimit } = await import("./rate-limit");
    mocks.errors.set("aui:docs-chat:ip:daily", new Error("unavailable"));
    expect(
      (await checkDocsChatRateLimit(request(), "session_1234567890"))?.status,
    ).toBe(503);
    mocks.errors.clear();
    expect(
      (
        await checkDocsChatRateLimit(
          new Request("https://www.assistant-ui.com/api/doc/chat"),
          "session_1234567890",
        )
      )?.status,
    ).toBe(503);
  });
});

describe("demo chat limits", () => {
  const request = () =>
    new Request("https://www.assistant-ui.com/api/chat", {
      headers: { "x-vercel-forwarded-for": "203.0.113.10" },
    });

  it("caps requests per session and address and checks the token budgets", async () => {
    const { checkChatRateLimit } = await import("./rate-limit");
    expect(
      await checkChatRateLimit(request(), "session_1234567890"),
    ).toBeNull();
    expect(mocks.calls).toEqual([
      { prefix: "aui:chat:session:daily", key: "session_1234567890" },
      { prefix: "aui:chat:ip:daily", key: "203.0.113.10" },
      { prefix: "aui:chat:ip:tokens:daily", key: "203.0.113.10" },
      { prefix: "aui:chat:global:tokens:daily", key: "all" },
    ]);
    expect(mocks.configs.get("aui:chat:session:daily")).toEqual({
      limit: 150,
      window: "1d",
    });
    expect(mocks.configs.get("aui:chat:ip:daily")).toEqual({
      limit: 200,
      window: "1d",
    });
    expect(mocks.configs.get("aui:chat:ip:tokens:daily")).toEqual({
      limit: 6_000_000,
      window: "1d",
    });
    expect(mocks.configs.get("aui:chat:global:tokens:daily")).toEqual({
      limit: 200_000_000,
      window: "1d",
    });
  });

  it("does not charge the address for a session already past its limit", async () => {
    const { checkChatRateLimit } = await import("./rate-limit");
    mocks.results.set("aui:chat:session:daily", false);
    const response = await checkChatRateLimit(request(), "session_1234567890");
    expect(response?.status).toBe(429);
    await expect(response?.text()).resolves.toBe("Daily usage limit exceeded");
    expect(mocks.calls.map((call) => call.prefix)).toEqual([
      "aui:chat:session:daily",
    ]);
  });

  it.each([
    ["aui:chat:ip:daily", "results"],
    ["aui:chat:ip:tokens:daily", "remaining"],
    ["aui:chat:global:tokens:daily", "remaining"],
  ] as const)(
    "answers 429 with Retry-After when %s is spent",
    async (prefix, kind) => {
      const { checkChatRateLimit } = await import("./rate-limit");
      if (kind === "results") mocks.results.set(prefix, false);
      else mocks.remaining.set(prefix, 0);
      const response = await checkChatRateLimit(
        request(),
        "session_1234567890",
      );
      expect(response?.status).toBe(429);
      expect(response?.headers.get("Retry-After")).toMatch(/^\d+$/);
    },
  );

  it("logs once when the site's token budget is spent", async () => {
    const { checkChatRateLimit } = await import("./rate-limit");
    mocks.remaining.set("aui:chat:global:tokens:daily", 0);
    await checkChatRateLimit(request(), "session_1234567890");
    expect(console.error).toHaveBeenCalledWith(
      expect.stringContaining("chat_global_token_limit_exceeded"),
    );

    // Within the alert's window, a second refusal does not log again.
    vi.mocked(console.error).mockClear();
    mocks.results.set("aui:chat:global:alert", false);
    const response = await checkChatRateLimit(request(), "session_1234567890");
    expect(response?.status).toBe(429);
    expect(console.error).not.toHaveBeenCalled();
  });

  it("reserves a request's prompt from the address's and the site's budgets", async () => {
    const { reserveChatTokens } = await import("./rate-limit");
    expect(await reserveChatTokens(request(), 1234.2)).toBeNull();
    expect(await reserveChatTokens(request(), 0)).toBeNull();
    expect(mocks.calls).toEqual([
      { prefix: "aui:chat:ip:tokens:daily", key: "203.0.113.10", rate: 1235 },
      { prefix: "aui:chat:global:tokens:daily", key: "all", rate: 1235 },
    ]);
  });

  it.each([
    ["aui:chat:ip:tokens:daily", "Daily usage limit exceeded", 1],
    [
      "aui:chat:global:tokens:daily",
      "Public assistant usage limit exceeded",
      2,
    ],
  ] as const)(
    "refuses a prompt %s cannot cover and gives back what it took",
    async (prefix, message, takes) => {
      const { reserveChatTokens } = await import("./rate-limit");
      mocks.results.set(prefix, false);
      const response = await reserveChatTokens(request(), 500);
      expect(response?.status).toBe(429);
      await expect(response?.text()).resolves.toBe(message);
      expect(response?.headers.get("Retry-After")).toMatch(/^\d+$/);
      const refunds = mocks.calls.filter((call) => call.rate === -500);
      expect(refunds.map((call) => call.prefix)).toEqual(
        ["aui:chat:ip:tokens:daily", "aui:chat:global:tokens:daily"].slice(
          0,
          takes,
        ),
      );
      // Only the site's budget raises the site-wide alert.
      expect(
        vi
          .mocked(console.error)
          .mock.calls.some(([line]) =>
            String(line).includes("chat_global_token_limit_exceeded"),
          ),
      ).toBe(takes === 2);
    },
  );

  it("fails closed when a reservation cannot reach the store or has no IP", async () => {
    const { reserveChatTokens } = await import("./rate-limit");
    mocks.errors.set("aui:chat:ip:tokens:daily", new Error("down"));
    expect((await reserveChatTokens(request(), 10))?.status).toBe(503);
    mocks.errors.clear();
    expect(
      (
        await reserveChatTokens(
          new Request("https://www.assistant-ui.com/api/chat"),
          10,
        )
      )?.status,
    ).toBe(503);
  });

  it("fails closed if the limiter is unavailable or the IP is missing", async () => {
    const { checkChatRateLimit } = await import("./rate-limit");
    mocks.errors.set("aui:chat:ip:tokens:daily", new Error("down"));
    expect(
      (await checkChatRateLimit(request(), "session_1234567890"))?.status,
    ).toBe(503);
    mocks.errors.clear();
    expect(
      (
        await checkChatRateLimit(
          new Request("https://www.assistant-ui.com/api/chat"),
          "session_1234567890",
        )
      )?.status,
    ).toBe(503);
  });

  it("charges a finished turn's tokens to the address and the site", async () => {
    const { recordChatTokens } = await import("./rate-limit");
    await recordChatTokens(request(), 1234.2);
    await recordChatTokens(request(), 0);
    await recordChatTokens(request(), undefined);
    expect(mocks.calls).toEqual([
      { prefix: "aui:chat:ip:tokens:daily", key: "203.0.113.10", rate: 1235 },
      { prefix: "aui:chat:global:tokens:daily", key: "all", rate: 1235 },
    ]);
  });

  it("never throws when the budget store is unavailable", async () => {
    const { recordChatTokens } = await import("./rate-limit");
    mocks.errors.set("aui:chat:global:tokens:daily", new Error("down"));
    await expect(recordChatTokens(request(), 10)).resolves.toBeUndefined();
    expect(console.error).toHaveBeenCalledWith(
      expect.stringContaining("chat_token_budget_unavailable"),
    );
  });

  it("reads each cap from its env var", async () => {
    vi.resetModules();
    vi.stubEnv("AUI_CHAT_REQUESTS_PER_SESSION_PER_DAY", "7");
    vi.stubEnv("AUI_CHAT_REQUESTS_PER_IP_PER_DAY", "8");
    vi.stubEnv("AUI_CHAT_TOKENS_PER_IP_PER_DAY", "9000");
    vi.stubEnv("AUI_CHAT_GLOBAL_TOKENS_PER_DAY", "not a number");
    const { checkChatRateLimit } = await import("./rate-limit");
    await checkChatRateLimit(request(), "session_1234567890");
    expect(mocks.configs.get("aui:chat:session:daily")?.limit).toBe(7);
    expect(mocks.configs.get("aui:chat:ip:daily")?.limit).toBe(8);
    expect(mocks.configs.get("aui:chat:ip:tokens:daily")?.limit).toBe(9000);
    // An unreadable value keeps the safe default.
    expect(mocks.configs.get("aui:chat:global:tokens:daily")?.limit).toBe(
      200_000_000,
    );
  });
});
