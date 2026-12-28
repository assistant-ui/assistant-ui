import { afterEach, describe, expect, it, vi } from "vitest";
import { POST } from "../app/api/chat+api";

function chatRequest(headers: Record<string, string>) {
  return new Request("https://app.example/api/chat", {
    method: "POST",
    headers,
    body: "not json",
  });
}

afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
});

describe("chat route", () => {
  it.each<{ label: string; headers: Record<string, string> }>([
    {
      label: "a same-site browser request",
      headers: { "sec-fetch-site": "same-site" },
    },
    {
      label: "a cross-site browser request",
      headers: { "sec-fetch-site": "cross-site" },
    },
    { label: "a foreign Origin", headers: { origin: "https://evil.example" } },
    { label: "an unparsable Origin", headers: { origin: "not a url" } },
  ])("refuses $label before calling the model", async ({ headers }) => {
    const fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);

    const response = await POST(chatRequest(headers));

    expect(response.status).toBe(403);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("passes the system prompt from the request to the model", async () => {
    const fetchMock = vi.fn<typeof fetch>(async () =>
      Response.json({ error: { message: "test model" } }, { status: 400 }),
    );
    vi.stubGlobal("fetch", fetchMock);
    vi.stubEnv("OPENAI_API_KEY", "test-key");

    const response = await POST(
      new Request("https://app.example/api/chat", {
        method: "POST",
        body: JSON.stringify({
          system: "Answer in French.",
          messages: [
            { id: "1", role: "user", parts: [{ type: "text", text: "Hello" }] },
          ],
        }),
      }),
    );
    await response.text();

    const body = JSON.parse(String(fetchMock.mock.calls[0]?.[1]?.body));
    expect(body.input[0]).toMatchObject({ content: "Answer in French." });
  });
});
