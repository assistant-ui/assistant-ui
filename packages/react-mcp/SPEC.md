# @assistant-ui/react-mcp Specification

External API spec for the MCP integration package. Mirrors `@assistant-ui/react-o11y`: scope-augmented store types, tap-backed resources, Radix-style unstyled primitives.

## Scope (v1)

`react-mcp` is the **user-facing** configuration surface for MCP servers in an assistant-ui app. Two ways a server reaches the user:

- **Connector** — A preset declared by the app developer (`defineConnector(...)`). User just connects (and authenticates).
- **Custom server** — User supplies URL, name, auth, via `<McpAddFormPrimitive.*>`. Hide the add UI to disable.

Both share one connection lifecycle, one persisted state surface, and one tool registration path.

**Tools and form elicitation.** v1 lists and invokes tools, registering them as **frontend tools** with `modelContext` so a connected chat runtime sees them automatically. Servers can also request structured user input through pending elicitations. Server-pushed tool list updates refresh the registered tools automatically; update failures preserve the existing tool list and appear in the server error state. Resources, prompts, sampling, and resumable sessions are deferred.

**Three auth modes only:** OAuth (PKCE + RFC 7591 DCR), Bearer, None.

**No auto-reconnect.** Connect/disconnect is user-driven. A failed connection sets `connectionState: "error"` and stops; the UI surfaces a reconnect button.

## Design principles

- **One entry point.** `McpManagerResource` — `AuiConfig({ mcp: McpManagerResource(...) })` builds the configuration; `<AuiProvider config={...}>` or `<AssistantRuntimeProvider config={...}>` mounts it. No dedicated MCP provider wrapper, no imperative hooks.
- **Tap-first.** Connection lifecycle, tool lists, and tool registration are tap state. Components read via `useAuiState`; methods called via `aui.mcp().x()` in callbacks (never during render).
- **One source of truth.** Persisted state goes through `MCPStorage` (a tap resource). `McpLocalStorage` is the default; swap by passing a different resource.
- **Unstyled primitives.** `data-*` attributes for styling, no CSS, no business logic — matches `SpanPrimitive`.
- **Token refresh is internal.** Refresh runs inside the OAuth strategy on 401. A failed refresh transitions to `authRequired`.

## Package layout

```
packages/react-mcp/
├── src/
│   ├── mcp-scope.ts                            ScopeRegistry augmentation
│   ├── connector.ts                            defineConnector()
│   ├── resources/
│   │   ├── McpManagerResource.ts               root; auto-mounts modelContext
│   │   ├── McpServerResource.ts                per-server
│   │   ├── validateElicitationContent.ts       flat client-side validation
│   │   └── storage/
│   │       ├── McpLocalStorage.ts
│   │       ├── McpMemoryStorage.ts
│   │       └── McpCustomStorage.ts
│   ├── auth/
│   │   ├── types.ts                            MCPAuthConfig, MCPPersistedAuthState
│   │   ├── createOAuthProvider.ts              OAuthClientProvider implementation
│   │   └── buildHeaders.ts                     for bearer / none
│   ├── context/
│   │   └── McpServerByIdProvider.tsx           scopes a subtree to one server
│   ├── primitives/
│   │   ├── manager.ts                          barrel (McpManagerPrimitive.*)
│   │   ├── manager/{Root,Connectors,CustomServers,AddCustomTrigger}.tsx
│   │   ├── server.ts                           barrel (McpServerPrimitive.*)
│   │   ├── server/{Root,Icon,Name,Status,Error,ConnectButton,DisconnectButton,RemoveButton,OAuthLink,Tools,ToolName}.tsx
│   │   ├── addForm.ts                          barrel (McpAddFormPrimitive.*)
│   │   ├── addForm/{Root,NameField,UrlField,AuthSelect,AuthFields,BearerTokenField,ScopesField,Submit,Cancel,Error}.tsx
│   │   ├── elicitation.ts                       barrel (McpElicitationPrimitive.*)
│   │   └── elicitation/{Items,Root,Message,Error,Fields,Accept,Decline,Cancel,initialElicitationDraft}.tsx
│   ├── hooks/
│   │   └── useMcpOAuthCallback.tsx
│   └── index.ts
└── SPEC.md
```

## Public API surface

After the v0.1 simplification, the package's runtime surface is:

| Export | Purpose |
| --- | --- |
| `McpManagerResource` | Root tap resource — built into a config via `AuiConfig({ mcp: McpManagerResource({...}) })`, mounted by `AuiProvider` or `AssistantRuntimeProvider`. Auto-registers connected tools with `modelContext`. |
| `McpServerResource` | Per-server resource (advanced — used internally by `McpManagerResource`) |
| `McpLocalStorage`, `McpMemoryStorage`, `McpCustomStorage` | Storage resource factories |
| `defineConnector` | Identity-typed helper for `MCPConnector` objects |
| `McpManagerPrimitive.*`, `McpServerPrimitive.*`, `McpAddFormPrimitive.*`, `McpElicitationPrimitive.*` | Unstyled UI primitives |
| `McpServerByIdProvider` | Scope a subtree to one server (used by iteration primitives; useful standalone) |
| `useMcpOAuthCallback`, `McpOAuthCallback` | OAuth callback page handlers |

There is no `MCPProvider` (mount the resource directly with `useAui`), no `useMcpManager` (`useAui().mcp()` in callbacks per the [tap methods guide](../../apps/docs/content/docs/store/methods.mdx)), no `useMcpTools` (auto-registered via `modelContext`), no `canAddCustom` (hide the add-UI to disable), no `mcpRuntimeToolsToAiSdkTools` (the runtime sees tools through `modelContext`).

## 1. Types

### 1.1 Connector

```ts
type MCPConnector = {
  id: string;
  name: string;
  url: string;
  icon?: string;
  auth: MCPAuthConfig;
  connectionTimeout?: number;
  cache?: { defaultTtlMs?: number };
  elicitation?: boolean;
  requireApproval?: boolean;
};
defineConnector(c: MCPConnector): MCPConnector;
```

### 1.2 Custom server record (persisted)

```ts
type MCPCustomServerRecord = {
  id: string;
  name: string;
  url: string;
  auth: MCPAuthConfig;
  connectionTimeout?: number;
  cache?: { defaultTtlMs?: number };
  elicitation?: boolean;
  requireApproval?: boolean;
  createdAt: number;
};
```

### 1.3 Live state

```ts
type MCPServerKind = "connector" | "custom";

type MCPConnectionState =
  | "disconnected" | "authRequired" | "authPending"
  | "connecting" | "connected" | "error";

type MCPToolInfo = { name: string; description?: string; inputSchema: unknown };

type MCPElicitation = {
  readonly id: string;
  readonly message: string;
  readonly requestedSchema: unknown;
  readonly error?: {
    readonly message: string;
    readonly properties?: readonly string[];
  } | undefined;
};

type MCPElicitationResponse =
  | { action: "accept"; content: Record<string, unknown> }
  | { action: "decline" }
  | { action: "cancel" };

type MCPServerState = {
  id: string; kind: MCPServerKind; name: string; url: string;
  icon?: string; connectionState: MCPConnectionState;
  lastError: { message: string } | null;
  tools: MCPToolInfo[];
  authorizationUrl: string | null;
  readonly pendingElicitations: readonly MCPElicitation[];
  requireApproval?: boolean;
};

type MCPManagerState = {
  servers: MCPServerState[];
  connectors: MCPServerState[];
  customServers: MCPServerState[];
  isHydrated: boolean;
};
```

### 1.4 Scope registration

```ts
declare module "@assistant-ui/store" {
  interface ScopeRegistry {
    mcp: { methods: MCPManagerMethods };
    mcpServer: {
      methods: MCPServerMethods;
      meta: { source: "mcp"; query: { id: string } };
    };
  }
}

type MCPManagerMethods = {
  getState: () => MCPManagerState;
  server: (lookup: { id: string }) => MCPServerMethods;
  addCustomServer: (input: { name: string; url: string; auth: MCPAuthConfig; connectionTimeout?: number; elicitation?: boolean; requireApproval?: boolean }) => Promise<string>;
  removeServer: (id: string) => Promise<void>;
};

type MCPServerMethods = {
  getState: () => MCPServerState;
  connect: () => Promise<void>;
  disconnect: () => Promise<void>;
  remove: () => Promise<void>;
  callTool: (name: string, args: unknown) => Promise<unknown>;
  readResource: (uri: string) => Promise<unknown>;
  completeAuth: (callbackUrl: string) => Promise<void>;
  answerElicitation: (id: string, response: MCPElicitationResponse) => readonly { property: string; message: string }[] | undefined;
};
```

`McpManagerResource` calls `attachTransformScopes` to **auto-mount the `modelContext` scope** when no ancestor provides it. When a chat runtime adapter (which mounts `modelContext` itself) is present, `react-mcp` registers its tools into the existing scope; otherwise it brings one along.

