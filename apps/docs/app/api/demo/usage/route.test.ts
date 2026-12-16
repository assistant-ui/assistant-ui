import { afterEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  getAnonymousSession: vi.fn(),
  resolveDemoIdentity: vi.fn(),
  readDemoUsage: vi.fn(),
}));

vi.mock("@/lib/accounts-auth", () => ({
  // The session refresh in front of the route is aui-auth's, tested in lib/auth-origin.test.ts.
  withDocsSession: <T>(route: T) => route,
}));

vi.mock("@/lib/anonymous-session", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/anonymous-session")>()),
  getAnonymousSession: mocks.getAnonymousSession,
}));

vi.mock("@/lib/demo-usage", () => ({
  resolveDemoIdentity: mocks.resolveDemoIdentity,
  readDemoUsage: mocks.readDemoUsage,
}));

import { GET } from "./route";

const request = (headers: HeadersInit = { "sec-fetch-site": "same-origin" }) =>
  new Request("https://www.assistant-ui.com/api/demo/usage", { headers });

const usage = { used: 2, limit: 10, remaining: 8, resetAt: 1_796_601_600_000 };

afterEach(() => {
  vi.clearAllMocks();
});

describe("demo usage route", () => {
  it.each([
    ["a cross-site fetch", { "sec-fetch-site": "cross-site" }],
    [
      "a foreign Origin without Fetch Metadata",
      { origin: "https://evil.example" },
    ],
  ])("refuses %s without reading usage", async (_name, headers) => {
    const response = await GET(request(headers));

    expect(response.status).toBe(403);
    expect(response.headers.get("cache-control")).toBe("no-store");
    expect(mocks.readDemoUsage).not.toHaveBeenCalled();
  });

  it("answers a signed-out visitor's usage for their anonymous session", async () => {
    mocks.getAnonymousSession.mockReturnValue({ id: "anon-1" });
    const identity = { identity: "anon-1", signedIn: false, limit: 10 };
    mocks.resolveDemoIdentity.mockResolvedValue(identity);
    mocks.readDemoUsage.mockResolvedValue(usage);

    const response = await GET(
      request({
        "sec-fetch-site": "same-origin",
        "x-vercel-forwarded-for": "203.0.113.9",
      }),
    );

    expect(mocks.resolveDemoIdentity).toHaveBeenCalledWith("anon-1");
    expect(mocks.readDemoUsage).toHaveBeenCalledWith(identity, "203.0.113.9");
    expect(response.headers.get("cache-control")).toBe("no-store");
    expect(await response.json()).toEqual({ ...usage, signedIn: false });
  });

  it("answers a signed-in visitor with signedIn: true", async () => {
    mocks.getAnonymousSession.mockReturnValue(null);
    mocks.resolveDemoIdentity.mockResolvedValue({
      identity: "user-1",
      signedIn: true,
      limit: 30,
    });
    mocks.readDemoUsage.mockResolvedValue(usage);

    const response = await GET(request({}));

    expect(mocks.resolveDemoIdentity).toHaveBeenCalledWith("unknown");
    expect(await response.json()).toEqual({ ...usage, signedIn: true });
  });
});
