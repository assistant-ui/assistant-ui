import { z } from "zod";

export const maxDuration = 30;

const bodySchema = z.object({
  url: z.string().url(),
  input: z.record(z.string(), z.unknown()),
});

/** Posts a "Call a URL" tool's inputs to its URL and returns what came back. */
export async function POST(req: Request) {
  // Any route file under app/ is a public endpoint on the site that serves it, and this one fetches any URL it is given, so it runs only when switched on.
  if (process.env["BLOCKS_LIVE_API"] !== "true") {
    return Response.json(
      {
        error:
          "Calling a URL is off. Set BLOCKS_LIVE_API to true in .env.local to use it on your own machine.",
      },
      { status: 403 },
    );
  }
  const body = bodySchema.safeParse(await req.json().catch(() => undefined));
  if (!body.success)
    return Response.json(
      { error: "The request needs a URL and the tool's inputs." },
      { status: 400 },
    );
  const url = new URL(body.data.url);
  if (url.protocol !== "http:" && url.protocol !== "https:")
    return Response.json(
      { error: "Only http and https URLs can be called." },
      { status: 400 },
    );

  try {
    const response = await fetch(url, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(body.data.input),
      signal: AbortSignal.timeout(10_000),
    });
    const text = (await response.text()).slice(0, 4000);
    let parsed: unknown = text;
    try {
      parsed = JSON.parse(text);
    } catch {
      // Not JSON; the model gets the text as it came.
    }
    return Response.json({ status: response.status, body: parsed });
  } catch (error) {
    return Response.json(
      {
        error:
          error instanceof Error && error.name === "TimeoutError"
            ? "The URL took longer than 10 seconds to answer."
            : `The URL could not be reached: ${error instanceof Error ? error.message : "unknown error"}.`,
      },
      { status: 502 },
    );
  }
}
