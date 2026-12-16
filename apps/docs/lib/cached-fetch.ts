import "server-only";
import { createHash } from "node:crypto";
import { unstable_cache } from "@farm.js/core/cache";
import { withTimeout } from "./with-timeout";

// Farm keys a cached function by its raw argument values, so the headers go
// into the key only as a digest: no header value, credential or not, is
// written there, and a different header set still gets its own entry.
function headersDigest(headers: Record<string, string>) {
  return createHash("sha256")
    .update(JSON.stringify(Object.entries(headers).sort()))
    .digest("hex");
}

const NULL_BODY_STATUSES = new Set([204, 205, 304]);

export async function cachedFetch(
  url: string,
  revalidate: number,
  headers?: HeadersInit,
): Promise<Response> {
  const requestHeaders = Object.fromEntries(new Headers(headers));
  if (revalidate === 0) {
    return withTimeout(
      fetch(url, { headers: requestHeaders, cache: "no-store" }),
    );
  }
  try {
    const read = unstable_cache(
      async (url: string, _headersDigest: string) => {
        const response = await withTimeout(
          fetch(url, { headers: requestHeaders }),
        );
        // 202 (e.g. GitHub stats still computing) is not a final answer to cache.
        if (!response.ok || response.status === 202) throw response;
        const responseHeaders = new Headers(response.headers);
        responseHeaders.delete("content-encoding");
        responseHeaders.delete("content-length");
        return {
          body: NULL_BODY_STATUSES.has(response.status)
            ? null
            : await withTimeout(response.text()),
          status: response.status,
          headers: Object.fromEntries(responseHeaders),
        };
      },
      ["docs-upstream", revalidate],
      { revalidate },
    );
    const response = await read(url, headersDigest(requestHeaders));
    return new Response(response.body, {
      status: response.status,
      headers: response.headers,
    });
  } catch (error) {
    if (error instanceof Response) return error;
    throw error;
  }
}
