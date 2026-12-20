import assert from "node:assert/strict";
import { describe, test } from "node:test";
import {
  isAllowedRequestContext,
  parseChatRequestPayload,
} from "./app/app/api/chat/validation.mjs";
import {
  proxyKlingMcp,
  resolveKlingUpstream,
  rewriteMetadataPayload,
  rewriteWwwAuthenticateHeader,
} from "./app/app/api/mcp/proxy.mjs";

describe("with-kling chat validation", () => {
  test("rejects null or non-object top-level payload", () => {
    assert.equal(parseChatRequestPayload(null).ok, false);
    assert.equal(parseChatRequestPayload("bad").ok, false);
    assert.equal(parseChatRequestPayload([]).ok, false);
    assert.equal(parseChatRequestPayload({ system: "hi" }).ok, false);
  });

  test("rejects malformed tools entries that would crash frontendTools", () => {
    assert.equal(
      parseChatRequestPayload({ messages: [], tools: null }).ok,
      false,
    );
    assert.equal(
      parseChatRequestPayload({ messages: [], tools: { bad: null } }).ok,
      false,
    );
    assert.equal(
      parseChatRequestPayload({
        messages: [],
        tools: { bad: { description: "no schema" } },
      }).ok,
      false,
    );
    assert.equal(
      parseChatRequestPayload({
        messages: [],
        tools: { bad: { description: 123, parameters: { type: "object" } } },
      }).ok,
      false,
    );
  });

  test("accepts valid messages and frontend tool definitions", () => {
    const result = parseChatRequestPayload({
      messages: [{ role: "user", parts: [] }],
      system: "Be concise.",
      tools: {
        text_to_video: {
          description: "Generate video",
          parameters: { type: "object", properties: {} },
          providerOptions: { region: "global" },
        },
      },
    });
    assert.equal(result.ok, true);
    assert.equal(result.data.messages.length, 1);
  });

  test("blocks cross-origin chat requests and allows same-origin", () => {
    const crossSiteReq = new Request("http://localhost:3010/api/chat", {
      headers: { "sec-fetch-site": "cross-site" },
    });
    assert.equal(isAllowedRequestContext(crossSiteReq), false);

    const mismatchedOriginReq = new Request("http://localhost:3010/api/chat", {
      headers: { origin: "https://evil.example" },
    });
    assert.equal(isAllowedRequestContext(mismatchedOriginReq), false);

    const sameOriginReq = new Request("http://localhost:3010/api/chat", {
      headers: { "sec-fetch-site": "same-origin" },
    });
    assert.equal(isAllowedRequestContext(sameOriginReq), true);
  });
});

describe("with-kling same-origin MCP proxy", () => {
  test("resolves only allowlisted regions, subpaths, and methods", () => {
    assert.equal(resolveKlingUpstream("eu", [], "POST"), null);
    assert.equal(resolveKlingUpstream("global", ["etc", "passwd"], "GET"), null);
    assert.equal(
      resolveKlingUpstream("global", [".well-known", "oauth-protected-resource"], "POST"),
      null,
    );

    const globalMcp = resolveKlingUpstream("global", [], "POST");
    assert.equal(globalMcp?.upstreamUrl, "https://kling.ai/mcp/plugin");

    const cnToken = resolveKlingUpstream("cn", ["auth", "token"], "POST");
    assert.equal(cnToken?.upstreamUrl, "https://klingai.com/auth/token");
  });

  test("rewrites WWW-Authenticate and OAuth metadata for same-origin proxy while preserving Kling login URL", () => {
    const proxyBase = "http://localhost:3010/api/mcp/global";
    const upstreamOrigin = "https://kling.ai";

    const header = rewriteWwwAuthenticateHeader(
      'Bearer resource_metadata="https://kling.ai/.well-known/oauth-protected-resource/mcp/plugin"',
      proxyBase,
      upstreamOrigin,
    );
    assert.equal(
      header,
      'Bearer resource_metadata="http://localhost:3010/api/mcp/global/.well-known/oauth-protected-resource"',
    );

    const prm = rewriteMetadataPayload(
      ".well-known/oauth-protected-resource",
      {
        resource: "https://kling.ai/mcp/plugin",
        authorization_servers: ["https://kling.ai/auth"],
      },
      proxyBase,
      upstreamOrigin,
    );
    assert.equal(prm.resource, proxyBase);
    assert.deepEqual(prm.authorization_servers, [`${proxyBase}/auth`]);

    const asMeta = rewriteMetadataPayload(
      ".well-known/oauth-authorization-server/auth",
      {
        issuer: "https://kling.ai/auth",
        authorization_endpoint: "https://kling.ai/auth/authorize",
        token_endpoint: "https://kling.ai/auth/token",
        registration_endpoint: "https://kling.ai/auth/register",
        revocation_endpoint: "https://kling.ai/auth/revoke",
      },
      proxyBase,
      upstreamOrigin,
    );
    assert.equal(asMeta.issuer, `${proxyBase}/auth`);
    assert.equal(asMeta.authorization_endpoint, "https://kling.ai/auth/authorize");
    assert.equal(asMeta.token_endpoint, `${proxyBase}/auth/token`);
    assert.equal(asMeta.registration_endpoint, `${proxyBase}/auth/register`);
    assert.equal(asMeta.revocation_endpoint, `${proxyBase}/auth/revoke`);
  });

  test("proxyKlingMcp returns 404 for unknown region and proxies rewritten PRM response", async () => {
    const badRes = await proxyKlingMcp(
      new Request("http://localhost:3010/api/mcp/other", { method: "POST" }),
      "other",
      [],
    );
    assert.equal(badRes.status, 404);

    let forwardedUrl = null;
    const mockFetch = async (url) => {
      forwardedUrl = url;
      return Response.json(
        {
          resource: "https://klingai.com/mcp/plugin",
          authorization_servers: ["https://klingai.com/auth"],
        },
        { status: 200 },
      );
    };

    const okRes = await proxyKlingMcp(
      new Request(
        "http://localhost:3010/api/mcp/cn/.well-known/oauth-protected-resource",
      ),
      "cn",
      [".well-known", "oauth-protected-resource"],
      mockFetch,
    );
    assert.equal(
      forwardedUrl,
      "https://klingai.com/.well-known/oauth-protected-resource/mcp/plugin",
    );
    assert.equal(okRes.status, 200);
    const body = await okRes.json();
    assert.equal(body.resource, "http://localhost:3010/api/mcp/cn");
    assert.deepEqual(body.authorization_servers, [
      "http://localhost:3010/api/mcp/cn/auth",
    ]);
  });
});