## 2. Storage

```ts
type MCPStorage = {
  scopeId?: string;
  loadCustomServers: () => Promise<MCPCustomServerRecord[]>;
  saveCustomServers: (records: MCPCustomServerRecord[]) => Promise<void>;
  loadAuthState: (serverId: string) => Promise<MCPPersistedAuthState | null>;
  saveAuthState: (serverId: string, state: MCPPersistedAuthState) => Promise<void>;
  clearAuthState: (serverId: string) => Promise<void>;
};

type MCPPersistedAuthState = {
  serverUrl?: string;
  tokens?: OAuthTokens;
  tokensClientId?: string;
  clientInformation?: OAuthClientInformationFull;
  clientInformationSource?: "registered";
  codeVerifier?: string;
  state?: string;
  discoveryState?: OAuthDiscoveryState;
  token?: string;   // bearer
};

McpLocalStorage(opts?: { keyPrefix?: string; storage?: Storage; scopeId?: string }): ResourceElement<MCPStorage>;
McpMemoryStorage(): ResourceElement<MCPStorage>;
McpCustomStorage(impl: MCPStorage): ResourceElement<MCPStorage>;
```

`McpLocalStorage` defaults to `globalThis.localStorage` under the `aui-mcp:` prefix. Tokens are plain text — production apps should use `McpCustomStorage` against a server endpoint.

`scopeId` is the storage's stable identity: two storages with the same `scopeId` must read and write the same persisted data. `McpManagerResource` keys the custom server lifecycle on it, so swapping to a differently-scoped storage removes the previous scope's custom servers, reports `isHydrated: false`, and then loads the replacement. Servers with `bearer` or `oauth` auth also key their connection on it, so the swap reconnects and rebinds the OAuth provider instead of leaving a live connection on the replaced store. A storage without a `scopeId` never keys a custom-server reload or connection change — the legacy behavior. Replacing an unscoped storage keeps the previous records in memory and the next add or remove can persist them into the replacement, so swappable storage must declare a scope or be paired with a manager remount. `McpLocalStorage` derives `local-storage:<keyPrefix>` when backed by the shared `globalThis.localStorage` and declares no scope for a custom `storage` backing unless `scopeId` is passed; `McpMemoryStorage` scopes each instance uniquely (`memory:<id>`), since each holds private data.

If `loadCustomServers()` rejects, the manager reports the error and finishes hydration with an empty list. Local additions and removals remain visible in memory, but the manager does not call `saveCustomServers()` because it cannot safely merge them with the unknown persisted list. The first blocked mutation is reported to the console. Remount the manager to retry loading the scope before making persistent changes.

Persisted authentication is accepted only when `serverUrl` matches the server's URL; both are normalized before they are compared, so any spelling of the same URL matches. Storage implementations must preserve this field. A stored credential that does not match is never sent, and `lastError` reports it instead of the request going out unauthenticated. OAuth records written before endpoint binding was introduced are treated as unbound and require one manual reconnect after upgrading. Bearer records are host-authored, so a host that persists `token` must write the server's configured `url` as `serverUrl` in the same record.

## 3. Mounting

```tsx
// One line — no provider component.
function App() {
  const config = AuiConfig({
    mcp: McpManagerResource({
      connectors: [
        defineConnector({
          id: "linear",
          name: "Linear",
          url: "https://mcp.linear.app",
          auth: { type: "oauth", scopes: ["read"] },
        }),
      ],
      // optional:
      // storage: McpCustomStorage({ ... }),
      // autoConnect: false,
      // connectionTimeout: 10_000,
      // oauthRedirectUri: "https://app.example.com/mcp/callback",
    }),
  });
  return <AuiProvider config={config}><Page /></AuiProvider>;
}
```

Defaults baked in:

- `storage` → `McpLocalStorage()`
- `oauthRedirectUri` → `${window.location.origin}/mcp/callback`
- `autoConnect` → `true`
- `connectionTimeout` → optional timeout in milliseconds; disabled by default. Set it on the manager as a default or on a server entry to bound the MCP readiness flow (`connect()` plus `listTools()`).
- `requireApproval` → optional; by default each tool call asks the user through the runtime's human-in-the-loop request first, and `false` runs that server's tools without asking.

## 4. Auth

