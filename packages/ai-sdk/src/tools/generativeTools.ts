import { jsonSchema, TypeValidationError, type ToolSet } from "ai";
import type { MCPClient, MCPClientConfig } from "@ai-sdk/mcp";
import { createMCPClient } from "@ai-sdk/mcp";
import { Experimental_StdioMCPTransport } from "#mcp-stdio";
import {
  toJSONSchema,
  type Tool,
  type McpServerConfig,
  type ToolModelOutputFunction,
} from "assistant-stream";
import type {
  McpToolkitToolConfig,
  Toolkit,
  ToolkitDefinition,
} from "@assistant-ui/core/react";
import { frontendTools, type FrontendTools } from "assistant-stream/ai-sdk";
import {
  toAISDKContent,
  toAISDKDefaultOutput,
  unwrapModelContentEnvelope,
  withConnectionDeadline,
  type ModelContentEnvelope,
} from "assistant-stream/internal";

const EMPTY_SCHEMA = { type: "object" as const, properties: {} };

const humanNotSupported = (): never => {
  throw new Error(
    "`human()` is not available during server-side tool execution.",
  );
};

// AI SDK leaves `abortSignal` optional; assistant-ui's execute requires one.
const neverAbort = new AbortController().signal;

type MCPConnectionTimeoutPhase = "connecting" | "listing tools";

class MCPConnectionTimeoutError extends Error {}

const createMcpConnectionTimeoutError = (
  name: string,
  phase: MCPConnectionTimeoutPhase,
  timeoutMs: number,
) =>
  new MCPConnectionTimeoutError(
    `MCP toolkit entry "${name}" timed out while ${phase} after ${timeoutMs}ms.`,
  );

// Converted schemas are shared by parameter identity and treated as immutable.
const convertedParameterSchemas = new WeakMap<
  object,
  ReturnType<typeof toJSONSchema>
>();

const getOrConvertParameterSchema = (
  parameters: NonNullable<Tool["parameters"]>,
) => {
  const cached = convertedParameterSchemas.get(parameters);
  if (cached) return cached;

  const converted = toJSONSchema(parameters);
  convertedParameterSchemas.set(parameters, converted);
  return converted;
};

const parametersToInputSchema = (
  parameters: Tool["parameters"] | undefined,
) => {
  if (!parameters) return jsonSchema(EMPTY_SCHEMA);
  return jsonSchema(getOrConvertParameterSchema(parameters));
};

type StandardSchemaParameters = Extract<
  NonNullable<Tool["parameters"]>,
  { readonly "~standard": unknown }
>;

const isStandardSchemaV1 = (
  schema: Tool["parameters"],
): schema is StandardSchemaParameters => {
  // ArkType and Effect schemas are functions, so a Standard Schema can be one.
  if (
    (typeof schema !== "object" && typeof schema !== "function") ||
    schema === null ||
    !("~standard" in schema)
  )
    return false;
  const standard = (schema as { "~standard": unknown })["~standard"];
  return (
    typeof standard === "object" &&
    standard !== null &&
    (standard as { version?: unknown }).version === 1
  );
};

// A schema without `validate` makes the AI SDK accept any input, and converting
// a Standard Schema to JSON Schema leaves its validator behind.
const parametersToValidatedInputSchema = (
  parameters: Tool["parameters"] | undefined,
) => {
  if (!isStandardSchemaV1(parameters))
    return parametersToInputSchema(parameters);
  return jsonSchema(getOrConvertParameterSchema(parameters), {
    validate: async (value) => {
      const result = await parameters["~standard"].validate(value);
      return result.issues
        ? {
            success: false,
            error: new TypeValidationError({ value, cause: result.issues }),
          }
        : { success: true, value: result.value };
    },
  });
};

/**
 * @deprecated Options for the deprecated {@link generativeTools}. Use
 * {@link AISDKToolkit} with {@link AISDKToolkitOptions} /
 * {@link AISDKToolkitToolsOptions} instead.
 */
export interface GenerativeToolsOptions {
  /**
   * The server build of a generative toolkit (schema + server `execute`). Typed
   * as the canonical {@link Toolkit} so callers don't need to cast; the server
   * build carries `execute`, recovered internally as {@link ToolkitDefinition}.
   */
  toolkit: Toolkit;
  /**
   * Tools uploaded by the frontend (the request body's `tools`). Merged in
   * alongside the `toolkit`; a server `execute` from `toolkit` takes precedence
   * over an uploaded entry of the same name.
   */
  frontendTools?: FrontendTools;
}

