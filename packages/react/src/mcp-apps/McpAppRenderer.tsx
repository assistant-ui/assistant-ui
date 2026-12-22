"use client";

import {
  useCallback,
  useEffect,
  useInsertionEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { useIsomorphicLayoutEffect } from "../utils/useIsomorphicLayoutEffect";
import { isMcpAppUri } from "@assistant-ui/core";
import type {
  McpAppMetadata,
  TextMessagePart,
  ToolCallMessagePart,
} from "@assistant-ui/core";
import type {
  ToolCallMessagePartComponent,
  ToolCallMessagePartProps,
} from "@assistant-ui/core/react";
import { useAui } from "@assistant-ui/store";
import { create, type StoreApi, type UseBoundStore } from "zustand";

import { useResource, resource, type ResourceElement } from "@assistant-ui/tap";
import { frameMode } from "../sandbox-host/render-frame";
import { McpAppFrame } from "./app-frame";
import type {
  McpAppBridgeHandlers,
  McpAppHostContext,
  McpAppHostInfo,
  McpAppResource,
  McpAppSandboxConfig,
  McpAppsHost,
} from "./types";
import { getMcpAppFromToolPart } from "./utils";
import { isRecord } from "@assistant-ui/core/internal";

/**
 * Options that apply to a single MCP app. `McpAppRenderer` takes them as
 * thread-wide defaults, and its `forPart` resolver overrides them for one part.
 */
export type McpAppPartOptions = {
  /** Widget output instead of the model-facing part result. Omit to use part.result;
   * explicitly pass undefined to withhold output until it is available. */
  output?: unknown;
  /** Frame isolation and container styling. Defaults to SafeContentFrame. */
  sandbox?: McpAppSandboxConfig;
  /**
   * Upper bound (in pixels) applied to the widget-driven auto-resize height.
   * Defaults to 800.
   */
  maxHeight?: number;
  /** Identifies the host to the widget in the `ui/initialize` response. */
  hostInfo?: McpAppHostInfo;
  /** Delivered to the widget on initialize and pushed via `notifications/host_context/changed` on change. */
  hostContext?: McpAppHostContext;
  /**
   * Optional widget interaction and lifecycle handlers. Data-plane handlers
   * (`callTool`, `readResource`, `listResources`) always use `host`.
   *
   * Which handlers a widget may call is captured when its frame mounts, so a
   * `forPart` resolver returns the same handler keys for a part on every
   * render even when the implementations change.
   */
  handlers?: Omit<
    McpAppBridgeHandlers,
    "callTool" | "readResource" | "listResources"
  >;
  /** Rendered when no MCP app is on the part, or while load is in flight / failed (unless overridden). */
  fallback?: ReactNode;
  /** Rendered while the resource is loading. Defaults to `fallback`. */
  loadingFallback?: ReactNode;
  /** Rendered for resource load errors and local frame failures, including unexpected navigation. Defaults to `fallback`. */
  errorFallback?: ReactNode | ((error: Error) => ReactNode);
};

export type McpAppRendererOptions = McpAppPartOptions & {
  /**
   * Provides the data-plane operations the widget can request
   * (`loadResource`, `callTool`, `readResource`, `listResources`). Use
   * `McpAppsRemoteHost({ url })` for the default HTTP-route convention.
   */
  host: ResourceElement<McpAppsHost>;
  /**
   * Resolves the options for one part. Each returned value replaces the
   * thread-wide option of the same name, so a host can give every MCP app its
   * own display mode and answer `requestDisplayMode` for the part that asked.
   *
   * `handlers` is the exception and merges per key. Its keys are capabilities
   * negotiated with the widget rather than data, so replacing the whole bag to
   * add one handler would withdraw the others from that part's widget with
   * nothing to observe it by.
   */
  forPart?: (part: ToolCallMessagePart) => McpAppPartOptions;
};

export type McpAppViewProps = McpAppPartOptions & {
  /** Resolved host, e.g. from useResource(McpAppsRemoteHost(...)). */
  host: McpAppsHost;
  /** Trusted, currently authorized app metadata. Withdraw to unmount the widget. */
  app?: McpAppMetadata | undefined;
  input?: unknown;
  /**
   * Tool output forwarded to the widget as `ui/notifications/tool-result`.
   * A view has no tool-call part to fall back to, so omitting it withholds the
   * result rather than defaulting to a part's result.
   */
  output?: unknown;
};

type ResourceScope = {
  mode: ReturnType<typeof frameMode>;
  host: McpAppsHost;
  resourceUri: string | undefined;
  serverId: string | undefined;
};

type LoadedResourceState = {
  scope: ResourceScope;
  resource?: McpAppResource;
  error?: Error;
};

type RendererState = {
  host: McpAppsHost;
  options: McpAppRendererOptions;
};

type UseRendererStore = UseBoundStore<StoreApi<RendererState>>;

// Callers pass options as an object literal, so the resource hands this a fresh
// identity on every run; comparing the values keeps an unchanged run from
// re-rendering every mounted part. `host` is excluded because it is an element
// rebuilt on every run, and the store carries the resolved host separately.
const isSameOptions = (
  a: McpAppRendererOptions,
  b: McpAppRendererOptions,
): boolean => {
  const aKeys = Object.keys(a).filter((key) => key !== "host");
  const bKeys = Object.keys(b).filter((key) => key !== "host");
  if (aKeys.length !== bKeys.length) return false;
  const aValues = a as Record<string, unknown>;
  const bValues = b as Record<string, unknown>;
  return aKeys.every(
    (key) =>
      Object.hasOwn(bValues, key) && Object.is(aValues[key], bValues[key]),
  );
};

function getInput(part: {
  status: { type: string };
  argsText: string;
  args: unknown;
}): unknown {
  if (
    part.status.type === "running" &&
    (part.argsText === "" || part.argsText === "{}")
  ) {
    return undefined;
  }
  return part.args;
}

const defaultOpenLink = ({ url }: { url: string }) => {
  window.open(url, "_blank", "noopener,noreferrer");
};

function extractSendMessageTexts(params: unknown): string[] | undefined {
  if (typeof params === "string") return [params];
  if (!params || typeof params !== "object") return undefined;
  const obj = params as Record<string, unknown>;
  if (typeof obj["prompt"] === "string") return [obj["prompt"]];
  if (typeof obj["text"] === "string") return [obj["text"]];
  if (typeof obj["message"] === "string") return [obj["message"]];
  const content = obj["content"];
  if (Array.isArray(content)) {
    return Object.keys(content)
      .filter((key) => {
        const index = Number(key);
        return (
          Number.isInteger(index) &&
          index >= 0 &&
          index < content.length &&
          String(index) === key
        );
      })
      .map((key) => content[Number(key)])
      .filter(
        (block): block is { type: "text"; text: string } =>
          isRecord(block) &&
          block["type"] === "text" &&
          typeof block["text"] === "string",
      )
      .map((block) => block.text);
  }
  return undefined;
}

function extractSendMessageContent(
  params: unknown,
): { content: TextMessagePart[] } | { reason: string } {
  const texts = extractSendMessageTexts(params);
  if (!texts) return { reason: "unrecognised params shape" };
  const content = texts
    .filter((text) => text !== "")
    .map((text): TextMessagePart => ({ type: "text", text }));
  if (content.length === 0) {
    return { reason: "no text content to append" };
  }
  return { content };
}

function resolvePartOptions(
  options: McpAppRendererOptions,
  part: ToolCallMessagePartProps,
): McpAppRendererOptions {
  const overrides = options.forPart?.(part);
  if (!overrides) return options;
  const handlers =
    options.handlers && overrides.handlers
      ? { ...options.handlers, ...overrides.handlers }
      : (overrides.handlers ?? options.handlers);
  return {
    ...options,
    ...overrides,
    ...(handlers === undefined ? {} : { handlers }),
  };
}

function McpAppContent({
  host,
  app,
  input,
  output,
  opts,
  getCurrentHost,
}: {
  host: McpAppsHost;
  app: McpAppMetadata | undefined;
  input: unknown;
  output: unknown;
  opts: McpAppPartOptions;
  getCurrentHost?: () => McpAppsHost;
}) {
  const aui = useAui();
  const resourceUri = app?.resourceUri;
  const serverId = app?.serverId;
  const callerHandlers = opts.handlers;
  const mode = frameMode(opts.sandbox);
  const scope = useMemo<ResourceScope>(
    () => ({ host, resourceUri, serverId, mode }),
    [host, resourceUri, serverId, mode],
  );
  const activeScope = useRef<ResourceScope | undefined>(undefined);
  useInsertionEffect(() => {
    activeScope.current = scope;
    return () => {
      activeScope.current = undefined;
    };
  }, [scope]);

  const isCurrent = useCallback(
    () =>
      activeScope.current === scope &&
      (getCurrentHost === undefined || getCurrentHost() === host),
    [scope, getCurrentHost, host],
  );
  const [loadedResource, setLoadedResource] = useState<LoadedResourceState>();

  useEffect(() => {
    if (resourceUri == null) return;
    let cancelled = false;

    // The native renderer publishes its host in the passive flush. Check
    // ownership after that publication, and again before committing a result.
    const loadResource = async () => {
      await Promise.resolve();
      if (cancelled || !isCurrent()) return;
      try {
        const res = await host.loadResource({
          uri: resourceUri,
          ...(serverId ? { serverId } : {}),
        });
        if (!cancelled && isCurrent())
          setLoadedResource({ scope, resource: res });
      } catch (error: unknown) {
        if (!cancelled && isCurrent()) {
          setLoadedResource({
            scope,
            error: error instanceof Error ? error : new Error(String(error)),
          });
        }
      }
    };
    void loadResource();

    return () => {
      cancelled = true;
    };
  }, [host, resourceUri, serverId, scope, isCurrent]);

  const requireCurrentHost = useCallback(() => {
    if (!isCurrent()) throw new Error("MCP app is no longer active");
    return host;
  }, [host, isCurrent]);

  const bridgeHandlers = useMemo<McpAppBridgeHandlers>(
    () => ({
      ...callerHandlers,
      openLink: callerHandlers?.openLink ?? defaultOpenLink,
      sendMessage:
        callerHandlers?.sendMessage ??
        ((params) => {
          const result = extractSendMessageContent(params);
          if ("reason" in result) {
            return { isError: true, ok: false, reason: result.reason };
          }
          const composer = aui.thread.composer();
          composer.setText(
            [
              composer.getState().text,
              result.content.map((part) => part.text).join("\n"),
            ]
              .filter((part) => part.trim())
              .join(" "),
          );
          return { ok: true };
        }),
      callTool: async (params) =>
        requireCurrentHost().callTool({
          ...params,
          ...(serverId ? { serverId } : {}),
        }),
      readResource: async (params) =>
        requireCurrentHost().readResource({
          ...params,
          ...(serverId ? { serverId } : {}),
        }),
      listResources: async (params) => {
        const currentHost = requireCurrentHost();
        if (!serverId) {
          return currentHost.listResources(params);
        }
        return currentHost.listResources({
          ...(isRecord(params) ? params : {}),
          serverId,
        });
      },
    }),
    [aui, callerHandlers, serverId, requireCurrentHost],
  );

  const loadedResourceForApp =
    loadedResource?.scope === scope ? loadedResource : undefined;
  const appResource = loadedResourceForApp?.resource;
  const error = loadedResourceForApp?.error;

  const fallback = opts.fallback ?? null;
  if (app == null) {
    return <>{fallback}</>;
  }
  if (error != null) {
    const errorFallback = opts.errorFallback;
    if (errorFallback === undefined) return <>{fallback}</>;
    if (typeof errorFallback === "function") return <>{errorFallback(error)}</>;
    return <>{errorFallback}</>;
  }
  if (appResource == null) {
    return <>{opts.loadingFallback ?? fallback}</>;
  }

  return (
    <McpAppFrame
      app={app}
      resource={appResource}
      input={input}
      output={output}
      sandbox={opts.sandbox}
      onFrameError={(error) => {
        if (scope.mode !== "shim" && isCurrent())
          setLoadedResource({ scope, error });
      }}
      handlers={bridgeHandlers}
      hostInfo={opts.hostInfo}
      hostContext={opts.hostContext}
      maxHeight={opts.maxHeight}
    />
  );
}

/**
 * Renders an explicitly authorized MCP App inside an assistant-ui provider.
 * Hosts control placement and must scope metadata to the current tool call.
 */
export function McpAppView({
  host,
  app,
  input,
  ...opts
}: McpAppViewProps): ReactNode {
  if (!app || !isMcpAppUri(app.resourceUri)) {
    return <>{opts.fallback ?? null}</>;
  }
  return (
    <McpAppContent
      host={host}
      app={app}
      input={input}
      output={opts.output}
      opts={opts}
    />
  );
}

function InlineRenderer({
  part,
  useRendererStore,
}: {
  part: ToolCallMessagePartProps;
  useRendererStore: UseRendererStore;
}) {
  const rendererOptions = useRendererStore((state) => state.options);
  const opts = resolvePartOptions(rendererOptions, part);
  const app = getMcpAppFromToolPart(part);
  const cachedAppRef = useRef<McpAppMetadata | undefined>(undefined);
  useIsomorphicLayoutEffect(() => {
    if (app != null) cachedAppRef.current = app;
  }, [app]);
  const host = useRendererStore((state) => state.host);
  const getCurrentHost = useCallback(
    () => useRendererStore.getState().host,
    [useRendererStore],
  );

  return (
    <McpAppContent
      host={host}
      app={app ?? cachedAppRef.current}
      input={getInput(part)}
      output={Object.hasOwn(opts, "output") ? opts.output : part.result}
      opts={opts}
      getCurrentHost={getCurrentHost}
    />
  );
}

/**
 * Creates a tool-call renderer for MCP Apps embedded in assistant messages.
 *
 * Compose this into the `Tools` resource through its `mcpApp` option. When a
 * tool-call part carries `mcp.app` metadata for a `ui://` resource, the
 * renderer loads that resource from the configured host and displays it in a
 * sandboxed frame.
 */
const useMcpAppRenderer = (
  options: McpAppRendererOptions,
): { readonly render: ToolCallMessagePartComponent } => {
  const host = useResource(options.host);

  // The rendered component identity has to stay stable, or every part remounts
  // its frame; options reach the parts through the store instead of props.
  const [useRendererStore] = useState(() =>
    create<RendererState>(() => ({ host, options })),
  );
  useEffect(() => {
    useRendererStore.setState((prev) =>
      prev.host === host && isSameOptions(prev.options, options)
        ? prev
        : { host, options },
    );
  }, [host, options, useRendererStore]);

  const render = useMemo((): ToolCallMessagePartComponent => {
    const Render: ToolCallMessagePartComponent = (props) => (
      <InlineRenderer part={props} useRendererStore={useRendererStore} />
    );
    Render.displayName = "McpAppRenderer";
    return Render;
  }, [useRendererStore]);

  return { render };
};

export const McpAppRenderer = resource(useMcpAppRenderer);
