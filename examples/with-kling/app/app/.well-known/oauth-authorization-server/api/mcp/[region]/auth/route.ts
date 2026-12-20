import { proxyKlingMcp } from "../../../../../../api/mcp/proxy.mjs";

type RouteContext = {
  params: Promise<{ region: string }>;
};

export async function GET(req: Request, context: RouteContext) {
  const { region } = await context.params;
  return proxyKlingMcp(req, region, [
    ".well-known",
    "oauth-authorization-server",
    "auth",
  ]);
}
