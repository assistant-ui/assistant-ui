// Mints an Assistant Cloud token for the browser with the project API key,
// which stays on the server. The durable server uses the same key, user and
// workspace to hold run leases and store replies.
//
// The user id here is whatever the browser sends, which suits a local
// prototype only. In production, read it from your own session.

const DEFAULT_CLOUD_URL = "https://backend.assistant-api.com";
const TOKEN_TIMEOUT_MS = 10_000;

const upstreamErrorResponse = (
  timedOut: boolean,
  aborted: boolean,
  fallbackError: string,
) => {
  if (timedOut) {
    return Response.json(
      { error: "Assistant Cloud timed out" },
      { status: 504 },
    );
  }
  if (aborted) {
    return Response.json({ error: "Request aborted" }, { status: 499 });
  }
  return Response.json({ error: fallbackError }, { status: 502 });
};

export async function POST(request: Request) {
  const apiKey = process.env["ASSISTANT_API_KEY"];
  if (!apiKey)
    return Response.json(
      { error: "ASSISTANT_API_KEY is not set" },
      { status: 500 },
    );
  const userId = request.headers.get("x-user-id") ?? "";
  if (!/^[A-Za-z0-9_-]{8,64}$/.test(userId))
    return Response.json({ error: "invalid user id" }, { status: 400 });

  const cloudUrl = (
    process.env["ASSISTANT_BASE_URL"] || DEFAULT_CLOUD_URL
  ).replace(/\/+$/, "");

  const timeoutController = new AbortController();
  const timer = setTimeout(() => timeoutController.abort(), TOKEN_TIMEOUT_MS);
  const signal = request.signal
    ? AbortSignal.any([request.signal, timeoutController.signal])
    : timeoutController.signal;

  try {
    let response: Response;
    try {
      response = await fetch(`${cloudUrl}/v1/auth/tokens`, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${apiKey}`,
          "Aui-User-Id": userId,
          "Aui-Workspace-Id": userId,
        },
        signal,
      });
    } catch {
      return upstreamErrorResponse(
        timeoutController.signal.aborted,
        Boolean(request.signal?.aborted),
        "Assistant Cloud request failed",
      );
    }

    if (!response.ok)
      return Response.json(
        { error: `Assistant Cloud answered ${response.status}` },
        { status: 502 },
      );

    let data: unknown;
    try {
      data = await response.json();
    } catch {
      return upstreamErrorResponse(
        timeoutController.signal.aborted,
        Boolean(request.signal?.aborted),
        "Assistant Cloud returned an invalid token response",
      );
    }

    const token =
      typeof data === "object" && data !== null && "token" in data
        ? (data as { token?: unknown }).token
        : undefined;
    if (typeof token !== "string" || token.length === 0)
      return Response.json(
        { error: "Assistant Cloud returned an invalid token response" },
        { status: 502 },
      );

    return Response.json(
      { token },
      { headers: { "Cache-Control": "no-store" } },
    );
  } finally {
    clearTimeout(timer);
  }
}