```ts
type MCPAuthConfig =
  | { type: "none" }
  | { type: "bearer"; token?: string }
  | {
      type: "oauth";
      scopes?: string[];
      authorizationEndpoint?: string; // ignored
      tokenEndpoint?: string; // ignored
      registrationEndpoint?: string; // ignored
      clientId?: string;
      clientSecret?: string;
    };
```

### OAuth (PKCE + DCR)

The OAuth strategy implements the MCP SDK's `OAuthClientProvider`. The SDK handles discovery, DCR, PKCE, token exchange, and refresh; this provider only mediates `MCPStorage` reads/writes and the redirect step. Endpoints always come from the discovered authorization server metadata, so the three endpoint fields are accepted and ignored.

The server id is embedded in the OAuth `state` parameter so a single `/mcp/callback` route routes back to the right server without app-level wiring. The complete state value is persisted with the PKCE verifier and validated before the callback is processed.

Flow:

1. `aui.mcp().server({ id }).connect()` → SDK starts auth.
2. `redirectToAuthorization` stores `authorizationUrl` on server state, transitions to `authRequired`. **The package does not auto-navigate** — render `<McpServerPrimitive.OAuthLink>` (an anchor) or open a popup.
3. User returns to `oauthRedirectUri`. Mount `<McpOAuthCallback />` there.
4. Callback reads `?state=` plus either an OAuth `code` or `error`, derives the server id, validates the complete state value, and calls `server.completeAuth(window.location.href)`.
5. Server transitions to `connecting → connected`. Refresh tokens are rotated automatically; a failed refresh moves to `authRequired`.

## 5. Primitives

Same conventions as `SpanPrimitive`: `forwardRef`, Radix `Primitive.<tag>`, namespaced `Element`/`Props`, `data-*` rendering.

```tsx
import { McpManagerPrimitive, McpServerPrimitive, McpAddFormPrimitive, McpElicitationPrimitive } from "@assistant-ui/react-mcp";

<McpManagerPrimitive.Root>
  <McpManagerPrimitive.Connectors>
    <McpServerPrimitive.Root>
      <McpServerPrimitive.Icon />
      <McpServerPrimitive.Name />
      <McpServerPrimitive.Status />
      <McpServerPrimitive.ConnectButton />
      <McpServerPrimitive.DisconnectButton />
      <McpServerPrimitive.OAuthLink />
      <McpServerPrimitive.Error />
    </McpServerPrimitive.Root>
  </McpManagerPrimitive.Connectors>
  <McpManagerPrimitive.CustomServers>
    {/* same shape; RemoveButton is visible here */}
  </McpManagerPrimitive.CustomServers>
  <McpManagerPrimitive.AddCustomTrigger />
</McpManagerPrimitive.Root>
```

`Connectors` / `CustomServers` wrap each iteration in `McpServerByIdProvider`. Each interactive primitive renders only when the relevant state matches (`ConnectButton` only when `state ∈ {disconnected, error, authRequired}`, etc.).

The add form owns its own draft state and submits via `aui.mcp().addCustomServer(...)`:

```tsx
<McpAddFormPrimitive.Root onSubmitted={(id) => closeDialog()}>
  <label>Name <McpAddFormPrimitive.NameField /></label>
  <label>URL <McpAddFormPrimitive.UrlField /></label>
  <label>Auth <McpAddFormPrimitive.AuthSelect /></label>
  <McpAddFormPrimitive.AuthFields />
  <McpAddFormPrimitive.Error />
  <McpAddFormPrimitive.Submit />
  <McpAddFormPrimitive.Cancel />
</McpAddFormPrimitive.Root>
```

Render form-mode elicitation inside a server-scoped subtree. Each item owns an isolated draft, and `Fields` renders nothing when the requested schema has no usable `properties` object:

```tsx
<McpElicitationPrimitive.Items>
  {() => (
    <McpElicitationPrimitive.Root>
      <McpElicitationPrimitive.Message />
      <McpElicitationPrimitive.Error />
      <McpElicitationPrimitive.Fields>
        {({ name, value, setValue }) => (
          <input
            name={name}
            value={typeof value === "string" ? value : ""}
            onChange={(event) => setValue(event.target.value)}
          />
        )}
      </McpElicitationPrimitive.Fields>
      <McpElicitationPrimitive.Accept>Submit</McpElicitationPrimitive.Accept>
      <McpElicitationPrimitive.Decline>Decline</McpElicitationPrimitive.Decline>
      <McpElicitationPrimitive.Cancel>Cancel</McpElicitationPrimitive.Cancel>
    </McpElicitationPrimitive.Root>
  )}
</McpElicitationPrimitive.Items>
```

