import { afterEach, describe, expect, it, vi } from "vitest";
import {
  ANONYMOUS_SESSION_COOKIE,
  createAnonymousSessionToken,
  getAnonymousSession,
  isPublicAssistantBrowserRequest,
  requirePublicAssistantSession,
  verifyAnonymousSessionToken,
} from "./anonymous-session";

const BROWSER_UA =
  "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/158.0.0.0 Safari/537.36";

const secret = "test-secret-with-enough-entropy";
const browserHeaders = {
  "user-agent": BROWSER_UA,
  "sec-fetch-mode": "cors",
  "sec-fetch-site": "same-origin",
};

afterEach(() => {
  vi.unstubAllEnvs();
});

describe("anonymous session tokens", () => {
  it("verifies an untampered, unexpired token", () => {
    const token = createAnonymousSessionToken({
      secret,
      id: "session_1234567890",
      now: 1_000,
    });

    expect(verifyAnonymousSessionToken({ token, secret, now: 2_000 })).toEqual({
      id: "session_1234567890",
      expiresAt: 86_401_000,
    });
  });

  it("rejects tampered and expired tokens", () => {
    const token = createAnonymousSessionToken({
      secret,
      id: "session_1234567890",
      now: 1_000,
    });

    expect(
      verifyAnonymousSessionToken({
        token: `${token.slice(0, -1)}x`,
        secret,
        now: 2_000,
      }),
    ).toBeNull();
    expect(
      verifyAnonymousSessionToken({ token, secret, now: 86_401_001 }),
    ).toBeNull();
  });

  it("reads a valid token from the HttpOnly cookie", () => {
    vi.stubEnv("AUI_ANONYMOUS_SESSION_SECRET", secret);
    const token = createAnonymousSessionToken({
      secret,
      id: "session_1234567890",
    });
    const request = new Request("https://www.assistant-ui.com/api/chat", {
      headers: {
        ...browserHeaders,
        cookie: `${ANONYMOUS_SESSION_COOKIE}=${token}`,
      },
    });

    expect(getAnonymousSession(request)?.id).toBe("session_1234567890");
  });
});

describe("public assistant browser boundary", () => {
  it("accepts the real same-origin GET shape without origin or referer", () => {
    const request = new Request("https://www.assistant-ui.com/api/chat", {
      headers: browserHeaders,
    });

    expect(isPublicAssistantBrowserRequest(request)).toBe(true);
  });

  it("accepts explicitly supported browser demos", () => {
    const request = new Request("https://www.assistant-ui.com/api/chat", {
      headers: {
        origin: "https://assistant-ui-expo.vercel.app",
        "user-agent": BROWSER_UA,
        "sec-fetch-mode": "cors",
        "sec-fetch-site": "cross-site",
      },
    });

    expect(isPublicAssistantBrowserRequest(request)).toBe(true);
  });

  it("rejects raw curl-style requests and untrusted origins", () => {
    expect(
      isPublicAssistantBrowserRequest(
        new Request("https://www.assistant-ui.com/api/chat"),
      ),
    ).toBe(false);
    expect(
      isPublicAssistantBrowserRequest(
        new Request("https://www.assistant-ui.com/api/chat", {
          headers: {
            origin: "https://attacker.example",
            "user-agent": BROWSER_UA,
            "sec-fetch-mode": "cors",
            "sec-fetch-site": "cross-site",
          },
        }),
      ),
    ).toBe(false);
  });

  it.each([
    // User-Agents seen on /api/chat and /api/anonymous-session from scripts
    // that copy the browser's fetch metadata (Vercel request logs, Dec 2026).
    "ai-sdk/6.0.116 runtime/browser",
    "python-httpx/0.28.1",
    "Python/3.14 aiohttp/3.14.0",
    "curl/8.23.0",
    "GenericWebCrawler/1.0",
    "Mozilla/5.0",
    "",
  ])("rejects browser fetch metadata sent with User-Agent %j", (ua) => {
    const headers = new Headers(browserHeaders);
    if (ua) headers.set("user-agent", ua);
    else headers.delete("user-agent");
    const request = new Request("https://www.assistant-ui.com/api/chat", {
      headers,
    });

    expect(isPublicAssistantBrowserRequest(request)).toBe(false);
  });

  it.each([
    "Mozilla/5.0 (Windows NT 10.0; Win64; x64; rv:161.0) Gecko/20100101 Firefox/161.0",
    "Mozilla/5.0 (iPhone; CPU iPhone OS 18_7 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/27.2 Mobile/15E148 Safari/604.1",
    "Mozilla/5.0 (X11; CrOS x86_64 14541.0.0) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/158.0.0.0 Safari/537.36",
  ])("accepts the browser User-Agent %j", (ua) => {
    const request = new Request("https://www.assistant-ui.com/api/chat", {
      headers: { ...browserHeaders, "user-agent": ua },
    });

    expect(isPublicAssistantBrowserRequest(request)).toBe(true);
  });

  it("rejects direct requests before checking a session token", () => {
    const result = requirePublicAssistantSession(
      new Request("https://www.assistant-ui.com/api/chat"),
    );

    expect(result).toBeInstanceOf(Response);
    expect((result as Response).status).toBe(403);
  });
});
