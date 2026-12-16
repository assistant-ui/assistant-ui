import type { RequestMiddlewareContext } from "@farm.js/core/middleware";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const { captureAgentEvent } = vi.hoisted(() => ({
  captureAgentEvent: vi.fn(),
}));
vi.mock("@/lib/agent-telemetry", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/agent-telemetry")>()),
  captureAgentEvent,
}));

import { middleware } from "./middleware";

const upstream = vi.fn<(url: URL, init: RequestInit) => Promise<Response>>();

beforeEach(() => {
  upstream.mockReset();
  upstream.mockResolvedValue(
    new Response("ok", {
      headers: {
        "content-encoding": "gzip",
        "content-length": "20",
        "set-cookie": "tracker=1; Path=/",
      },
    }),
  );
  vi.stubGlobal("fetch", upstream);
});

afterEach(() => {
  vi.unstubAllGlobals();
});

const context = () =>
  ({ rewrite: vi.fn() }) as unknown as RequestMiddlewareContext;

const run = async (request: Request) =>
  (await middleware(request, context())) as Response | undefined;

describe("middleware", () => {
  it("preserves the legacy changelog redirect", async () => {
    const response = await run(
      new Request("https://www.assistant-ui.com/changelog?pkg=react&page=2"),
    );
    expect(response?.status).toBe(308);
    expect(response?.headers.get("location")).toBe(
      "https://www.assistant-ui.com/changelog/react/2",
    );
  });

  it("preserves the retired analytics endpoint", async () => {
    const response = await run(
      new Request("https://www.assistant-ui.com/umami/api/send"),
    );
    expect(response?.status).toBe(204);
    expect(upstream).not.toHaveBeenCalled();
  });

  const analyticsRequest = (url: string, method = "POST") =>
    new Request(url, {
      method,
      headers: {
        cookie: "__Host-aui.at=token; aui_anon_session=session; ph_x=1",
        authorization: "Bearer token",
        "x-assistant-ui-anonymous-session": "session",
        "content-type": "application/json",
        referer: "https://www.assistant-ui.com/private?token=x",
        "x-custom": "value",
      },
      ...(method === "POST" ? { body: "{}" } : {}),
    });

  it.each([
    [
      "https://www.assistant-ui.com/ph/e/?ip=0&ver=1",
      "https://us.i.posthog.com/e/?ip=0&ver=1",
    ],
    [
      "https://www.assistant-ui.com/ph/static/array.js",
      "https://us-assets.i.posthog.com/static/array.js",
    ],
    [
      "https://www.assistant-ui.com/umami/api/send",
      "https://assistant-ui-umami.vercel.app/api/send",
    ],
  ])("proxies %s without the visitor's cookies", async (url, destination) => {
    const response = await run(analyticsRequest(url));

    expect(upstream).toHaveBeenCalledOnce();
    const [target, init] = upstream.mock.calls[0]!;
    expect(String(target)).toBe(destination);
    expect(init.method).toBe("POST");
    expect(await new Response(init.body).text()).toBe("{}");
    const sent = new Headers(init.headers);
    expect(sent.get("content-type")).toBe("application/json");
    for (const name of [
      "cookie",
      "authorization",
      "x-assistant-ui-anonymous-session",
      "referer",
      "x-custom",
    ]) {
      expect(sent.has(name)).toBe(false);
    }
    // fetch decoded the body, so the answer does not claim an encoding.
    expect(await response?.text()).toBe("ok");
    expect(response?.headers.has("content-encoding")).toBe(false);
    expect(response?.headers.has("content-length")).toBe(false);
    expect(response?.headers.has("set-cookie")).toBe(false);
  });

  it("serves the Umami tracker script", async () => {
    await run(
      analyticsRequest("https://www.assistant-ui.com/umami/script.js", "GET"),
    );
    const [target, init] = upstream.mock.calls[0]!;
    expect(String(target)).toBe(
      "https://assistant-ui-umami.vercel.app/script.js",
    );
    expect(init.body).toBeUndefined();
  });

  it.each([
    ["/ph//evil.example/e/", "https://us.i.posthog.com//evil.example/e/"],
    [
      "/ph/static//evil.example/array.js",
      "https://us-assets.i.posthog.com/static//evil.example/array.js",
    ],
  ])("keeps %s on the analytics host", async (path, destination) => {
    await run(analyticsRequest(`https://www.assistant-ui.com${path}`));
    expect(String(upstream.mock.calls[0]![0])).toBe(destination);
  });

  it.each([
    "/umami",
    "/umami/login",
    "/umami/api/auth/login",
    "/umami/websites",
  ])("does not serve the rest of the Umami app at %s", async (path) => {
    const response = await run(
      analyticsRequest(`https://www.assistant-ui.com${path}`, "GET"),
    );
    expect(response?.status).toBe(404);
    expect(upstream).not.toHaveBeenCalled();
  });

  it("answers 502 when an analytics host cannot be reached", async () => {
    upstream.mockRejectedValueOnce(new TypeError("fetch failed"));
    const response = await run(
      analyticsRequest("https://www.assistant-ui.com/ph/e/"),
    );
    expect(response?.status).toBe(502);
  });
});

