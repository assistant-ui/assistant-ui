import { afterEach, describe, expect, it, vi } from "vitest";
import { POST } from "./route";

const VALID_USER_ID = "user-1234";
const ORIGINAL_API_KEY = process.env["ASSISTANT_API_KEY"];
const ORIGINAL_BASE_URL = process.env["ASSISTANT_BASE_URL"];

const restoreEnv = (key: string, value: string | undefined) => {
  if (value === undefined) delete process.env[key];
  else process.env[key] = value;
};

const makeRequest = (userId?: string) =>
  new Request("http://localhost:3000/api/assistant-token", {
    method: "POST",
    ...(userId === undefined ? {} : { headers: { "x-user-id": userId } }),
  });

afterEach(() => {
  restoreEnv("ASSISTANT_API_KEY", ORIGINAL_API_KEY);
  restoreEnv("ASSISTANT_BASE_URL", ORIGINAL_BASE_URL);
  vi.restoreAllMocks();
});

describe("POST /api/assistant-token", () => {
  it("validates API key and x-user-id before calling Assistant Cloud", async () => {
    delete process.env["ASSISTANT_API_KEY"];
    const fetchSpy = vi.spyOn(globalThis, "fetch");

    const missingKey = await POST(makeRequest(VALID_USER_ID));
    expect(missingKey.status).toBe(500);

    process.env["ASSISTANT_API_KEY"] = "test-api-key";
    const badUser = await POST(makeRequest("bad/id"));
    expect(badUser.status).toBe(400);
    expect(fetchSpy).not.toHaveBeenCalled();
  });

  it("mints a token with no-store caching and forwards a combined abort signal", async () => {
    process.env["ASSISTANT_API_KEY"] = "test-api-key";
    process.env["ASSISTANT_BASE_URL"] = "https://cloud.example.com///";
    const fetchSpy = vi
      .spyOn(globalThis, "fetch")
      .mockResolvedValue(Response.json({ token: "minted-token" }));

    const response = await POST(makeRequest(VALID_USER_ID));

    expect(response.status).toBe(200);
    expect(response.headers.get("Cache-Control")).toBe("no-store");
    await expect(response.json()).resolves.toEqual({ token: "minted-token" });

    const [url, init] = fetchSpy.mock.calls[0]!;
    expect(url).toBe("https://cloud.example.com/v1/auth/tokens");
    expect(init?.headers).toEqual({
      Authorization: "Bearer test-api-key",
      "Aui-User-Id": VALID_USER_ID,
      "Aui-Workspace-Id": VALID_USER_ID,
    });
    expect(init?.signal).toBeInstanceOf(AbortSignal);
  });

  it("returns 502 on upstream HTTP errors, network failures, or malformed token payloads", async () => {
    process.env["ASSISTANT_API_KEY"] = "test-api-key";
    const fetchSpy = vi.spyOn(globalThis, "fetch");

    fetchSpy.mockResolvedValueOnce(new Response("down", { status: 503 }));
    expect((await POST(makeRequest(VALID_USER_ID))).status).toBe(502);

    fetchSpy.mockRejectedValueOnce(new TypeError("fetch failed"));
    expect((await POST(makeRequest(VALID_USER_ID))).status).toBe(502);

    fetchSpy.mockResolvedValueOnce(Response.json({ token: "   " }));
    expect((await POST(makeRequest(VALID_USER_ID))).status).toBe(502);

    fetchSpy.mockResolvedValueOnce(new Response("not-json", { status: 200 }));
    expect((await POST(makeRequest(VALID_USER_ID))).status).toBe(502);
  });

  it("returns 504 when the upstream request times out", async () => {
    process.env["ASSISTANT_API_KEY"] = "test-api-key";
    const timeoutController = new AbortController();
    vi.spyOn(AbortSignal, "timeout").mockReturnValue(timeoutController.signal);
    vi.spyOn(globalThis, "fetch").mockImplementation((_url, init) => {
      return new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => {
          reject(
            init.signal?.reason ??
              new DOMException("Timed out", "TimeoutError"),
          );
        });
      });
    });

    const responsePromise = POST(makeRequest(VALID_USER_ID));
    timeoutController.abort(new DOMException("Timed out", "TimeoutError"));
    const response = await responsePromise;

    expect(response.status).toBe(504);
    await expect(response.json()).resolves.toEqual({
      error: "Assistant Cloud timed out",
    });
  });
});
