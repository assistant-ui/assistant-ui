import { afterEach, beforeEach, expect, it, vi } from "vitest";
import {
  ANONYMOUS_SESSION_HEADER,
  createAnonymousSessionToken,
  getAnonymousSessionSecret,
} from "@/lib/anonymous-session";
import { checkChatPreflight } from "./chat-preflight";

const BROWSER_UA =
  "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/158.0.0.0 Safari/537.36";

const sessionId = "signed-session-1234567890";

beforeEach(() => {
  vi.stubEnv("AUI_ANONYMOUS_SESSION_SECRET", "chat-preflight-test-secret");
});
afterEach(() => {
  vi.unstubAllEnvs();
});

function request(signed: boolean) {
  const headers = new Headers({
    "user-agent": BROWSER_UA,
    "sec-fetch-mode": "cors",
    "sec-fetch-site": "same-origin",
  });
  if (signed) {
    headers.set(
      ANONYMOUS_SESSION_HEADER,
      createAnonymousSessionToken({
        secret: getAnonymousSessionSecret()!,
        id: sessionId,
      }),
    );
  }
  return new Request("https://www.assistant-ui.com/api/chat", {
    method: "POST",
    headers,
    body: "{",
  });
}

it("refuses an unsigned request before consuming quota or reading the body", async () => {
  const req = request(false);
  const limit = vi.fn();
  const result = await checkChatPreflight(req, limit);

  expect(result).toBeInstanceOf(Response);
  expect((result as Response).status).toBe(401);
  expect(limit).not.toHaveBeenCalled();
  expect(req.bodyUsed).toBe(false);
});

it("returns the first limiter refusal intact and skips later limits", async () => {
  const req = request(true);
  const denied = new Response("limit reached", {
    status: 429,
    headers: { "Retry-After": "30" },
  });
  const next = vi.fn();

  expect(await checkChatPreflight(req, async () => denied, next)).toBe(denied);
  expect(next).not.toHaveBeenCalled();
  expect(req.bodyUsed).toBe(false);
});

it("checks each quota in order with the verified session and leaves the body for the route", async () => {
  const req = request(true);
  const first = vi.fn().mockResolvedValue(null);
  const second = vi.fn().mockResolvedValue(null);

  expect(await checkChatPreflight(req, first, second)).toMatchObject({
    id: sessionId,
  });
  expect(first).toHaveBeenCalledWith(req, sessionId);
  expect(second).toHaveBeenCalledWith(req, sessionId);
  expect(first).toHaveBeenCalledBefore(second);
  expect(req.bodyUsed).toBe(false);
});
