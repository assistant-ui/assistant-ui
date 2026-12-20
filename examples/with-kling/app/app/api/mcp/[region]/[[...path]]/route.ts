import { proxyKlingMcp } from "../../proxy.mjs";

type RouteContext = {
  params: Promise<{ region: string; path?: string[] }>;
};

async function handle(req: Request, context: RouteContext) {
  const { region, path } = await context.params;
  return proxyKlingMcp(req, region, path ?? []);
}

export const GET = handle;
export const POST = handle;
export const DELETE = handle;
