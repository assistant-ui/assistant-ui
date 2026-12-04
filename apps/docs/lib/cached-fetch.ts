import "server-only";
import { unstable_cache } from "@farm.js/core/cache";
import { withTimeout } from "./with-timeout";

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
      async (url: string, headers: Record<string, string>) => {
        const response = await withTimeout(fetch(url, { headers }));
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
    const response = await read(url, requestHeaders);
    return new Response(response.body, response);
  } catch (error) {
    if (error instanceof Response) return error;
    throw error;
  }
}
