import { isAllowedRequestContext } from "../chat/validation.mjs";

const REGION_UPSTREAM = {
  global: "https://kling.ai",
  cn: "https://klingai.com",
};

const PATH_MAP = {
  "": { upstream: "/mcp/plugin", methods: new Set(["GET", "POST", "DELETE"]) },
  ".well-known/oauth-protected-resource": {
    upstream: "/.well-known/oauth-protected-resource/mcp/plugin",
    methods: new Set(["GET"]),
  },
  ".well-known/oauth-authorization-server": {
    upstream: "/.well-known/oauth-authorization-server/auth",
    methods: new Set(["GET"]),
  },
  ".well-known/oauth-authorization-server/auth": {
    upstream: "/.well-known/oauth-authorization-server/auth",
    methods: new Set(["GET"]),
  },
  "auth/.well-known/oauth-authorization-server": {
    upstream: "/.well-known/oauth-authorization-server/auth",
    methods: new Set(["GET"]),
  },
  "auth/register": { upstream: "/auth/register", methods: new Set(["POST"]) },
  "auth/token": { upstream: "/auth/token", methods: new Set(["POST"]) },
  "auth/revoke": { upstream: "/auth/revoke", methods: new Set(["POST"]) },
};

const FORWARD_REQUEST_HEADERS = [
  "accept",
  "authorization",
  "content-type",
  "last-event-id",
  "mcp-protocol-version",
  "mcp-session-id",
];

const FORWARD_RESPONSE_HEADERS = [
  "content-type",
  "mcp-session-id",
  "mcp-protocol-version",
  "cache-control",
];

function rewritePermittedLocation(locationValue, upstreamOrigin, proxyBaseUrl) {
  if (!locationValue) return null;
  try {
    const resolved = new URL(locationValue, upstreamOrigin);
    if (resolved.origin !== upstreamOrigin) return null;
    if (resolved.pathname === "/mcp/plugin") {
      return `${proxyBaseUrl}${resolved.search}`;
    }
    return resolved.toString();
  } catch {
    return null;
  }
}

/**
 * Resolves an allowlisted Kling upstream URL from `(region, pathSegments)`.
 * Returns `null` when either region or subpath is outside the static table.
 */
export function resolveKlingUpstream(region, pathSegments = [], method = "GET") {
  const origin = Object.hasOwn(REGION_UPSTREAM, region)
    ? REGION_UPSTREAM[region]
    : null;
  if (!origin) return null;

  const subpath = pathSegments.join("/");
  const route = Object.hasOwn(PATH_MAP, subpath) ? PATH_MAP[subpath] : null;
  if (!route) return null;
  if (!route.methods.has(method.toUpperCase())) return null;

  return {
    upstreamOrigin: origin,
    upstreamPath: route.upstream,
    upstreamUrl: `${origin}${route.upstream}`,
    subpath,
  };
}

/**
 * Rewrites upstream OAuth / resource metadata so browser clients complete
 * discovery, DCR, and token exchange through the same-origin proxy while
 * performing interactive user login directly on kling.ai / klingai.com.
 */
export function rewriteMetadataPayload(
  subpath,
  payload,
  proxyBaseUrl,
  upstreamOrigin,
) {
  if (!payload || typeof payload !== "object") return payload;

  if (subpath === ".well-known/oauth-protected-resource") {
    return {
      ...payload,
      resource: proxyBaseUrl,
      authorization_servers: [`${proxyBaseUrl}/auth`],
    };
  }

  if (
    subpath === ".well-known/oauth-authorization-server" ||
    subpath === ".well-known/oauth-authorization-server/auth" ||
    subpath === "auth/.well-known/oauth-authorization-server"
  ) {
    return {
      ...payload,
      issuer: `${proxyBaseUrl}/auth`,
      authorization_endpoint:
        payload.authorization_endpoint ?? `${upstreamOrigin}/auth/authorize`,
      token_endpoint: `${proxyBaseUrl}/auth/token`,
      registration_endpoint: `${proxyBaseUrl}/auth/register`,
      revocation_endpoint: `${proxyBaseUrl}/auth/revoke`,
    };
  }

  return payload;
}

export function rewriteWwwAuthenticateHeader(
  headerValue,
  proxyBaseUrl,
  upstreamOrigin,
) {
  if (!headerValue) return headerValue;
  return headerValue.replaceAll(
    `${upstreamOrigin}/.well-known/oauth-protected-resource/mcp/plugin`,
    `${proxyBaseUrl}/.well-known/oauth-protected-resource`,
  );
}

/**
 * Proxies allowlisted Kling AI Remote MCP and OAuth requests same-origin so
 * browser clients avoid cross-origin preflight failures.
 * @param {Request} req
 * @param {string} region
 * @param {string[]} pathSegments
 */
export async function proxyKlingMcp(
  req,
  region,
  pathSegments = [],
  fetchImpl = fetch,
) {
  if (!isAllowedRequestContext(req)) {
    return Response.json(
      { error: "Cross-origin requests are not allowed." },
      { status: 403 },
    );
  }

  const target = resolveKlingUpstream(region, pathSegments, req.method);
  if (!target) {
    return Response.json(
      { error: "Unsupported Kling MCP region, path, or method." },
      { status: 404 },
    );
  }

  const reqUrl = new URL(req.url);
  const proxyBaseUrl = `${reqUrl.origin}/api/mcp/${region}`;

  const upstreamHeaders = new Headers();
  for (const name of FORWARD_REQUEST_HEADERS) {
    const val = req.headers.get(name);
    if (val !== null) upstreamHeaders.set(name, val);
  }

  const init = {
    method: req.method,
    headers: upstreamHeaders,
    redirect: "manual",
  };
  if (req.method !== "GET" && req.method !== "HEAD") {
    init.body = await req.arrayBuffer();
  }

  const upstreamRes = await fetchImpl(
    `${target.upstreamUrl}${reqUrl.search}`,
    init,
  );

  const responseHeaders = new Headers();
  for (const name of FORWARD_RESPONSE_HEADERS) {
    const val = upstreamRes.headers.get(name);
    if (val !== null) responseHeaders.set(name, val);
  }

  const wwwAuth = upstreamRes.headers.get("www-authenticate");
  if (wwwAuth !== null) {
    responseHeaders.set(
      "www-authenticate",
      rewriteWwwAuthenticateHeader(
        wwwAuth,
        proxyBaseUrl,
        target.upstreamOrigin,
      ),
    );
  }

  const locationHeader = upstreamRes.headers.get("location");
  if (locationHeader !== null) {
    const safeLocation = rewritePermittedLocation(
      locationHeader,
      target.upstreamOrigin,
      proxyBaseUrl,
    );
    if (!safeLocation) {
      return Response.json(
        { error: "Upstream redirect target is not permitted." },
        { status: 502 },
      );
    }
    responseHeaders.set("location", safeLocation);
  }

  const isMetadataSubpath = target.subpath.includes(".well-known/");
  if (isMetadataSubpath && upstreamRes.ok) {
    let json;
    try {
      json = await upstreamRes.json();
    } catch {
      return Response.json(
        { error: "Upstream metadata response was not valid JSON." },
        { status: 502 },
      );
    }
    const rewritten = rewriteMetadataPayload(
      target.subpath,
      json,
      proxyBaseUrl,
      target.upstreamOrigin,
    );
    return Response.json(rewritten, {
      status: upstreamRes.status,
      headers: responseHeaders,
    });
  }

  return new Response(upstreamRes.body, {
    status: upstreamRes.status,
    headers: responseHeaders,
  });
}