`useMcpElicitation()` reads the current request inside `Items`. `useMcpElicitationField()` reads the current field inside the element returned from the `Fields` render function.

`Accept` sets `data-missing-required` when required properties resolve to absent and `data-invalid` to comma-joined invalid property names when validation fails. It is disabled until both conditions are empty. Each item seeds its draft from flat schema defaults when the default matches a declared `string`, `number`, `integer`, or `boolean` type. Absent required boolean properties are submitted with the schema's boolean `default` when one is present, otherwise `false`; optional booleans remain omitted. It converts parseable string values from flat `number` and `integer` properties to numbers before submitting the response content. Boolean drafts must be real booleans (compose a checkbox); string drafts are coerced only for `number` and `integer` properties and are flagged invalid for booleans. The `elicitation` flag defaults to advertising the capability; `false` skips both the capability declaration and the handler registration, and, like the rest of the capability set, a changed flag applies from the next connect rather than mid-connection.

An empty-string draft is a field's blank state rather than a value: it resolves to absent unless the schema names `""` as a legal value for an untyped or `string` property through an `enum` member or a `""` default. A cleared `boolean`, `number`, or `integer` property always resolves to absent, whatever its `enum` or `default` declares. Clearing a field therefore returns it to absent instead of leaving it invalid, so an optional property drops out of the response content and a required one reports `data-missing-required` until a value is supplied. The blank state is a draft-side rule; `""` stays a legal value on the wire, so a caller that builds content itself can still send it for a required `string`.

An accepted response is client-side validated for required-property presence, `string`, `number`, `integer`, and `boolean` types, and declared enum membership. Constraints outside that flat subset, such as `minLength` and `format`, pass through for the server to judge. `answerElicitation` returns `undefined` when it applies an answer or the id is unknown. On validation failure, it keeps the elicitation pending, sets its `error`, leaves the server request unresolved, and returns the validation errors so the caller can correct the draft. `McpElicitationPrimitive.Error` renders the error message and exposes its property names as comma-joined `data-properties` when available.

## 6. Lifecycle

```
mount McpManagerResource
  → mount storage; await loadCustomServers()
  → for each (connector | custom): mount McpServerResource (disconnected)
  → if autoConnect && usable auth: server.connect()
  → on connect: state = connecting → connected; listTools()
  → toolkit memo recomputes; modelContext.register(toolkit) (re-registers on change)
```

During auto-connect, a rejected `storage.loadAuthState()` sets `lastError` and transitions the server to `"error"` without creating a transport; failures from cancelled or superseded attempts are ignored.

`McpServerResource.connect()`:

1. `state = "connecting"`.
2. Build transport with the appropriate auth provider.
3. `client.connect(transport)` — on `UnauthorizedError` set `authorizationUrl` and transition to `"authRequired"`; on other errors set `lastError` and transition to `"error"`.
4. On success: `listTools()`, transition to `"connected"`.

`completeAuth(url)`: require an exact match with the persisted `state`, accept either `code` or an OAuth `error`, pass the complete callback `URLSearchParams` (including `iss`) to `transport.finishAuth()`, then retry `client.connect()` after successful authorization. Those pre-transport checks, and a rejected `storage.loadAuthState()` inside `completeAuth`, reject without touching `connectionState` or `lastError`, so a forged callback cannot disturb a connected server; from `finishAuth()` onwards a failure sets `lastError` and transitions to `"error"`.

## 7. OAuth callback

```tsx
useMcpOAuthCallback(opts?): { status; serverId; error };

<McpOAuthCallback
  url?
  onComplete?: (serverId: string) => void
  onError?: (err: Error) => void
>
  {(result) => /* optional render */}
</McpOAuthCallback>;
```

For a server that is not a connector, waits for `isHydrated`, because a stored custom server exists only once storage has loaded. Reads `window.location` (override with `url` prop), extracts `state` to resolve the server, and passes the complete callback URL to `completeAuth` for state, issuer, code, and OAuth error validation. Pure client-side — mount under `"use client"`.

## 8. Tool integration

Connected tools auto-register as **frontend tools** in `modelContext`. With names prefixed `serverId__toolName` (or a hashed alias; see `getMcpToolName`). When different tools map to the same registered name, none of them is registered and a console warning names it. When a chat runtime is mounted (anywhere in the tree), the model sees them and can call them — no manual wiring.

For manual invocation outside a chat, use the standard tap pattern:

```ts
const aui = useAui();
// inside an event handler:
const out = await aui.mcp().server({ id: "linear" }).callTool("search", { q: "..." });
```

## 9. Errors

Errors surface as rejected promises on the manager/server methods. Tool failures populate `lastError` on the server state and transition `connectionState` to `"error"`. The `McpServerPrimitive.Error` primitive renders `lastError.message`.

## 10. SSR

- `McpLocalStorage` no-ops on the server; `isHydrated` flips on mount.
- `McpOAuthCallback` requires the browser — must render under `"use client"`.

## 11. End-to-end example

```tsx
// app/providers.tsx
"use client";
import type { ReactNode } from "react";
import { AuiProvider, AuiConfig, useAui } from "@assistant-ui/store";
import { McpManagerResource, defineConnector } from "@assistant-ui/react-mcp";

const connectors = [
  defineConnector({
    id: "linear",
    name: "Linear",
    url: "https://mcp.linear.app",
    auth: { type: "oauth", scopes: ["read"] },
  }),
];

export function Providers({ children }: { children: ReactNode }) {
  const aui = useAui();
  const config = AuiConfig({ mcp: McpManagerResource({ connectors }) });
  return (
    <AuiProvider extends={aui} config={config}>
      {children}
    </AuiProvider>
  );
}
```

In a chat app, pass the same config to `AssistantRuntimeProvider` instead — its scopes mount alongside the runtime scope:

```tsx
// app/providers.tsx — with a chat runtime
"use client";
import type { ReactNode } from "react";
import { AssistantRuntimeProvider, AuiConfig } from "@assistant-ui/react";
import { useChatRuntime } from "@assistant-ui/ai-sdk";
import { McpManagerResource, defineConnector } from "@assistant-ui/react-mcp";

const connectors = [
  defineConnector({
    id: "linear",
    name: "Linear",
    url: "https://mcp.linear.app",
    auth: { type: "oauth", scopes: ["read"] },
  }),
];

export function Providers({ children }: { children: ReactNode }) {
  const runtime = useChatRuntime();
  const config = AuiConfig({ mcp: McpManagerResource({ connectors }) });
  return (
    <AssistantRuntimeProvider runtime={runtime} config={config}>
      {children}
    </AssistantRuntimeProvider>
  );
}
```

```tsx
// app/mcp/page.tsx — connector list with built-in primitives
"use client";
import { McpManagerPrimitive, McpServerPrimitive } from "@assistant-ui/react-mcp";

export default function McpPage() {
  return (
    <McpManagerPrimitive.Root>
      <h2>Connectors</h2>
      <McpManagerPrimitive.Connectors>
        <McpServerPrimitive.Root>
          <McpServerPrimitive.Name />
          <McpServerPrimitive.Status />
          <McpServerPrimitive.ConnectButton>Connect</McpServerPrimitive.ConnectButton>
          <McpServerPrimitive.OAuthLink>Authorize ↗</McpServerPrimitive.OAuthLink>
          <McpServerPrimitive.DisconnectButton>Disconnect</McpServerPrimitive.DisconnectButton>
          <McpServerPrimitive.Error />
        </McpServerPrimitive.Root>
      </McpManagerPrimitive.Connectors>
    </McpManagerPrimitive.Root>
  );
}
```

```tsx
// app/mcp/callback/page.tsx
"use client";
import { McpOAuthCallback } from "@assistant-ui/react-mcp";
import { useRouter } from "next/navigation";

export default function Callback() {
  const router = useRouter();
  return <McpOAuthCallback onComplete={() => router.replace("/mcp")} />;
}
```

```tsx
// app/chat/page.tsx — chat runtime sees MCP tools through modelContext
// (no useMcpTools / no adapter call — the manager registers them itself)
"use client";
import { useChatRuntime } from "@assistant-ui/ai-sdk";

export function Chat() {
  const runtime = useChatRuntime({ api: "/api/chat" });
  /* … */
}
```

## 12. Deferred / non-goals

- Resources, prompts, sampling, server-pushed tool list updates
- Auto-reconnect (manual reconnect only)
- Tool enable/disable persistence
- Per-tool consent UI
- API-key / custom-headers / custom-strategy auth
- Default styling (apps theme via `data-*`; shadcn wrappers belong in `@assistant-ui/ui`)
- Storage encryption out of the box (escape hatch is `McpCustomStorage` against an app-controlled backend)
- Automatic `MCPAppRenderer` wiring — apps mount `Tools({ mcpApp: MCPAppRenderer({ ... }) })` themselves when they want widget rendering
