import { createServer } from "node:http";
import { pathToFileURL } from "node:url";

/** @param {{ fetch(request: Request): Promise<Response> }} handler */
export function createVercelPreviewServer(handler) {
  return createServer(async (request, response) => {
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
      const result = await handler.fetch(
        new Request(`http://${request.headers.host}${request.url}`, {
          method: request.method,
          headers,
        }),
      );
      const body = Buffer.from(await result.arrayBuffer());
      response.writeHead(result.status, Object.fromEntries(result.headers));
      response.end(body);
    } catch (error) {
      console.error(error);
      response.writeHead(500).end("Vercel production preview failed.");
    }
  });
}

if (
  process.argv[1] &&
  import.meta.url === pathToFileURL(process.argv[1]).href
) {
  const { default: handler } = await import(
    pathToFileURL(process.argv[2]).href
  );
  const server = createVercelPreviewServer(handler);
  server.listen(0, "127.0.0.1", () => {
    const address = server.address();
    console.log(`Listening on http://127.0.0.1:${address.port}`);
  });
}
