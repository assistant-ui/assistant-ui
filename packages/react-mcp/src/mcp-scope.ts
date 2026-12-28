import "@assistant-ui/store";

export type MCPAuthConfig =
  | { type: "none" }
  | { type: "bearer"; token?: string | undefined }
  | {
      type: "oauth";
      scopes?: string[] | undefined;
      /** Ignored. Endpoints come from the authorization server's metadata. */
      authorizationEndpoint?: string | undefined;
      /** Ignored. Endpoints come from the authorization server's metadata. */
      tokenEndpoint?: string | undefined;
      /** Ignored. Endpoints come from the authorization server's metadata. */
      registrationEndpoint?: string | undefined;
      clientId?: string | undefined;
      clientSecret?: string | undefined;
    };

export type MCPResponseCacheConfig = {
  readonly defaultTtlMs?: number;
};

export type MCPConnector = {
  id: string;
  name: string;
  url: string;
  icon?: string | undefined;
  auth: MCPAuthConfig;
  connectionTimeout?: number | undefined;
  readonly cache?: MCPResponseCacheConfig | undefined;
  readonly elicitation?: boolean | undefined;
  readonly requireApproval?: boolean | undefined;
};

export type MCPCustomServerRecord = {
  id: string;
  name: string;
  url: string;
  auth: MCPAuthConfig;
  connectionTimeout?: number | undefined;
  readonly cache?: MCPResponseCacheConfig | undefined;
  readonly elicitation?: boolean | undefined;
  readonly requireApproval?: boolean | undefined;
  createdAt: number;
};

export type MCPServerKind = "connector" | "custom";

export type MCPConnectionState =
  | "disconnected"
  | "authRequired"
  | "authPending"
  | "connecting"
  | "connected"
  | "error";

export type MCPToolInfo = {
  name: string;
  description?: string | undefined;
  inputSchema: unknown;
};

export type MCPElicitation = {
  readonly id: string;
  readonly message: string;
  readonly requestedSchema: unknown;
  readonly error?:
    | {
        readonly message: string;
        readonly properties?: readonly string[] | undefined;
      }
    | undefined;
};

export type MCPElicitationResponse =
  | { action: "accept"; content: Record<string, unknown> }
  | { action: "decline" }
  | { action: "cancel" };

export type MCPServerState = {
  id: string;
  kind: MCPServerKind;
  name: string;
  url: string;
  icon?: string | undefined;
  connectionState: MCPConnectionState;
  lastError: { message: string } | null;
  tools: MCPToolInfo[];
  authorizationUrl: string | null;
  readonly pendingElicitations: readonly MCPElicitation[];
  readonly requireApproval?: boolean | undefined;
};

export type MCPManagerState = {
  servers: MCPServerState[];
  connectors: MCPServerState[];
  customServers: MCPServerState[];
  isHydrated: boolean;
};

export type MCPServerMethods = {
  getState: () => MCPServerState;
  connect: () => Promise<void>;
  disconnect: () => Promise<void>;
  remove: () => Promise<void>;
  callTool: (name: string, args: unknown) => Promise<unknown>;
  /** List resources exposed by the server. Returns the raw MCP `ListResourcesResult`. */
  listResources: (params?: { cursor?: string | undefined }) => Promise<unknown>;
  /** Read a resource by URI. Returns the raw MCP `ReadResourceResult`. */
  readResource: (uri: string) => Promise<unknown>;
  /** OAuth only: pass full callback URL (e.g. window.location.href) */
  completeAuth: (callbackUrl: string) => Promise<void>;
  answerElicitation(
    id: string,
    response: MCPElicitationResponse,
  ): readonly { property: string; message: string }[] | undefined;
};

export type MCPServerQuery =
  | { id: string }
  | { kind: "connector"; index: number }
  | { kind: "custom"; index: number };

export type MCPManagerMethods = {
  getState: () => MCPManagerState;
  /** Look up a server by id, or by index within its kind. */
  server: (query: MCPServerQuery) => MCPServerMethods;
  /** Convenience: equivalent to `server({ kind: "connector", index })`. */
  connector: (query: { index: number }) => MCPServerMethods;
  /** Convenience: equivalent to `server({ kind: "custom", index })`. */
  customServer: (query: { index: number }) => MCPServerMethods;
  /**
   * Resolves to the new server's id once the server is mounted, so
   * `server({ id })` finds it. In a tree that Suspense hides or that unmounts
   * first, it resolves without that.
   */
  addCustomServer: (input: {
    name: string;
    url: string;
    auth: MCPAuthConfig;
    connectionTimeout?: number | undefined;
    readonly cache?: MCPResponseCacheConfig | undefined;
    readonly elicitation?: boolean | undefined;
    readonly requireApproval?: boolean | undefined;
  }) => Promise<string>;
  removeServer: (id: string) => Promise<void>;
};

declare module "@assistant-ui/store" {
  interface ScopeRegistry {
    mcp: {
      methods: MCPManagerMethods;
    };
    mcpServer: {
      methods: MCPServerMethods;
      meta: { source: "mcp"; query: MCPServerQuery };
    };
  }
}