describe("canonical URLs and agent discovery", () => {
  it("redirects the apex while preserving the path and query", async () => {
    const response = await run(
      new Request("https://assistant-ui.com/docs/installation?platform=rn"),
    );
    expect(response?.status).toBe(308);
    expect(response?.headers.get("location")).toBe(
      "https://www.assistant-ui.com/docs/installation?platform=rn",
    );
  });

  it.each([
    ["https://assistant-ui.com/", "https://www.assistant-ui.com/"],
    [
      "https://assistant-ui.com/changelog?pkg=react&page=2",
      "https://www.assistant-ui.com/changelog?pkg=react&page=2",
    ],
    [
      "https://assistant-ui.com:443/pricing",
      "https://www.assistant-ui.com/pricing",
    ],
    ["https://assistant-ui.com/appsx", "https://www.assistant-ui.com/appsx"],
  ])("redirects %s to %s", async (url, location) => {
    const response = await run(new Request(url));
    expect(response?.status).toBe(308);
    expect(response?.headers.get("location")).toBe(location);
  });

  it.each([
    ["/docs/", "/docs"],
    ["/docs/guides/attachments/", "/docs/guides/attachments"],
    ["/pricing/?view=radix-ui", "/pricing?view=radix-ui"],
  ])(
    "redirects the page %s to %s without its trailing slash",
    async (from, to) => {
      const response = await run(
        new Request(`https://www.assistant-ui.com${from}`),
      );
      expect(response?.status).toBe(308);
      expect(response?.headers.get("location")).toBe(
        `https://www.assistant-ui.com${to}`,
      );
    },
  );

  it.each(["/ph/e/", "/umami/api/send/", "/api/chat/", "/", "/docs"])(
    "keeps %s as sent",
    async (pathname) => {
      const response = await run(
        new Request(`https://www.assistant-ui.com${pathname}`),
      );
      expect(response?.status ?? 0).not.toBe(308);
    },
  );

  it("serves app identity documents on the apex", async () => {
    expect(
      await run(new Request("https://assistant-ui.com/apps/demo/did.json")),
    ).toBeUndefined();
    expect(
      await run(new Request("https://assistant-ui.com/apps")),
    ).toBeUndefined();
  });

  it.each([
    "https://www.assistant-ui.com/docs",
    "https://preview.assistant-ui.com/docs",
    "http://localhost:3000/docs",
  ])("leaves %s on its host", async (url) => {
    expect(await run(new Request(url))).toBeUndefined();
  });

  it("rewrites negotiated markdown with the selected platform and flavor", async () => {
    const ctx = context();
    await middleware(
      new Request(
        "https://www.assistant-ui.com/docs/installation?platform=rn&view=radix-ui",
        {
          headers: { accept: "text/markdown" },
        },
      ),
      ctx,
    );
    expect(ctx.rewrite).toHaveBeenCalledWith(
      "/platform-llms.mdx/rn/radix/installation?platform=rn&view=radix-ui",
    );
  });

  it.each([
    ["/blocks/unknown.md", "*/*"],
    ["/blocks/unknown.mdx", "text/markdown"],
    ["/careers/unknown.md", "*/*"],
    ["/careers/unknown.mdx", "text/markdown"],
    ["/changelog/unknown.md", "*/*"],
    ["/changelog/unknown/2.mdx", "text/markdown"],
    ["/components/unknown.md", "*/*"],
    ["/demos/unknown.mdx", "text/markdown"],
    ["/library/section/unknown.md", "*/*"],
    ["/view/unknown.mdx", "text/markdown"],
  ])(
    "rewrites %s with Accept %s to the markdown 404 before a dynamic page answers it",
    async (pathname, accept) => {
      const ctx = context();
      await middleware(
        new Request(`https://www.assistant-ui.com${pathname}`, {
          headers: { accept },
        }),
        ctx,
      );
      expect(ctx.rewrite).toHaveBeenCalledWith(`/missing.md?path=${pathname}`);
    },
  );

  it.each(["/library/section/item", "/changelog", "/changelog.md"])(
    "leaves %s to its page",
    async (pathname) => {
      const ctx = context();
      await middleware(
        new Request(`https://www.assistant-ui.com${pathname}`),
        ctx,
      );
      expect(ctx.rewrite).not.toHaveBeenCalledWith(
        expect.stringContaining("/missing.md"),
      );
    },
  );

  it("counts agent reads without forwarding visitor identity", async () => {
    await run(
      new Request("https://www.assistant-ui.com/docs/installation.md", {
        headers: {
          "user-agent": "Claude-User (claude-code/2.1.332)",
          "x-forwarded-for": "203.0.113.9",
        },
      }),
    );
    expect(captureAgentEvent).toHaveBeenCalledWith(
      expect.any(Headers),
      "agent_docs_fetched",
      {
        kind: "markdown",
        path: "/docs/installation.md",
        negotiated: false,
        method: "GET",
        client: "claude-code",
        navigation: false,
      },
    );
  });

  it.each([
    ["/docs/installation", "Mozilla/5.0"],
    ["/llms.txt", "Mozilla/5.0 (compatible; bingbot/2.0)"],
    ["/llms.txt", "assistant-ui checker"],
  ])(
    "does not count a browser page, crawler, or internal check: %s %s",
    async (path, userAgent) => {
      await run(
        new Request(`https://www.assistant-ui.com${path}`, {
          headers: { "user-agent": userAgent, accept: "text/html" },
        }),
      );
      expect(captureAgentEvent).not.toHaveBeenCalled();
    },
  );
});
