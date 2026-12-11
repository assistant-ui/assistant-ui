import { afterEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";
import { DELETE, GET, OPTIONS, PATCH, POST, PUT } from "./route";

afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

describe("LangGraph proxy", () => {
  it("rejects cross-site browser requests before contacting LangGraph", async () => {
    const fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);

    const response = await POST(
      new NextRequest("https://app.example/api/threads", {
        method: "POST",
        headers: { "sec-fetch-site": "cross-site" },
        body: "{}",
      }),
    );

    expect(response.status).toBe(403);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("rejects foreign origins when Fetch Metadata is unavailable", async () => {
    const fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);

    const response = await POST(
      new NextRequest("https://app.example/api/threads", {
        method: "POST",
        headers: { origin: "https://attacker.example" },
        body: "{}",
      }),
    );

    expect(response.status).toBe(403);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("accepts a matching Origin when Fetch Metadata is unavailable", async () => {
    vi.stubEnv("LANGGRAPH_API_URL", "https://agent.example");
    const fetchMock = vi
      .fn()
      .mockResolvedValue(new Response('{"thread_id":"thread-1"}'));
    vi.stubGlobal("fetch", fetchMock);

    const response = await POST(
      new NextRequest("https://app.example/api/threads", {
        method: "POST",
        headers: { origin: "https://app.example" },
        body: "{}",
      }),
    );

    expect(response.status).toBe(200);
    expect(fetchMock).toHaveBeenCalledOnce();
  });

  it("preserves same-origin proxy requests without exposing CORS or cookies", async () => {
    vi.stubEnv("LANGGRAPH_API_URL", "https://agent.example");
    vi.stubEnv("LANGCHAIN_API_KEY", "secret-key");
    const fetchMock = vi.fn().mockResolvedValue(
      new Response('{"thread_id":"thread-1"}', {
        headers: {
          "Access-Control-Allow-Credentials": "true",
          "Access-Control-Allow-Headers": "x-api-key",
          "Access-Control-Allow-Methods": "POST",
          "Access-Control-Allow-Origin": "*",
          "Content-Type": "application/json",
          "Set-Cookie": "upstream=value",
        },
      }),
    );
    vi.stubGlobal("fetch", fetchMock);

    const response = await POST(
      new NextRequest("http://app.internal/api/threads?_path=threads&limit=1", {
        method: "POST",
        headers: {
          accept: "application/json",
          "content-type": "application/json",
          "sec-fetch-site": "same-origin",
        },
        body: "{}",
      }),
    );

    expect(fetchMock).toHaveBeenCalledOnce();
    const [url, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect(url).toBe("https://agent.example/threads?limit=1");
    expect(init.method).toBe("POST");
    expect(init.body).toBe("{}");
    expect(new Headers(init.headers).get("x-api-key")).toBe("secret-key");
    expect(new Headers(init.headers).get("content-type")).toBe(
      "application/json",
    );
    expect(response.status).toBe(200);
    expect(response.headers.get("access-control-allow-credentials")).toBeNull();
    expect(response.headers.get("access-control-allow-headers")).toBeNull();
    expect(response.headers.get("access-control-allow-methods")).toBeNull();
    expect(response.headers.get("access-control-allow-origin")).toBeNull();
    expect(response.headers.get("set-cookie")).toBeNull();
    expect(response.headers.get("cache-control")).toBe("no-store");
  });

  it("forwards Last-Event-ID so a joined run's stream can replay or resume", async () => {
    vi.stubEnv("LANGGRAPH_API_URL", "https://agent.example");
    const fetchMock = vi.fn().mockResolvedValue(new Response("{}"));
    vi.stubGlobal("fetch", fetchMock);

    await GET(
      new NextRequest(
        "https://app.example/api/threads/thread-1/runs/run-1/stream",
        { headers: { "last-event-id": "-1", "sec-fetch-site": "same-origin" } },
      ),
    );

    const [, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect(new Headers(init.headers).get("last-event-id")).toBe("-1");
  });

  it("fails closed when the upstream URL is missing", async () => {
    vi.stubEnv("LANGGRAPH_API_URL", "");
    const fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);

    const response = await POST(
      new NextRequest("https://app.example/api/threads", {
        method: "POST",
        body: "{}",
      }),
    );

    expect(response.status).toBe(503);
    await expect(response.json()).resolves.toEqual({
      error: "LANGGRAPH_API_URL is not configured.",
    });
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("returns 404 for a disallowed path even when the upstream URL is missing", async () => {
    vi.stubEnv("LANGGRAPH_API_URL", "");

    const response = await POST(
      new NextRequest("https://app.example/api/assistants/search", {
        method: "POST",
        body: "{}",
      }),
    );

    expect(response.status).toBe(404);
  });

  it("rejects upstream redirects without exposing their location", async () => {
    vi.stubEnv("LANGGRAPH_API_URL", "https://agent.example");
    vi.stubEnv("LANGCHAIN_API_KEY", "secret-key");
    const fetchMock = vi.fn().mockResolvedValue(
      new Response(null, {
        status: 307,
        headers: { location: "https://redirect.example/threads" },
      }),
    );
    vi.stubGlobal("fetch", fetchMock);

    const response = await POST(
      new NextRequest("https://app.example/api/threads", {
        method: "POST",
        headers: { "sec-fetch-site": "same-origin" },
        body: "{}",
      }),
    );

    expect(response.status).toBe(502);
    expect(response.headers.get("location")).toBeNull();
    await expect(response.json()).resolves.toEqual({
      error: "LangGraph returned an unexpected redirect.",
    });
    const [, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect(init.redirect).toBe("manual");
  });

  it("passes an upstream 304 through instead of failing it as a redirect", async () => {
    vi.stubEnv("LANGGRAPH_API_URL", "https://agent.example");
    const fetchMock = vi
      .fn()
      .mockResolvedValue(new Response(null, { status: 304 }));
    vi.stubGlobal("fetch", fetchMock);

    const response = await GET(
      new NextRequest("https://app.example/api/threads/thread-1/state", {
        method: "GET",
        headers: { "sec-fetch-site": "same-origin" },
      }),
    );

    expect(response.status).toBe(304);
  });

  it("does not approve cross-site preflight requests", async () => {
    const response = OPTIONS(
      new NextRequest("https://app.example/api/threads", {
        method: "OPTIONS",
        headers: { "sec-fetch-site": "cross-site" },
      }),
    );

    expect(response.status).toBe(403);
    expect(response.headers.get("access-control-allow-origin")).toBeNull();
  });

  it.each([
    ["POST", "threads"],
    ["GET", "info"],
    ["GET", "threads/thread-1/state"],
    ["GET", "threads/thread-1/stream"],
    ["GET", "threads/thread-1/runs"],
    ["GET", "threads/thread-1/runs/run-1"],
    ["GET", "threads/thread-1/runs/run-1/stream"],
    ["POST", "threads/thread-1/history"],
    ["POST", "threads/thread-1/runs"],
    ["POST", "threads/thread-1/runs/stream"],
    ["POST", "threads/thread-1/runs/run-1/cancel"],
  ])("forwards %s /%s", async (method, path) => {
    vi.stubEnv("LANGGRAPH_API_URL", "https://agent.example");
    const fetchMock = vi.fn().mockResolvedValue(new Response("{}"));
    vi.stubGlobal("fetch", fetchMock);

    const request = new NextRequest(`https://app.example/api/${path}`, {
      method,
      ...(method === "POST" ? { body: "{}" } : {}),
    });
    const response =
      method === "GET" ? await GET(request) : await POST(request);

    expect(response.status).toBe(200);
    expect(fetchMock).toHaveBeenCalledOnce();
    expect(fetchMock.mock.calls[0]?.[0]).toBe(`https://agent.example/${path}`);
  });

  it.each([
    ["GET", "threads"],
    ["POST", "threads/thread-1/state"],
    ["POST", "assistants/search"],
    ["POST", "threads/prune"],
    ["POST", "threads/thread-1/runs/run-1"],
    ["POST", "threads/thread-1/runs/%2Fadmin/cancel"],
    ["POST", "threads/thread-1/commands"],
    ["POST", "threads/thread-1/stream/events"],
  ])("returns 404 for %s /%s", async (method, path) => {
    vi.stubEnv("LANGGRAPH_API_URL", "https://agent.example");
    const fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);

    const request = new NextRequest(`https://app.example/api/${path}`, {
      method,
      ...(method === "POST" ? { body: "{}" } : {}),
    });
    const response =
      method === "GET" ? await GET(request) : await POST(request);

    expect(response.status).toBe(404);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("returns 404 for same-origin preflight requests", () => {
    expect(
      OPTIONS(new NextRequest("https://app.example/api/threads")).status,
    ).toBe(404);
  });

  it.each([
    ["PUT", PUT],
    ["PATCH", PATCH],
    ["DELETE", DELETE],
  ])("returns 404 for %s without forwarding", (_method, handler) => {
    const fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);

    expect(handler().status).toBe(404);
    expect(fetchMock).not.toHaveBeenCalled();
  });
});
