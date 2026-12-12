import { MARKDOWN_ROUTE_REWRITES } from "@/lib/markdown-route-rules";
import {
  agentClientFamily,
  agentDocsRead,
  captureAgentEvent,
} from "@/lib/agent-telemetry";
import type { RequestMiddlewareContext } from "@farm.js/core/middleware";
import { answerAnalytics } from "@/lib/analytics-proxy";
import { matchRewrite } from "@/lib/rewrite-rules";

export const config = { matcher: ["/:path*"], cache: "public" };

const PACKAGE_NAME = /^(?:@[a-z0-9-]+\/)?[a-z0-9-][a-z0-9._-]*$/i;

function legacyChangelogUrl(url: URL): URL {
  const pkg = url.searchParams.get("pkg") ?? "";
  const page = Number(url.searchParams.get("page"));
  const segments = [
    PACKAGE_NAME.test(pkg) ? pkg : null,
    Number.isInteger(page) && page > 1 ? String(page) : null,
  ].filter((s): s is string => s !== null);
  const target = new URL(url);
  target.pathname = ["/changelog", ...segments].join("/");
  target.search = "";
  return target;
}

export function middleware(
  request: Request,
  context: RequestMiddlewareContext,
) {
  const requestUrl = new URL(request.url);
  if (
    requestUrl.hostname === "assistant-ui.com" &&
    requestUrl.pathname !== "/apps" &&
    !requestUrl.pathname.startsWith("/apps/")
  ) {
    requestUrl.hostname = "www.assistant-ui.com";
    requestUrl.protocol = "https:";
    return Response.redirect(requestUrl, 308);
  }
  // Pages answer at their slashless URL. The proxied analytics paths
  // (PostHog's /ph/e/) and API routes keep the path as sent.
  if (
    requestUrl.pathname.length > 1 &&
    requestUrl.pathname.endsWith("/") &&
    !/^\/(?:ph|umami|api)\//.test(requestUrl.pathname)
  ) {
    requestUrl.pathname = requestUrl.pathname.replace(/\/+$/, "") || "/";
    return Response.redirect(requestUrl, 308);
  }
  const read = agentDocsRead(requestUrl.pathname, request.headers);
  const client = agentClientFamily(request.headers.get("user-agent"));
  if (read && client !== "crawler" && client !== "internal") {
    captureAgentEvent(request.headers, "agent_docs_fetched", {
      kind: read.kind,
      path: read.path,
      negotiated: read.negotiated,
      method: request.method,
      client,
      navigation: request.headers.get("sec-fetch-mode") === "navigate",
    });
  }
  const analytics = answerAnalytics(request);
  if (analytics) return analytics;

  const url = new URL(request.url);
  if (url.pathname === "/changelog") {
    if (!url.searchParams.has("pkg") && !url.searchParams.has("page")) return;
    return Response.redirect(legacyChangelogUrl(url), 308);
  }

  const destination = matchRewrite(MARKDOWN_ROUTE_REWRITES, request);
  if (destination) context.rewrite(destination);
  return undefined;
}
