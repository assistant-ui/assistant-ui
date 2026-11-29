import { fetchCatalog } from "../../../lib/modelpedia";

/** Every active chat model from Modelpedia, trimmed and cached for a day. */
export async function GET() {
  const catalog = await fetchCatalog();
  return Response.json(catalog, {
    headers: {
      "cache-control": "public, max-age=3600, s-maxage=86400",
    },
  });
}
