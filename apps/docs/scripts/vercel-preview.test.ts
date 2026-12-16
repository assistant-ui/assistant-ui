import { once } from "node:events";
import { describe, expect, it } from "vitest";
import { createVercelPreviewServer } from "./vercel-preview.mjs";

describe("Vercel production collection", () => {
  it("serves the Fetch entry and preserves request headers, status and response body", async () => {
    const server = createVercelPreviewServer({
      async fetch(request: Request) {
        const path = new URL(request.url).pathname;
        const headers = new Headers({
          "content-type": "text/markdown",
          "x-verified": "yes",
        });
        headers.append("set-cookie", "a=1; Path=/");
        headers.append("set-cookie", "b=2; Path=/");
        return new Response(`${path}:${request.headers.get("accept")}`, {
          status: 404,
          headers,
        });
      },
    });
    server.listen(0, "127.0.0.1");
    await once(server, "listening");
    try {
      const address = server.address();
      if (!address || typeof address === "string")
        throw new Error("No test port.");
      const response = await fetch(`http://127.0.0.1:${address.port}/missing`, {
        headers: { accept: "text/markdown" },
        signal: AbortSignal.timeout(1_000),
      });
      expect(response.status).toBe(404);
      expect(response.headers.get("x-verified")).toBe("yes");
      expect(response.headers.getSetCookie()).toEqual([
        "a=1; Path=/",
        "b=2; Path=/",
      ]);
      expect(await response.text()).toBe("/missing:text/markdown");
    } finally {
      server.close();
      await once(server, "close");
    }
  });
});
