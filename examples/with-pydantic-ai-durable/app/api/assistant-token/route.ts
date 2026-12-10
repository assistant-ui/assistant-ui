// Mints an Assistant Cloud token for the browser with the project API key,
// which stays on the server. The durable server uses the same key, user and
// workspace to hold run leases and store replies.
//
// The user id here is whatever the browser sends, which suits a local
// prototype only. In production, read it from your own session.

const cloudUrl = (
  process.env["ASSISTANT_BASE_URL"] || "https://backend.assistant-api.com"
).replace(/\/+$/, "");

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
  const response = await fetch(`${cloudUrl}/v1/auth/tokens`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${apiKey}`,
      "Aui-User-Id": userId,
      "Aui-Workspace-Id": userId,
    },
  });
  if (!response.ok)
    return Response.json(
      { error: `Assistant Cloud answered ${response.status}` },
      { status: 502 },
    );
  const { token } = (await response.json()) as { token: string };
  return Response.json({ token }, { headers: { "Cache-Control": "no-store" } });
}
