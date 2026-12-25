// @vitest-environment jsdom

import type { PropsWithChildren } from "react";
import { act, renderHook, waitFor } from "@testing-library/react";
import { AuiConfig, AuiProvider } from "@assistant-ui/store";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { MCPCustomServerRecord } from "../mcp-scope";
import { McpManagerResource } from "../resources/McpManagerResource";
import { McpCustomStorage } from "../resources/storage/McpCustomStorage";
import type { MCPStorage } from "../resources/storage/types";
import { useMcpOAuthCallback } from "./useMcpOAuthCallback";

const mocks = vi.hoisted(() => ({
  finishAuth: vi.fn(async (_params: URLSearchParams) => {}),
}));

vi.mock("@modelcontextprotocol/client", async (importOriginal) => ({
  ...(await importOriginal()),
  Client: class {
    async connect() {}
    async listTools() {
      return { tools: [] };
    }
    setRequestHandler() {}
  },
  StreamableHTTPClientTransport: class {
    finishAuth = mocks.finishAuth;
    async close() {}
  },
}));

const state = "aui-mcp:ZG9jcw.nonce";
const callbackUrl = `https://app.example.com/mcp/callback?code=code&state=${encodeURIComponent(state)}`;

const docsServer: MCPCustomServerRecord = {
  id: "docs",
  name: "Docs",
  url: "https://mcp.example.com/docs",
  auth: { type: "oauth" },
  createdAt: 1,
};

let resolveServers!: (records: MCPCustomServerRecord[]) => void;
let storage: MCPStorage;

const Wrapper = ({ children }: PropsWithChildren) => {
  const config = AuiConfig({
    mcp: McpManagerResource({ storage: McpCustomStorage(storage) }),
  });
  return <AuiProvider config={config}>{children}</AuiProvider>;
};

const ConnectorWrapper = ({ children }: PropsWithChildren) => {
  const config = AuiConfig({
    mcp: McpManagerResource({
      storage: McpCustomStorage(storage),
      connectors: [
        {
          id: docsServer.id,
          name: docsServer.name,
          url: docsServer.url,
          auth: docsServer.auth,
        },
      ],
    }),
  });
  return <AuiProvider config={config}>{children}</AuiProvider>;
};

beforeEach(() => {
  mocks.finishAuth.mockClear();
  storage = {
    scopeId: "account:a",
    loadCustomServers: () =>
      new Promise((resolve) => {
        resolveServers = resolve;
      }),
    saveCustomServers: async () => {},
    loadAuthState: async () => ({
      serverUrl: docsServer.url,
      codeVerifier: "verifier",
      state,
    }),
    saveAuthState: async () => {},
    clearAuthState: async () => {},
  };
});

afterEach(() => {
  vi.restoreAllMocks();
});

describe("useMcpOAuthCallback while stored servers load", () => {
  it("completes auth once the stored servers have loaded", async () => {
    const onComplete = vi.fn();
    const onError = vi.fn();
    const { result } = renderHook(
      () => useMcpOAuthCallback({ url: callbackUrl, onComplete, onError }),
      { wrapper: Wrapper },
    );
    await act(async () => {});

    expect(onError).not.toHaveBeenCalled();
    expect(mocks.finishAuth).not.toHaveBeenCalled();

    await act(async () => resolveServers([docsServer]));

    await waitFor(() => expect(result.current.status).toBe("done"));
    expect(mocks.finishAuth).toHaveBeenCalledExactlyOnceWith(
      new URL(callbackUrl).searchParams,
    );
    expect(onComplete).toHaveBeenCalledExactlyOnceWith("docs");
  });

  it("completes auth for a connector without waiting", async () => {
    const { result } = renderHook(
      () => useMcpOAuthCallback({ url: callbackUrl }),
      { wrapper: ConnectorWrapper },
    );

    await waitFor(() => expect(result.current.status).toBe("done"));
    expect(mocks.finishAuth).toHaveBeenCalledOnce();
  });

  it("drops the result of an earlier URL while the current one waits", async () => {
    const auth = Promise.withResolvers<void>();
    mocks.finishAuth.mockReturnValueOnce(auth.promise);
    const onComplete = vi.fn();
    const { result, rerender } = renderHook(
      ({ url }) => useMcpOAuthCallback({ url, onComplete }),
      { wrapper: ConnectorWrapper, initialProps: { url: callbackUrl } },
    );
    await waitFor(() => expect(mocks.finishAuth).toHaveBeenCalledOnce());

    rerender({ url: callbackUrl.replace("ZG9jcw", "b3RoZXI") });
    await act(async () => auth.resolve());

    expect(onComplete).not.toHaveBeenCalled();
    expect(result.current.status).toBe("running");
  });

  it("reports a server that storage does not hold", async () => {
    const onError = vi.fn();
    const { result } = renderHook(
      () => useMcpOAuthCallback({ url: callbackUrl, onError }),
      { wrapper: Wrapper },
    );
    await act(async () => resolveServers([]));

    await waitFor(() => expect(result.current.status).toBe("error"));
    expect(result.current.serverId).toBe("docs");
    expect(onError).toHaveBeenCalledOnce();
  });
});
