import { afterEach, describe, expect, it, vi } from "vitest";
import { POST } from "./route";

const VALID_USER_ID = "user-1234";
const ORIGINAL_API_KEY = process.env["ASSISTANT_API_KEY"];
const ORIGINAL_BASE_URL = process.env["ASSISTANT_BASE_URL"];

const restoreEnv = (key: string, value: string | undefined) => {
  if (value === undefined) {
    delete process.env[key];
  } else {
    process.env[key] = value;
  }
};

const makeRequest = (userId?: string, signal?: AbortSignal) =>
  new Request("http://localhost:3000/api/assistant-token", {
    method: "POST",
    ...(userId === undefined ? {} : { headers: { "x-user-id": userId } }),
    ...(signal === undefined ? {} : { signal }),
  });

afterEach(() => {
  restoreEnv("ASSISTANT_API_KEY", ORIGINAL_API_KEY);
  restoreEnv("ASSISTANT_BASE_URL", ORIGINAL_BASE_URL);
  vi.useRealTimers();
  vi.restoreAllMocks();
});

describe("POST /api/assistant-token", () => {
  it("returns 500 when ASSISTANT_API_KEY is missing", async () => {
    delete process.env["ASSISTANT_API_KEY"];
    const fetchSpy = vi.spyOn(globalThis, "fetch");

    const response = await POST(makeRequest(VALID_USER_ID));

    expect(response.status).toBe(500);
    await expect(response.json()).resolves.toEqual({
      error: "ASSISTANT_API_KEY is not set",
    });
    expect(fetchSpy).not.toHaveBeenCalled();
  });

  it.each([undefined, "", "short", "bad/user:id", "a".repeat(65)])(
    "returns 400 when x-user-id is invalid (%s)",
    async (userId) => {
      process.env["ASSISTANT_API_KEY"] = "test-api-key";
      const fetchSpy = vi.spyOn(globalThis, "fetch");

      const response = await POST(makeRequest(userId));

      expect(response.status).toBe(400);
      await expect(response.json()).resolves.toEqual({
        error: "invalid user id",
      });
      expect(fetchSpy).not.toHaveBeenCalled();
    },
  );

  it("mints a token with default Assistant Cloud URL and no-store cache headers", async () => {
    process.env["ASSISTANT_API_KEY"] = "test-api-key";
    delete process.env["ASSISTANT_BASE_URL"];
    const fetchSpy = vi
      .spyOn(globalThis, "fetch")
      .mockResolvedValue(
        Response.json({ token: "minted-token" }, { status: 200 }),
      );

    const response = await POST(makeRequest(VALID_USER_ID));

    expect(response.status).toBe(200);
    expect(response.headers.get("Cache-Control")).toBe("no-store");
    await expect(response.json()).resolves.toEqual({ token: "minted-token" });
    expect(fetchSpy).toHaveBeenCalledTimes(1);

    const [url, init] = fetchSpy.mock.calls[0]!;
    expect(url).toBe("https://backend.assistant-api.com/v1/auth/tokens");
    expect(init?.method).toBe("POST");
    expect(init?.headers).toEqual({
      Authorization: "Bearer test-api-key",
      "Aui-User-Id": VALID_USER_ID,
      "Aui-Workspace-Id": VALID_USER_ID,
    });
    expect(init?.signal).toBeInstanceOf(AbortSignal);
  });

  it("strips trailing slashes from ASSISTANT_BASE_URL", async () => {
    process.env["ASSISTANT_API_KEY"] = "test-api-key";
    process.env["ASSISTANT_BASE_URL"] = "https://cloud.example.com///";
    const fetchSpy = vi
      .spyOn(globalThis, "fetch")
      .mockResolvedValue(
        Response.json({ token: "custom-token" }, { status: 200 }),
      );

    const response = await POST(makeRequest(VALID_USER_ID));

    expect(response.status).toBe(200);
    expect(fetchSpy.mock.calls[0]![0]).toBe(
      "https://cloud.example.com/v1/auth/tokens",
    );
  });

  it("returns 502 and cancels the upstream body when Assistant Cloud returns a non-OK status", async () => {
    process.env["ASSISTANT_API_KEY"] = "test-api-key";
    const upstream = new Response("upstream unavailable", { status: 503 });
    const cancelSpy = vi.spyOn(upstream.body!, "cancel");
    vi.spyOn(globalThis, "fetch").mockResolvedValue(upstream);

    const response = await POST(makeRequest(VALID_USER_ID));

    expect(response.status).toBe(502);
    expect(cancelSpy).toHaveBeenCalledTimes(1);
    await expect(response.json()).resolves.toEqual({
      error: "Assistant Cloud answered 503",
    });
  });

  it("returns 502 when fetching Assistant Cloud rejects", async () => {
    process.env["ASSISTANT_API_KEY"] = "test-api-key";
    vi.spyOn(globalThis, "fetch").mockRejectedValue(
      new TypeError("fetch failed"),
    );

    const response = await POST(makeRequest(VALID_USER_ID));

    expect(response.status).toBe(502);
    await expect(response.json()).resolves.toEqual({
      error: "Assistant Cloud request failed",
    });
  });

  it("returns 504 when Assistant Cloud times out", async () => {
    vi.useFakeTimers();
    process.env["ASSISTANT_API_KEY"] = "test-api-key";

    let capturedSignal: AbortSignal | undefined;
    vi.spyOn(globalThis, "fetch").mockImplementation((_url, init) => {
      capturedSignal = init?.signal ?? undefined;
      return new Promise<Response>((_resolve, reject) => {
        capturedSignal?.addEventListener("abort", () => {
          reject(
            capturedSignal?.reason ?? new DOMException("Aborted", "AbortError"),
          );
        });
      });
    });

    const responsePromise = POST(makeRequest(VALID_USER_ID));
    await vi.advanceTimersByTimeAsync(10_000);
    const response = await responsePromise;

    expect(capturedSignal?.aborted).toBe(true);
    expect(response.status).toBe(504);
    await expect(response.json()).resolves.toEqual({
      error: "Assistant Cloud timed out",
    });
  });

  it("returns 504 when reading the Assistant Cloud response body times out", async () => {
    vi.useFakeTimers();
    process.env["ASSISTANT_API_KEY"] = "test-api-key";

    let capturedSignal: AbortSignal | undefined;
    vi.spyOn(globalThis, "fetch").mockImplementation(async (_url, init) => {
      capturedSignal = init?.signal ?? undefined;
      return {
        ok: true,
        status: 200,
        json: () =>
          new Promise<unknown>((_resolve, reject) => {
            capturedSignal?.addEventListener("abort", () => {
              reject(
                capturedSignal?.reason ??
                  new DOMException("Aborted", "AbortError"),
              );
            });
          }),
      } as unknown as Response;
    });

    const responsePromise = POST(makeRequest(VALID_USER_ID));
    await vi.advanceTimersByTimeAsync(10_000);
    const response = await responsePromise;

    expect(capturedSignal?.aborted).toBe(true);
    expect(response.status).toBe(504);
    await expect(response.json()).resolves.toEqual({
      error: "Assistant Cloud timed out",
    });
  });

  it("returns 502 when Assistant Cloud returns invalid JSON", async () => {
    process.env["ASSISTANT_API_KEY"] = "test-api-key";
    vi.spyOn(globalThis, "fetch").mockResolvedValue(
      new Response("not-json", { status: 200 }),
    );

    const response = await POST(makeRequest(VALID_USER_ID));

    expect(response.status).toBe(502);
    await expect(response.json()).resolves.toEqual({
      error: "Assistant Cloud returned an invalid token response",
    });
  });

  it.each([{}, { token: "" }, { token: "   " }, { token: 123 }, null])(
    "returns 502 when Assistant Cloud returns an invalid token payload (%j)",
    async (payload) => {
      process.env["ASSISTANT_API_KEY"] = "test-api-key";
      vi.spyOn(globalThis, "fetch").mockResolvedValue(
        Response.json(payload, { status: 200 }),
      );

      const response = await POST(makeRequest(VALID_USER_ID));

      expect(response.status).toBe(502);
      await expect(response.json()).resolves.toEqual({
        error: "Assistant Cloud returned an invalid token response",
      });
    },
  );

  it("returns 499 when the caller aborts the request", async () => {
    process.env["ASSISTANT_API_KEY"] = "test-api-key";
    const callerController = new AbortController();

    let capturedSignal: AbortSignal | undefined;
    vi.spyOn(globalThis, "fetch").mockImplementation((_url, init) => {
      capturedSignal = init?.signal ?? undefined;
      return new Promise<Response>((_resolve, reject) => {
        capturedSignal?.addEventListener("abort", () => {
          reject(
            capturedSignal?.reason ?? new DOMException("Aborted", "AbortError"),
          );
        });
      });
    });

    const responsePromise = POST(
      makeRequest(VALID_USER_ID, callerController.signal),
    );
    callerController.abort();
    const response = await responsePromise;

    expect(capturedSignal?.aborted).toBe(true);
    expect(response.status).toBe(499);
    await expect(response.json()).resolves.toEqual({
      error: "Request aborted",
    });
  });

  it("returns 499 when the caller aborts while reading the response body", async () => {
    process.env["ASSISTANT_API_KEY"] = "test-api-key";
    const callerController = new AbortController();

    let capturedSignal: AbortSignal | undefined;
    let bodyPending!: () => void;
    const bodyReady = new Promise<void>((resolve) => {
      bodyPending = resolve;
    });

    vi.spyOn(globalThis, "fetch").mockImplementation(async (_url, init) => {
      capturedSignal = init?.signal ?? undefined;
      return {
        ok: true,
        status: 200,
        json: () => {
          bodyPending();
          return new Promise<unknown>((_resolve, reject) => {
            capturedSignal?.addEventListener("abort", () => {
              reject(
                capturedSignal?.reason ??
                  new DOMException("Aborted", "AbortError"),
              );
            });
          });
        },
      } as unknown as Response;
    });

    const responsePromise = POST(
      makeRequest(VALID_USER_ID, callerController.signal),
    );
    await bodyReady;
    callerController.abort();
    const response = await responsePromise;

    expect(capturedSignal?.aborted).toBe(true);
    expect(response.status).toBe(499);
    await expect(response.json()).resolves.toEqual({
      error: "Request aborted",
    });
  });
});
