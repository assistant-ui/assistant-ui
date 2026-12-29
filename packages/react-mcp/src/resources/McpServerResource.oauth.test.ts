import {
  createServer,
  type IncomingMessage,
  type ServerResponse,
} from "node:http";
import type { AddressInfo } from "node:net";
import { createTapRoot, useResource } from "@assistant-ui/tap";
import { describe, expect, it } from "vitest";
import type { MCPPersistedAuthState } from "../auth/types";
import type { MCPStorage } from "./storage/types";
import { McpServerResource } from "./McpServerResource";

const readBody = (req: IncomingMessage) =>
  new Promise<string>((resolve, reject) => {
    let data = "";
    req.setEncoding("utf8");
    req.on("data", (chunk) => {
      data += chunk;
    });
    req.on("end", () => resolve(data));
    req.on("error", reject);
  });

const sendJson = (
  res: ServerResponse,
  status: number,
  body: unknown,
  headers: Record<string, string> = {},
) => {
  res.writeHead(status, {
    "content-type": "application/json",
    ...headers,
  });
  res.end(JSON.stringify(body));
};

const createMemoryStorage = (): MCPStorage => {
  const auth = new Map<string, MCPPersistedAuthState>();
  return {
    loadCustomServers: async () => [],
    saveCustomServers: async () => {},
    loadAuthState: async (id) => auth.get(id) ?? null,
    saveAuthState: async (id, state) => {
      auth.set(id, state);
    },
    clearAuthState: async (id) => {
      auth.delete(id);
    },
  };
};

const startOAuthMcpServer = async () => {
  let baseUrl = "";
  const server = createServer(async (req, res) => {
    const url = new URL(req.url ?? "/", baseUrl);
    if (url.pathname === "/.well-known/oauth-protected-resource/mcp") {
      sendJson(res, 200, {
        resource: `${baseUrl}/mcp`,
        authorization_servers: [baseUrl],
      });
      return;
    }
    if (url.pathname === "/.well-known/oauth-authorization-server") {
      sendJson(res, 200, {
        issuer: baseUrl,
        authorization_endpoint: `${baseUrl}/authorize`,
        token_endpoint: `${baseUrl}/token`,
        response_types_supported: ["code"],
        code_challenge_methods_supported: ["S256"],
      });
      return;
    }
    if (url.pathname === "/token" && req.method === "POST") {
      await readBody(req);
      sendJson(res, 200, {
        access_token: "oauth-token-1",
        token_type: "Bearer",
      });
      return;
    }
    if (url.pathname === "/mcp") {
      if (req.headers.authorization !== "Bearer oauth-token-1") {
        sendJson(
          res,
          401,
          { error: "unauthorized" },
          {
            "www-authenticate": `Bearer resource_metadata="${baseUrl}/.well-known/oauth-protected-resource/mcp"`,
          },
        );
        return;
      }
      if (req.method === "DELETE") {
        res.writeHead(204);
        res.end();
        return;
      }
      if (req.method === "GET") {
        res.writeHead(405);
        res.end();
        return;
      }
      const payload = JSON.parse(await readBody(req)) as {
        id?: number | string;
        method?: string;
      };
      if (payload.method === "initialize") {
        sendJson(res, 200, {
          jsonrpc: "2.0",
          id: payload.id,
          result: {
            protocolVersion: "2025-11-25",
            capabilities: { tools: {} },
            serverInfo: { name: "test-mcp", version: "1.0.0" },
          },
        });
        return;
      }
      if (payload.method === "notifications/initialized") {
        res.writeHead(202);
        res.end();
        return;
      }
      if (payload.method === "tools/list") {
        sendJson(res, 200, {
          jsonrpc: "2.0",
          id: payload.id,
          result: {
            tools: [
              {
                name: "ping",
                description: "Returns pong",
                inputSchema: { type: "object", properties: {} },
              },
            ],
          },
        });
        return;
      }
    }
    res.writeHead(404);
    res.end();
  });

  await new Promise<void>((resolve) => {
    server.listen(0, "127.0.0.1", () => resolve());
  });
  const { port } = server.address() as AddressInfo;
  baseUrl = `http://127.0.0.1:${port}`;
  return {
    baseUrl,
    close: () =>
      new Promise<void>((resolve) => {
        server.close(() => resolve());
      }),
  };
};

const waitForState = async (predicate: () => boolean) => {
  for (let i = 0; i < 20; i++) {
    if (predicate()) return;
    await new Promise<void>((resolve) => {
      const channel = new MessageChannel();
      channel.port1.onmessage = () => {
        channel.port1.close();
        channel.port2.close();
        resolve();
      };
      channel.port2.postMessage(null);
    });
  }
  expect(predicate()).toBe(true);
};

describe("McpServerResource OAuth with real MCP SDK transport", () => {
  it("completes in-session OAuth without restarting the auth transport", async () => {
    const server = await startOAuthMcpServer();
    const storage = createMemoryStorage();
    const root = createTapRoot(function Root() {
      return useResource(
        McpServerResource({
          id: "docs",
          kind: "connector",
          name: "Docs",
          url: `${server.baseUrl}/mcp`,
          auth: { type: "oauth", clientId: "client-1" },
          autoConnect: false,
          connectionTimeout: 10_000,
          storage,
          redirectUri: "http://127.0.0.1/mcp/callback",
          onRemove: async () => {},
        }),
      );
    });

    try {
      await root.getValue().connect();
      await waitForState(
        () => root.getValue().getState().connectionState === "authRequired",
      );
      const authState = root.getValue().getState();
      expect(authState.authorizationUrl).toBeTruthy();

      const authUrl = new URL(authState.authorizationUrl!);
      const state = authUrl.searchParams.get("state");
      expect(state).toBeTruthy();

      await root
        .getValue()
        .completeAuth(
          `http://127.0.0.1/mcp/callback?code=auth-code-1&state=${encodeURIComponent(state!)}`,
        );
      await waitForState(
        () => root.getValue().getState().connectionState === "connected",
      );

      expect(root.getValue().getState()).toMatchObject({
        connectionState: "connected",
        authorizationUrl: null,
        lastError: null,
        tools: [
          {
            name: "ping",
            description: "Returns pong",
            inputSchema: { type: "object", properties: {} },
          },
        ],
      });
    } finally {
      await root.getValue().disconnect();
      root.unmount();
      await server.close();
    }
  });
});