export type AISDKToolkitOptions = {
  toolkit: Toolkit;
};

export type AISDKToolkitToolsOptions = {
  /**
   * Tools uploaded by the frontend request body.
   */
  frontend?: FrontendTools;
};

/**
 * Builds an AI SDK `ToolSet` for server-side use with `streamText` /
 * `generateText` from a generative `toolkit` and the frontend-uploaded tools.
 *
 * Each toolkit tool's `execute` runs on the server. Pair this with the
 * `"use generative"` compiler: import the toolkit in a server route (where it
 * resolves to the server build — schema + `execute`, with `render` stripped) and
 * pass it here. Tools without an `execute` are still exposed to the model but
 * left for the client to fulfill. `frontendTools` lets the client contribute
 * tools that aren't in the static toolkit.
 *
 * @deprecated Use {@link AISDKToolkit} instead:
 * `new AISDKToolkit({ toolkit }).tools({ frontend })`. It is a strict superset
 * (it also opens MCP server connections), so it replaces `generativeTools`
 * everywhere. The `frontendTools` option is named `frontend` on `.tools()`, and
 * `.tools()` is async. `generativeTools` will be removed in a future version.
 *
 * @example
 * ```ts
 * // Define once at module scope so any MCP connections pool across requests.
 * const aiToolkit = new AISDKToolkit({ toolkit: docsToolkit });
 *
 * // In your route handler:
 * const { tools } = await req.json();
 * streamText({
 *   abortSignal: req.signal,
 *   model,
 *   messages,
 *   tools: await aiToolkit.tools({ frontend: tools }),
 * });
 * ```
 */
export const generativeTools = (options: GenerativeToolsOptions): ToolSet => {
  assertNoMcpToolkitTools(options.toolkit);
  return {
    ...(options.frontendTools ? frontendTools(options.frontendTools) : {}),
    // `toolkit` last so its server-side `execute` wins over an uploaded entry of
    // the same name. The cast recovers the declaration shape — the server build
    // carries `execute`, which the canonical `Toolkit` type erases.
    ...toProviderToolSet(options.toolkit),
    ...toServerToolSet(options.toolkit as ToolkitDefinition),
  };
};

export class AISDKToolkit {
  readonly #toolkit: Toolkit;
  readonly #mcpClients = new Map<string, Promise<MCPClient>>();
  // Not reused, and closed once no listing or tool call is running on them.
  readonly #expiredMcpClients = new Map<Promise<MCPClient>, string>();
  readonly #closingMcpClients = new Set<Promise<void>>();
  readonly #mcpClientUses = new WeakMap<Promise<MCPClient>, number>();

  constructor(options: AISDKToolkitOptions) {
    this.#toolkit = options.toolkit;
  }

