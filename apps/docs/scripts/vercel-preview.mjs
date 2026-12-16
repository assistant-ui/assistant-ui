import { existsSync } from "node:fs";
import { createServer } from "node:http";
import path from "node:path";
import { pathToFileURL } from "node:url";

/** @param {{ fetch(request: Request): Promise<Response> }} handler */
export function createVercelPreviewServer(handler) {
  const server = createServer(async (request, response) => {
    if (request.method !== "GET" && request.method !== "HEAD") {
      response.writeHead(405, { allow: "GET, HEAD" }).end();
      return;
    }
    try {
      const headers = new Headers();
      for (let index = 0; index < request.rawHeaders.length; index += 2) {
        headers.append(
          request.rawHeaders[index],
          request.rawHeaders[index + 1],
        );
      }
      const address = server.address();
      const port = address && typeof address !== "string" ? address.port : 3000;
      const origin = `http://127.0.0.1:${port}`;
      const result = await handler.fetch(
        new Request(new URL(request.url ?? "/", origin), {
          method: request.method,
          headers,
        }),
      );
      const body = Buffer.from(await result.arrayBuffer());
      const outHeaders = {};
      for (const [key, value] of result.headers) {
        if (key.toLowerCase() !== "set-cookie") outHeaders[key] = value;
      }
      const setCookies = result.headers.getSetCookie();
      if (setCookies.length > 0) outHeaders["set-cookie"] = setCookies;
      response.writeHead(result.status, outHeaders);
      response.end(body);
    } catch (error) {
      console.error(error);
      response.writeHead(500).end("Vercel production preview failed.");
    }
  });
  return server;
}

if (
  process.argv[1] &&
  import.meta.url === pathToFileURL(process.argv[1]).href
) {
  const target = process.argv[2];
  if (!target) {
    throw new Error("Usage: node vercel-preview.mjs <server-entry.mjs>");
  }
  const entry = path.resolve(target);
  if (!existsSync(entry) || !entry.endsWith(".mjs")) {
    throw new Error(`Invalid Vercel preview server entry: ${target}`);
  }
  const { default: handler } = await import(pathToFileURL(entry).href);
  const server = createVercelPreviewServer(handler);
  server.listen(0, "127.0.0.1", () => {
    const address = server.address();
    console.log(`Listening on http://127.0.0.1:${address.port}`);
  });
}
