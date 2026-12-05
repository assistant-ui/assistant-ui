import "server-only";
import { unstable_cache } from "@farm.js/core/cache";
import { withTimeout } from "./with-timeout";

// Farm keys a cached function by its raw argument values, so credentials are
// left out of the key; the request itself still sends them.
const SECRET_HEADERS = new Set([
  "authorization",
  "cookie",
  "proxy-authorization",
]);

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
  const keyHeaders = Object.fromEntries(
    Object.entries(requestHeaders).filter(
      ([name]) => !SECRET_HEADERS.has(name),
    ),
  );
  try {
    const read = unstable_cache(
      async (url: string, _keyHeaders: Record<string, string>) => {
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
    const response = await read(url, keyHeaders);
    return new Response(response.body, response);
  } catch (error) {
    if (error instanceof Response) return error;
    throw error;
  }
}
