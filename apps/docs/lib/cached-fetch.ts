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
        if (!response.ok) throw response;
        return {
          body: await withTimeout(response.text()),
          status: response.status,
          headers: Object.fromEntries(response.headers),
        };
      },
      ["docs-upstream", revalidate],
      { revalidate },
    );
    const response = await read(url, headersDigest(requestHeaders));
    return new Response(response.body, response);
  } catch (error) {
    if (error instanceof Response) return error;
    throw error;
  }
}