  async tools(options: AISDKToolkitToolsOptions = {}): Promise<ToolSet> {
    const frontendToolSet = options.frontend
      ? frontendTools(options.frontend)
      : {};
    const mcpToolSet = await this.#mcpTools();
    const providerToolSet = toProviderToolSet(this.#toolkit);
    const serverToolSet = toServerToolSet(this.#toolkit as ToolkitDefinition);

    assertNoMcpToolNameCollisions(mcpToolSet, [
      { source: "frontend", tools: frontendToolSet },
      { source: "provider", tools: providerToolSet },
      { source: "toolkit", tools: serverToolSet },
    ]);

    return {
      ...frontendToolSet,
      ...mcpToolSet.tools,
      ...providerToolSet,
      ...serverToolSet,
    };
  }

  async close(): Promise<void> {
    const closing = [...this.#closingMcpClients];
    const clientEntries = [
      ...this.#mcpClients,
      ...[...this.#expiredMcpClients].map(
        ([client, name]) => [name, client] as const,
      ),
    ];
    const clientNames = clientEntries.map(([name]) => name);
    this.#mcpClients.clear();
    this.#expiredMcpClients.clear();
    const clientResults = await Promise.allSettled(
      clientEntries.map(([, clientPromise]) => clientPromise),
    );
    const clients = clientResults.flatMap((result, index) =>
      result.status === "fulfilled"
        ? [[clientNames[index]!, result.value] as const]
        : [],
    );
    const closeResults = await Promise.allSettled(
      clients.map(([, client]) => client.close()),
    );
    await Promise.all(closing);
    const errors = [
      ...clientResults.flatMap((result, index) =>
        result.status === "rejected"
          ? [toMcpToolkitError(clientNames[index]!, "connect", result.reason)]
          : [],
      ),
      ...closeResults.flatMap((result, index) =>
        result.status === "rejected"
          ? [toMcpToolkitError(clients[index]![0], "close", result.reason)]
          : [],
      ),
    ];
    if (errors.length === 1) throw errors[0];
    if (errors.length > 1) {
      throw new AggregateError(
        errors,
        "Failed to close one or more MCP clients",
      );
    }
  }

  async #mcpTools(): Promise<McpToolSet> {
    const toolSets = await Promise.all(
      Object.entries(this.#toolkit)
        .filter((entry): entry is [string, McpToolkitTool] =>
          isMcpToolkitTool(entry[1]),
        )
        .map(async ([name, tool]) => {
          const startedAt = Date.now();
          const clientPromise = this.#mcpClient(name, tool.server, startedAt);
          const release = this.#useMcpClient(clientPromise);
          const client = await clientPromise.catch((error: unknown) => {
            if (error instanceof MCPConnectionTimeoutError) throw error;
            throw toMcpToolkitError(name, "connect", error);
          });
          try {
            const tools = await withConnectionDeadline(
              client.tools(),
              startedAt,
              tool.server.connectionTimeout,
              (timeoutMs) =>
                createMcpConnectionTimeoutError(
                  name,
                  "listing tools",
                  timeoutMs,
                ),
            );
            return [name, tool, tools, clientPromise] as const;
          } catch (error) {
            if (error instanceof MCPConnectionTimeoutError) {
              if (this.#mcpClients.get(name) === clientPromise) {
                this.#mcpClients.delete(name);
                void client.close().catch(() => {});
              }
              throw error;
            }
            throw toMcpToolkitError(name, "list tools", error);
          } finally {
            release();
          }
        }),
    );

    const tools = Object.create(null) as ToolSet;
    const toolSources = new Map<string, string>();
    for (const [serverName, mcpTool, toolSet, client] of toolSets) {
      for (const [toolName, tool] of Object.entries(toolSet)) {
        if (isDisabledMcpTool(mcpTool.tools?.[toolName])) continue;
        const exposedName = `${mcpTool.prefix ?? ""}${toolName}`;
        const existingServerName = toolSources.get(exposedName);
        if (existingServerName) {
          throw new Error(
            `MCP tool name collision: "${exposedName}" is exposed by both "${existingServerName}" and "${serverName}". Rename one of the toolkit entries or expose distinct MCP tool names.`,
          );
        }
        toolSources.set(exposedName, serverName);
        tools[exposedName] = this.#trackMcpToolCalls(tool, client);
      }
    }
    return { tools, sources: toolSources };
  }

  #expireMcpClient(name: string, client: Promise<MCPClient>): void {
    if (this.#mcpClients.get(name) !== client) return;
    this.#mcpClients.delete(name);
    this.#expiredMcpClients.set(client, name);
    this.#closeIdleExpiredMcpClient(client);
  }

  #trackMcpToolCalls(
    tool: Awaited<ReturnType<MCPClient["tools"]>>[string],
    client: Promise<MCPClient>,
  ): ToolSet[string] {
    const { execute } = tool;
    if (!execute) return tool as ToolSet[string];
    return {
      ...tool,
      execute: (args, options) => {
        const result = execute(args, options);
        const release = this.#useMcpClient(client);
        void Promise.resolve(result).then(release, release);
        return result;
      },
    } as ToolSet[string];
  }

  #useMcpClient(client: Promise<MCPClient>): () => void {
    this.#mcpClientUses.set(client, (this.#mcpClientUses.get(client) ?? 0) + 1);
    return () => {
      this.#mcpClientUses.set(client, this.#mcpClientUses.get(client)! - 1);
      this.#closeIdleExpiredMcpClient(client);
    };
  }

  #closeIdleExpiredMcpClient(client: Promise<MCPClient>): void {
    if (this.#mcpClientUses.get(client)) return;
    if (!this.#expiredMcpClients.delete(client)) return;
    const closing: Promise<void> = client
      .then((c) => c.close())
      .catch(() => {})
      .finally(() => this.#closingMcpClients.delete(closing));
    this.#closingMcpClients.add(closing);
  }

  #mcpClient(
    name: string,
    config: McpServerConfig,
    startedAt: number,
  ): Promise<MCPClient> {
    const existing = this.#mcpClients.get(name);
    if (existing) return existing;
    // No client object exists until `createMCPClient` finishes its handshake,
    // so an attempt that stalls before then is only reachable through a signal.
    const connectAbortController = new AbortController();
    const evict = () => {
      if (this.#mcpClients.get(name) === next) this.#mcpClients.delete(name);
    };
    const clientConfig = toMCPClientConfig(config, () =>
      this.#expireMcpClient(name, next),
    );
    const createPromise = createMCPClient({
      ...clientConfig,
      ...(config.connectionTimeout !== undefined && {
        initializationOptions: { signal: connectAbortController.signal },
      }),
    }) as Promise<MCPClient>;
    const next: Promise<MCPClient> = withConnectionDeadline(
      createPromise,
      startedAt,
      config.connectionTimeout,
      (timeoutMs) =>
        createMcpConnectionTimeoutError(name, "connecting", timeoutMs),
    ).catch((error) => {
      evict();
      this.#expiredMcpClients.delete(next);
      if (error instanceof MCPConnectionTimeoutError) {
        connectAbortController.abort(error);
        void createPromise.then((client) => client.close()).catch(() => {});
      }
      throw error;
    });
    this.#mcpClients.set(name, next);
    const { transport } = clientConfig;
    if ("start" in transport) {
      // `createMCPClient` has already set its own handler here.
      const onclose = transport.onclose;
      transport.onclose = () => {
        onclose?.();
        evict();
      };
    }
    return next;
  }
}

// `onSessionExpired` in `@ai-sdk/mcp` 2.0.117 skips a POST's 404 whose body is a
// JSON-RPC error, and also fires when a server answers 404 for its GET stream.
const createMcpSessionFetch = (
  type: "http" | "sse",
  onSessionExpired: () => void,
): typeof globalThis.fetch => {
  // Like the SDK's default, keep the `fetch` from when the client is created.
  const fetch = globalThis.fetch.bind(globalThis);
  let hasStreamed = false;
  return async (input, init) => {
    const response = await fetch(input, init);
    const isGet = init?.method === "GET";
    if (isGet && response.ok) hasStreamed = true;
    // Legacy SSE has no session header: the URL it POSTs to names the session.
    const hasSession =
      type === "sse"
        ? init?.method === "POST"
        : new Headers(init?.headers).has("mcp-session-id");
    if (response.status !== 404 || !hasSession) return response;
    // Some servers answer 404 instead of 405 when they offer no GET stream.
    if (isGet && !hasStreamed) return new Response(null, { status: 405 });
    onSessionExpired();
    return response;
  };
};

const toMCPClientConfig = (
  config: McpServerConfig,
  onSessionExpired: () => void,
): MCPClientConfig => {
  if (config.type === "stdio") {
    return {
      transport: new Experimental_StdioMCPTransport({
        command: config.command,
        ...(config.args && { args: [...config.args] }),
        ...(config.env && { env: config.env }),
        ...(config.cwd && { cwd: config.cwd }),
      }),
    };
  }

  return {
    transport: {
      type: config.type,
      url: config.url,
      ...(config.headers && { headers: config.headers }),
      ...(config.redirect && { redirect: config.redirect }),
      fetch: createMcpSessionFetch(config.type, onSessionExpired),
    },
  };
};

type ToolkitTool = Toolkit[string];

type McpToolkitTool = ToolkitTool & {
  type: "mcp";
  server: McpServerConfig;
  prefix?: string | undefined;
  tools?: Record<string, McpToolkitToolConfig> | undefined;
};

type McpToolSet = {
  tools: ToolSet;
  sources: Map<string, string>;
};

const assertNoMcpToolNameCollisions = (
  mcp: McpToolSet,
  toolSets: readonly { source: string; tools: ToolSet }[],
): void => {
  for (const [toolName, serverName] of mcp.sources) {
    for (const { source, tools } of toolSets) {
      if (!Object.prototype.hasOwnProperty.call(tools, toolName)) continue;
      throw new Error(
        `MCP tool "${toolName}" from "${serverName}" conflicts with ${source} tool "${toolName}". Rename one of the tools so each model-visible tool name is unique.`,
      );
    }
  }
};

const isMcpToolkitTool = (tool: ToolkitTool): tool is McpToolkitTool =>
  tool.type === "mcp" && !tool.disabled;

const getErrorMessage = (error: unknown): string =>
  error instanceof Error ? error.message || error.name : String(error);

const toMcpToolkitError = (
  entryName: string,
  action: "connect" | "list tools" | "close",
  error: unknown,
): Error => {
  return new Error(
    `MCP toolkit entry "${entryName}" failed to ${action}: ${getErrorMessage(error)}`,
    { cause: error },
  );
};

const isDisabledMcpTool = (config: McpToolkitToolConfig | undefined): boolean =>
  config?.disabled === true;

const assertNoMcpToolkitTools = (toolkit: Toolkit): void => {
  const mcpToolName = Object.entries(toolkit).find(([, tool]) =>
    isMcpToolkitTool(tool),
  )?.[0];
  if (!mcpToolName) return;

  throw new Error(
    `MCP toolkit entry "${mcpToolName}" requires AISDKToolkit. Use new AISDKToolkit({ toolkit }).tools(...) instead of generativeTools(...).`,
  );
};

type AISDKToModelOutputOptions<TArgs, TResult> = Omit<
  Parameters<ToolModelOutputFunction<TArgs, TResult>>[0],
  "output"
> & {
  output: TResult | ModelContentEnvelope<TResult>;
};

const toAISDKToModelOutput =
  <TArgs, TResult>(
    toModelOutput: ToolModelOutputFunction<TArgs, TResult> | undefined,
    executesOnServer: boolean,
  ) =>
  async (options: AISDKToModelOutputOptions<TArgs, TResult>) => {
    // Envelopes come from the browser runtime alone, for tools it runs itself.
    // The output of a server `execute` is never wrapped, so its key is data.
    const { result, modelContent } = executesOnServer
      ? { result: options.output as TResult, modelContent: undefined }
      : unwrapModelContentEnvelope(options.output);

    if (modelContent !== undefined) {
      return toAISDKContent(modelContent, { taggedFileData: true });
    }

    if (!toModelOutput) {
      return toAISDKDefaultOutput(result);
    }

    const parts = await toModelOutput({
      ...options,
      output: result,
    });
    return toAISDKContent(parts, { taggedFileData: true });
  };

const toServerToolSet = (toolkit: ToolkitDefinition): ToolSet =>
  Object.fromEntries(
    Object.entries(toolkit)
      .filter(
        ([, t]) => t.type !== "mcp" && t.type !== "provider" && !t.disabled,
      )
      .map(([name, t]) => {
        const execute = t.execute;
        return [
          name,
          {
            ...(t.description !== undefined && { description: t.description }),
            // Validating a client-run tool here would apply its schema twice.
            inputSchema: execute
              ? parametersToValidatedInputSchema(t.parameters)
              : parametersToInputSchema(t.parameters),
            toModelOutput: toAISDKToModelOutput(t.toModelOutput, !!execute),
            ...(t.providerOptions && { providerOptions: t.providerOptions }),
            ...(execute && {
              execute: (
                args: unknown,
                callOptions: { toolCallId: string; abortSignal?: AbortSignal },
              ) =>
                execute(args as never, {
                  toolCallId: callOptions.toolCallId,
                  abortSignal: callOptions.abortSignal ?? neverAbort,
                  human: humanNotSupported,
                }),
            }),
          },
        ];
      }),
  ) as ToolSet;

const toProviderToolSet = (toolkit: Toolkit): ToolSet =>
  Object.fromEntries(
    Object.entries(toolkit)
      .filter((entry): entry is [string, ProviderToolkitTool] =>
        isProviderToolkitTool(entry[1]),
      )
      .map(([name, t]) => [
        name,
        {
          type: "provider",
          id: t.providerId,
          args: t.args,
          ...(t.parameters && {
            inputSchema: parametersToInputSchema(t.parameters),
          }),
          ...(t.providerOptions && { providerOptions: t.providerOptions }),
          ...(t.supportsDeferredResults !== undefined && {
            supportsDeferredResults: t.supportsDeferredResults,
          }),
        },
      ]),
  ) as ToolSet;

type ProviderToolkitTool = Extract<Toolkit[string], { type: "provider" }>;

const isProviderToolkitTool = (
  tool: Toolkit[string],
): tool is ProviderToolkitTool => tool.type === "provider" && !tool.disabled;
