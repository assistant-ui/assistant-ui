import { SafeContentFrame, type RenderedFrame } from "safe-content-frame";
import { buildBootstrapHtml, themeContext } from "./bootstrap";
import type { CspOptions } from "./csp";
import {
  GENFRAME_PROTOCOL_VERSION,
  INIT_MESSAGE,
  METHODS,
  READY_MESSAGE,
  type ClearStorageResult,
  type ConsoleEntry,
  type ConsoleLevel,
  type DisplayMode,
  type EndResult,
  type FrameInspection,
  type HostContext,
  type InitMessage,
  type McpAppInitializeParams,
  type ScreenshotOptions,
  type WidgetError,
  type WidgetErrorKind,
  type WidgetSize,
} from "./protocol";
import {
  createRpcPeer,
  isJsonRpcMessage,
  RPC_ERROR,
  RpcError,
  type RpcPeer,
} from "./rpc";
import { DEFAULT_LIGHT_TOKENS, type ThemeTokens } from "./theme";
import { VERSION } from "./version";

export type UiMessageParams = {
  role?: string;
  content?: { type: string; text?: string }[];
  [key: string]: unknown;
};

export type ToolCallRequest = {
  name: string;
  arguments?: Record<string, unknown>;
};

export type WidgetHandlers = {
  /** A widget called `sendPrompt(text)`, possibly without a user gesture; let the user review it before it is sent as their message. */
  onPrompt?: (text: string) => unknown;
  /** Raw MCP Apps `ui/message`. Takes precedence over `onPrompt`. */
  onMessage?: (params: UiMessageParams) => unknown;
  /** Defaults to opening an `http(s)` URL in a new tab with `noopener`. */
  onOpenLink?: (url: string) => unknown;
  onCallTool?: (call: ToolCallRequest) => unknown;
  onInitialized?: (params: McpAppInitializeParams) => void;
  onRequestDisplayMode?: (request: { mode: DisplayMode }) => unknown;
  onUpdateModelContext?: (params: unknown) => unknown;
  /** A widget called `genframe.copyText(text)` or `navigator.clipboard.writeText(text)`. The request alone does not show the user asked for the copy, so confirm with them, such as through a Copy control the host renders, before writing the clipboard. Without it, copying fails in the widget. */
  onCopyText?: (text: string) => unknown;
  onWidgetState?: (state: unknown) => void;
  onResize?: (size: WidgetSize) => void;
  onError?: (error: WidgetError) => void;
  onLog?: (entry: ConsoleEntry) => void;
};

export type CreateWidgetOptions = WidgetHandlers & {
  container: HTMLElement;
  /** Scopes the frame origin, see `SafeContentFrame`. Defaults to `"generative-frame"`. */
  product?: string;
  /** A preconfigured `SafeContentFrame`, for example with `useShadowDom`. */
  frame?: SafeContentFrame;
  /**
   * Loads the Safe Content Frame shim from a domain you host instead of
   * `scf.auiusercontent.com`. Widgets are isolated from your app and from each
   * other only when the domain is a public suffix on the Public Suffix List.
   */
  unsafeShimDomain?: string;
  /**
   * Renders in a `sandbox="allow-scripts"` frame with an opaque (`null`)
   * origin instead of Safe Content Frame: no shim domain, and no storage or
   * cookies. Cannot be combined with `id`, `frame`, or `unsafeShimDomain`.
   */
  opaqueOrigin?: boolean;
  /**
   * Gives the widget a stable origin, so its localStorage, IndexedDB, and
   * cookies persist across reloads for this id on this host origin. Choose
   * it on the host (never from model output); widgets with the same id share
   * storage. Without an id, every frame gets a fresh origin.
   */
  id?: string;
  csp?: CspOptions | string;
  tokens?: ThemeTokens;
  /** Extra host context fields (locale, display mode, …) merged over the theme. */
  context?: HostContext;
  animate?: boolean;
  css?: string;
  /** The iframe never grows past this height; taller content scrolls inside it. */
  maxHeight?: number;
  minHeight?: number;
  readyTimeoutMs?: number;
  initialState?: unknown;
  /** Complete code to render immediately, as `write(code)` then `end()`. */
  code?: string;
};

export type WidgetInspection = FrameInspection & { code: string };

export type Screenshot = { dataUrl: string; width: number; height: number };

export type WidgetEventMap = {
  ready: undefined;
  resize: WidgetSize;
  error: WidgetError;
  log: ConsoleEntry;
  end: EndResult;
};

export type WidgetHandle = {
  /** Resolves once the frame runtime is connected; rejects if it never connects. */
  readonly ready: Promise<void>;
  /** All code written so far. */
  readonly code: string;
  readonly ended: boolean;
  readonly iframe: HTMLIFrameElement | undefined;
  /** Appends streamed code. Rendering is coalesced to animation frames. */
  write(chunk: string): void;
  /** Marks the code complete and runs held scripts in order. */
  end(): Promise<EndResult>;
  /** Renders new complete code, morphing in place or remounting when scripts already ran. A newer call removes a remount still in progress, whose promise rejects. */
  replace(code: string): Promise<EndResult>;
  setTheme(tokens: ThemeTokens): void;
  setContext(context: HostContext): void;
  notifyToolInput(
    args: Record<string, unknown>,
    options?: { partial?: boolean },
  ): void;
  notifyToolResult(result: unknown): void;
  screenshot(options?: ScreenshotOptions): Promise<Screenshot>;
  inspect(): Promise<WidgetInspection>;
  on<K extends keyof WidgetEventMap>(
    event: K,
    listener: (payload: WidgetEventMap[K]) => void,
  ): () => void;
  dispose(): void;
};

const DEFAULT_PRODUCT = "generative-frame";

/** The Safe Content Frame salt behind a widget id's stable origin. */
export const widgetStorageSalt = (id: string) => `genframe:v1:${id}`;

type FrameRenderer = {
  renderHtml(html: string, container: HTMLElement): Promise<RenderedFrame>;
};

/**
 * An opaque origin cannot be named as a `postMessage` target, so messages to
 * the frame use `"*"`. A sandboxed frame keeps its opaque origin and window
 * when it navigates, so after a navigated document loads, `origin` stops
 * matching and nothing is posted to the frame. Loads are counted from the
 * bootstrap's first ready message, so an extra initial `about:blank` load in
 * some browser cannot cut off the bootstrap itself. A navigated document can
 * still post before its own `load`; that grants it nothing the widget code
 * could not already do.
 */
const opaqueFrame: FrameRenderer = {
  async renderHtml(html, container) {
    const iframe = container.ownerDocument.createElement("iframe");
    iframe.setAttribute("sandbox", "allow-scripts");
    iframe.style.cssText = "border:none;width:100%;height:100%";
    iframe.srcdoc = html;
    let ready = false;
    let loads = 0;
    const onMessage = (event: MessageEvent) => {
      if (
        event.source === iframe.contentWindow &&
        (event.data as { type?: unknown } | null)?.type === READY_MESSAGE
      ) {
        ready = true;
      }
    };
    window.addEventListener("message", onMessage);
    iframe.addEventListener("load", () => {
      if (ready) loads++;
    });
    container.appendChild(iframe);
    return {
      iframe,
      get origin() {
        return loads > 1 ? "" : "null";
      },
      sendMessage: (data, transfer) => {
        if (loads > 1) return;
        iframe.contentWindow?.postMessage(data, "*", transfer);
      },
      fullyLoadedPromiseWithTimeout: async () => {},
      dispose: () => {
        window.removeEventListener("message", onMessage);
        iframe.remove();
      },
    };
  },
};

const resolveFrame = (
  options: Pick<
    CreateWidgetOptions,
    "frame" | "id" | "product" | "unsafeShimDomain" | "opaqueOrigin"
  >,
): FrameRenderer => {
  if (options.opaqueOrigin) {
    if (
      options.frame ||
      options.id !== undefined ||
      options.unsafeShimDomain !== undefined
    ) {
      throw new TypeError(
        "`opaqueOrigin` renders without Safe Content Frame, so it cannot be combined with `frame`, `id`, or `unsafeShimDomain`.",
      );
    }
    return opaqueFrame;
  }
  if (
    options.frame &&
    (options.id !== undefined || options.unsafeShimDomain !== undefined)
  ) {
    throw new TypeError(
      "`frame` cannot be combined with `id` or `unsafeShimDomain`; configure the `SafeContentFrame` instead, with `salt: widgetStorageSalt(id)` and `unsafeShimDomain` as needed.",
    );
  }
  return (
    options.frame ??
    new SafeContentFrame(options.product ?? DEFAULT_PRODUCT, {
      ...(options.id !== undefined
        ? { salt: widgetStorageSalt(options.id) }
        : {}),
      ...(options.unsafeShimDomain !== undefined
        ? { unsafeShimDomain: options.unsafeShimDomain }
        : {}),
    })
  );
};

/** Lets `clearWidgetStorage` send a request no public method exposes. */
const internalRequests = new WeakMap<
  WidgetHandle,
  <T>(method: string, params?: unknown) => Promise<T>
>();
const DEFAULT_READY_TIMEOUT_MS = 15_000;
const REQUEST_TIMEOUT_MS = 30_000;
const SCRIPT_TAG = /<script[\s>]/i;
const REVEAL_MS = 120;

const prefersReducedMotion = () =>
  window.matchMedia?.("(prefers-reduced-motion: reduce)").matches ?? false;

const promptText = (params: UiMessageParams) => {
  const content = params.content ?? [];
  const texts = Object.keys(content)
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
      (part): part is { type: string; text: string } =>
        typeof part === "object" &&
        part !== null &&
        part.type === "text" &&
        typeof part.text === "string",
    )
    .map((part) => part.text);
  let length = texts.length - 1;
  for (const text of texts) length += text.length;
  if (length > MAX_STATE_LENGTH) {
    throw new RpcError(RPC_ERROR.invalidParams, "ui/message text is too long");
  }
  return texts.join("\n");
};

const VALID_DISPLAY_MODES = [
  "inline",
  "fullscreen",
  "pip",
] as const satisfies readonly DisplayMode[];

const isDisplayMode = (value: unknown): value is DisplayMode =>
  VALID_DISPLAY_MODES.some((mode) => mode === value);

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value);

/** How many characters a widget's state may take as JSON. A shared object counts once for each place it appears, as it does once serialized, so checking and saving a state stay bounded however the widget shares objects. */
const MAX_STATE_LENGTH = 1_000_000;

/** The length of `text` once JSON quotes and escapes it. */
const jsonStringLength = (text: string) => {
  let length = text.length + 2;
  for (let index = 0; index < text.length; index++) {
    const code = text.charCodeAt(index);
    if (code === 0x22 || code === 0x5c) length += 1;
    else if (code < 0x20)
      length +=
        code === 0x08 ||
        code === 0x09 ||
        code === 0x0a ||
        code === 0x0c ||
        code === 0x0d
          ? 1
          : 5;
    else if (code >= 0xd800 && code <= 0xdbff) {
      const next = text.charCodeAt(index + 1);
      if (next >= 0xdc00 && next <= 0xdfff) index++;
      else length += 5;
    } else if (code >= 0xdc00 && code <= 0xdfff) length += 5;
  }
  return length;
};

const isPlainJson = (state: unknown): boolean => {
  let budget = MAX_STATE_LENGTH;
  const spend = (length: number) => (budget -= length) >= 0;
  const spendText = (text: string) =>
    text.length + 2 <= budget && spend(jsonStringLength(text));
  const ancestors = new Set<object>();
  const check = (value: unknown): boolean => {
    if (value === null || typeof value === "boolean") return spend(5);
    if (typeof value === "string") return spendText(value);
    if (typeof value === "number")
      return Number.isFinite(value) && spend(String(value).length);
    if (typeof value !== "object" || ancestors.has(value) || !spend(2))
      return false;

    const array = Array.isArray(value);
    const prototype = Object.getPrototypeOf(value);
    if (
      array
        ? prototype !== Array.prototype
        : prototype !== Object.prototype && prototype !== null
    )
      return false;

    ancestors.add(value);
    const keys = Reflect.ownKeys(value);
    if (array && keys.length !== value.length + 1) return false;
    if (array) {
      for (let index = 0; index < value.length; index++) {
        const property = Object.getOwnPropertyDescriptor(value, String(index));
        if (
          !property ||
          !("value" in property) ||
          !spend(1) ||
          !check(property.value)
        )
          return false;
      }
    } else {
      for (const key of keys) {
        if (typeof key !== "string") return false;
        const property = Object.getOwnPropertyDescriptor(value, key);
        if (
          !property ||
          !("value" in property) ||
          !property.enumerable ||
          !spendText(key) ||
          !spend(2) ||
          !check(property.value)
        )
          return false;
      }
    }
    ancestors.delete(value);
    return true;
  };
  return check(state);
};

// The frame applies these caps too, but widget code can answer in its place.
const MAX_ERRORS = 50;
const MAX_CONSOLE = 200;
const MAX_MESSAGE = 1000;

const WIDGET_ERROR_KINDS = [
  "error",
  "unhandledrejection",
  "csp",
  "resource",
  "script",
] as const satisfies readonly WidgetErrorKind[];

const CONSOLE_LEVELS = [
  "log",
  "info",
  "warn",
  "error",
  "debug",
] as const satisfies readonly ConsoleLevel[];

/** Shortens `text` to `MAX_MESSAGE` code units without splitting a surrogate pair at the cap. */
const truncate = (text: string) => {
  if (text.length <= MAX_MESSAGE) return text;
  let end = MAX_MESSAGE;
  if (text.codePointAt(end - 1)! > 0xffff) end -= 1;
  return `${text.slice(0, end)}…`;
};

const isFiniteNumber = (value: unknown): value is number =>
  typeof value === "number" && Number.isFinite(value);

const isSize = (value: unknown): value is number =>
  isFiniteNumber(value) && value >= 0;

const getWidgetError = (value: unknown): WidgetError | undefined => {
  if (!isRecord(value)) return undefined;
  const { kind, message, source, line, column, stack } = value;
  if (typeof message !== "string") return undefined;
  return {
    kind: WIDGET_ERROR_KINDS.find((known) => known === kind) ?? "error",
    message: truncate(message),
    ...(typeof source === "string" ? { source: truncate(source) } : {}),
    ...(isFiniteNumber(line) ? { line } : {}),
    ...(isFiniteNumber(column) ? { column } : {}),
    ...(typeof stack === "string" ? { stack: truncate(stack) } : {}),
  };
};

const getConsoleEntry = (value: unknown): ConsoleEntry | undefined => {
  if (!isRecord(value)) return undefined;
  const { level, message } = value;
  if (typeof message !== "string") return undefined;
  return {
    level: CONSOLE_LEVELS.find((known) => known === level) ?? "log",
    message: truncate(message),
  };
};

const getList = <T>(
  value: unknown,
  limit: number,
  get: (item: unknown) => T | undefined,
): T[] =>
  Array.isArray(value)
    ? value.slice(0, limit).flatMap((item) => get(item) ?? [])
    : [];

const getInspection = (value: unknown): FrameInspection => {
  const inspection = isRecord(value) ? value : {};
  const size = isRecord(inspection["size"]) ? inspection["size"] : {};
  return {
    kind: inspection["kind"] === "svg" ? "svg" : "html",
    ended: inspection["ended"] === true,
    size: {
      width: isSize(size["width"]) ? size["width"] : 0,
      height: isSize(size["height"]) ? size["height"] : 0,
    },
    blank: inspection["blank"] === true,
    errors: getList(inspection["errors"], MAX_ERRORS, getWidgetError),
    console: getList(inspection["console"], MAX_CONSOLE, getConsoleEntry),
  };
};

const isAppInfo = (
  value: unknown,
): value is NonNullable<McpAppInitializeParams["appInfo"]> =>
  isRecord(value) &&
  typeof value["name"] === "string" &&
  typeof value["version"] === "string";

const getAppCapabilities = (
  value: unknown,
): McpAppInitializeParams["appCapabilities"] => {
  if (!isRecord(value)) return undefined;
  const { availableDisplayModes, ...rest } = value;
  return {
    ...rest,
    ...(Array.isArray(availableDisplayModes)
      ? {
          availableDisplayModes: Object.values(availableDisplayModes).filter(
            isDisplayMode,
          ),
        }
      : {}),
  };
};

const getInitializeParams = (params: unknown): McpAppInitializeParams => {
  if (!isRecord(params)) return {};
  const appCapabilities = getAppCapabilities(params["appCapabilities"]);
  return {
    ...(isAppInfo(params["appInfo"]) ? { appInfo: params["appInfo"] } : {}),
    ...(appCapabilities ? { appCapabilities } : {}),
    ...(typeof params["protocolVersion"] === "string"
      ? { protocolVersion: params["protocolVersion"] }
      : {}),
  };
};

const PNG_DATA_URL = /^data:image\/png;base64,[A-Za-z0-9+/]+={0,2}$/;

/** The capture runs beside widget code, which can replace what produces it. */
const readScreenshot = (value: unknown): Screenshot => {
  if (
    !isRecord(value) ||
    typeof value["dataUrl"] !== "string" ||
    !PNG_DATA_URL.test(value["dataUrl"]) ||
    !isSize(value["width"]) ||
    !isSize(value["height"])
  )
    throw new Error("Widget frame returned no screenshot");
  return {
    dataUrl: value["dataUrl"],
    width: value["width"],
    height: value["height"],
  };
};

const defaultOpenLink = (url: string) => {
  window.open(url, "_blank", "noopener,noreferrer");
};

type Session = {
  slot: HTMLElement;
  ready: Promise<void>;
  peer: () => RpcPeer;
  iframe: () => HTMLIFrameElement | undefined;
  /** Shows the iframe once the runtime has themed and laid out its document. */
  reveal(): void;
  /** Delivers the frame's MCP Apps initialization if it is the shown frame. */
  deliverInitialized(): void;
  dispose(): void;
};

/**
 * Mounts a widget frame in `container`. The frame loads a bootstrap document
 * once through Safe Content Frame; code then streams in over a private
 * `MessagePort`, so every chunk renders without reloading the frame.
 */
export function createWidget(options: CreateWidgetOptions): WidgetHandle {
  const { container } = options;
  const frame = resolveFrame(options);
  const minHeight = options.minHeight ?? 0;
  const maxHeight = options.maxHeight ?? Number.POSITIVE_INFINITY;
  const readyTimeoutMs = options.readyTimeoutMs ?? DEFAULT_READY_TIMEOUT_MS;

  let tokens = options.tokens ?? DEFAULT_LIGHT_TOKENS;
  let context: HostContext = {
    ...themeContext(tokens),
    platform: "web",
    ...(Number.isFinite(maxHeight)
      ? { containerDimensions: { maxHeight } }
      : {}),
    ...options.context,
  };
  let code = "";
  let widgetState: unknown = options.initialState ?? null;
  let ended = false;
  let disposed = false;
  let lastToolInput:
    | { args: Record<string, unknown>; partial: boolean }
    | undefined;
  let lastToolResult: { result: unknown } | undefined;
  const listeners = new Map<
    keyof WidgetEventMap,
    Set<(payload: never) => void>
  >();

  const emit = <K extends keyof WidgetEventMap>(
    event: K,
    payload: WidgetEventMap[K],
  ) => {
    for (const listener of listeners.get(event) ?? []) {
      try {
        (listener as (payload: WidgetEventMap[K]) => void)(payload);
      } catch (error) {
        console.error(error);
      }
    }
  };

  const reportError = (error: WidgetError) => {
    options.onError?.(error);
    emit("error", error);
  };

  const onRequest = async (method: string, params: unknown) => {
    const p = (params ?? {}) as Record<string, unknown>;
    switch (method) {
      case METHODS.initialize:
        return {
          protocolVersion:
            typeof p["protocolVersion"] === "string"
              ? p["protocolVersion"]
              : GENFRAME_PROTOCOL_VERSION,
          hostInfo: { name: "generative-frame", version: VERSION },
          hostCapabilities: {
            openLinks: {},
            ...(options.onCallTool ? { serverTools: {} } : {}),
            ...(options.onMessage || options.onPrompt
              ? { message: { text: {} } }
              : {}),
            ...(options.onUpdateModelContext
              ? { updateModelContext: { text: {}, structuredContent: {} } }
              : {}),
            logging: {},
          },
          hostContext: context,
        };
      case METHODS.message: {
        if (options.onMessage) return options.onMessage(p as UiMessageParams);
        if (options.onPrompt) {
          await options.onPrompt(promptText(p as UiMessageParams));
          return {};
        }
        throw new RpcError(
          RPC_ERROR.methodNotFound,
          "This host does not accept messages",
        );
      }
      case METHODS.openLink: {
        const url = p["url"];
        let target: URL | undefined;
        try {
          if (typeof url === "string") target = new URL(url);
        } catch {}
        if (
          !target ||
          (target.protocol !== "http:" && target.protocol !== "https:")
        ) {
          throw new RpcError(
            RPC_ERROR.invalidParams,
            "ui/open-link requires an http(s) URL",
          );
        }
        await (options.onOpenLink ?? defaultOpenLink)(target.href);
        return {};
      }
      case METHODS.callTool: {
        if (!options.onCallTool) {
          throw new RpcError(
            RPC_ERROR.methodNotFound,
            "This host does not expose tools",
          );
        }
        if (typeof p["name"] !== "string") {
          throw new RpcError(
            RPC_ERROR.invalidParams,
            "tools/call requires a string 'name'",
          );
        }
        const args = p["arguments"];
        if (
          args !== undefined &&
          (typeof args !== "object" || args === null || Array.isArray(args))
        ) {
          throw new RpcError(
            RPC_ERROR.invalidParams,
            "tools/call 'arguments' must be an object",
          );
        }
        return options.onCallTool({
          name: p["name"],
          ...(args !== undefined
            ? { arguments: args as Record<string, unknown> }
            : {}),
        });
      }
      case METHODS.requestDisplayMode: {
        const mode = p["mode"];
        if (!isDisplayMode(mode)) {
          throw new RpcError(
            RPC_ERROR.invalidParams,
            "ui/request-display-mode requires a valid 'mode'",
          );
        }
        if (!options.onRequestDisplayMode)
          return { mode: context.displayMode ?? "inline" };
        return (await options.onRequestDisplayMode({ mode })) ?? { mode };
      }
      case METHODS.copyText: {
        if (!options.onCopyText) {
          throw new RpcError(
            RPC_ERROR.methodNotFound,
            "This host does not copy text",
          );
        }
        if (typeof p["text"] !== "string") {
          throw new RpcError(
            RPC_ERROR.invalidParams,
            "genframe/copy-text requires a string 'text'",
          );
        }
        await options.onCopyText(p["text"]);
        return {};
      }
      case METHODS.updateModelContext:
        if (!options.onUpdateModelContext) {
          throw new RpcError(
            RPC_ERROR.methodNotFound,
            "This host does not accept model context",
          );
        }
        return options.onUpdateModelContext(params);
      default:
        throw new RpcError(
          RPC_ERROR.methodNotFound,
          `Unknown method: ${method}`,
        );
    }
  };

  let activeSession: Session | undefined;
  let pendingSession: Session | undefined;
  let pendingWidgetState: unknown;
  let hasPendingWidgetState = false;
  let heldWidgetState: unknown;
  let hasHeldWidgetState = false;

  const applySize = (session: Session, size: WidgetSize) => {
    const iframe = session.iframe();
    if (iframe) {
      const height = Math.min(Math.max(size.height, minHeight), maxHeight);
      iframe.style.height = `${height}px`;
      session.reveal();
    }
    if (session === activeSession) {
      options.onResize?.(size);
      emit("resize", size);
    }
  };

  const createSession = (hidden: boolean): Session => {
    const slot = container.ownerDocument.createElement("div");
    slot.dataset["generativeFrame"] = "";
    // Safe Content Frame appends the iframe at once, and its shim paints an
    // opaque canvas before the runtime themes the document, so the slot stays
    // transparent (but laid out) until the runtime's first size report.
    slot.style.cssText = hidden
      ? "display:block;height:0;overflow:hidden;visibility:hidden;pointer-events:none;opacity:0"
      : "display:block;opacity:0";
    container.appendChild(slot);

    let rendered: RenderedFrame | undefined;
    let peer: RpcPeer | undefined;
    let initSent = false;
    let initializeParams: McpAppInitializeParams = {};
    let pendingInitialized: McpAppInitializeParams | undefined;
    let sessionDisposed = false;
    let revealed = false;
    let resolveReady!: () => void;
    let rejectReady!: (error: unknown) => void;
    const ready = new Promise<void>((resolve, reject) => {
      resolveReady = resolve;
      rejectReady = reject;
    });
    void ready.catch(() => {});

    const session: Session = {
      slot,
      ready,
      peer: () => {
        if (!peer) throw new Error("Widget frame is not connected");
        return peer;
      },
      iframe: () => rendered?.iframe,
      reveal() {
        if (revealed) return;
        revealed = true;
        if (!prefersReducedMotion()) {
          slot.style.transition = `opacity ${REVEAL_MS}ms ease-out`;
        }
        slot.style.opacity = "1";
      },
      deliverInitialized() {
        if (session !== activeSession || !pendingInitialized) return;
        const params = pendingInitialized;
        pendingInitialized = undefined;
        try {
          options.onInitialized?.(params);
        } catch {
          // A host handler error must not fail a remount that already swapped in.
        }
      },
      dispose() {
        if (sessionDisposed) return;
        sessionDisposed = true;
        clearTimeout(timer);
        window.removeEventListener("message", onWindowMessage);
        peer?.dispose();
        rendered?.dispose();
        slot.remove();
        rejectReady(new Error("Widget disposed"));
      },
    };

    const fail = (message: string) => {
      if (sessionDisposed) return;
      rejectReady(new Error(message));
      reportError({ kind: "error", message });
    };
    const timer = setTimeout(
      () => fail(`Widget frame did not connect within ${readyTimeoutMs}ms`),
      readyTimeoutMs,
    );

    const sendInit = () => {
      if (initSent || !rendered) return;
      initSent = true;
      const channel = new MessageChannel();
      peer = createRpcPeer(channel.port1, {
        onRequest: (method, params) => {
          if (method === METHODS.initialize) {
            initializeParams = getInitializeParams(params);
          }
          return onRequest(method, params);
        },
        onNotification: (method, params) => {
          const p = (params ?? {}) as Record<string, unknown>;
          switch (method) {
            case METHODS.ready:
              clearTimeout(timer);
              resolveReady();
              return;
            case METHODS.initialized:
              pendingInitialized = initializeParams;
              session.deliverInitialized();
              return;
            case METHODS.sizeChanged:
              if (
                typeof p["height"] === "number" &&
                typeof p["width"] === "number"
              ) {
                applySize(session, { width: p["width"], height: p["height"] });
              }
              return;
            case METHODS.error: {
              const error = getWidgetError(p);
              if (error && session === activeSession) reportError(error);
              return;
            }
            case METHODS.log: {
              const entry = getConsoleEntry(p);
              if (entry && session === activeSession) {
                options.onLog?.(entry);
                emit("log", entry);
              }
              return;
            }
            case METHODS.widgetState:
              if (session !== pendingSession && session !== activeSession)
                return;
              try {
                if (!isPlainJson(p["state"])) return;
              } catch {
                return;
              }
              if (session === pendingSession) {
                pendingWidgetState = p["state"];
                hasPendingWidgetState = true;
                return;
              }
              if (pendingSession) {
                heldWidgetState = p["state"];
                hasHeldWidgetState = true;
                return;
              }
              widgetState = p["state"];
              options.onWidgetState?.(widgetState);
              return;
            default:
              return;
          }
        },
      });
      const init: InitMessage = {
        type: INIT_MESSAGE,
        context,
        state: widgetState,
      };
      rendered.sendMessage(init, [channel.port2]);
    };

    // Widgets built on the MCP Apps SDK talk to `window.parent` rather than the port.
    function onWindowMessage(event: MessageEvent) {
      if (!rendered) return;
      if (
        event.source !== rendered.iframe.contentWindow ||
        event.origin !== rendered.origin
      ) {
        return;
      }
      const data: unknown = event.data;
      if ((data as { type?: unknown } | null)?.type === READY_MESSAGE) {
        sendInit();
        return;
      }
      if (peer && isJsonRpcMessage(data)) {
        const target = rendered;
        peer.receive(data, (message) => target.sendMessage(message));
      }
    }
    window.addEventListener("message", onWindowMessage);

    const html = buildBootstrapHtml({
      hostOrigin: window.location.origin,
      tokens,
      ...(options.csp !== undefined ? { csp: options.csp } : {}),
      ...(options.animate !== undefined ? { animate: options.animate } : {}),
      ...(options.css !== undefined ? { css: options.css } : {}),
    });

    frame.renderHtml(html, slot).then(
      (result) => {
        if (sessionDisposed) {
          result.dispose();
          return;
        }
        rendered = result;
        const style = result.iframe.style;
        style.display = "block";
        style.height = `${minHeight}px`;
        style.colorScheme = tokens.colorScheme;
        result.iframe.setAttribute("title", "Generated widget");
        result
          .fullyLoadedPromiseWithTimeout(readyTimeoutMs)
          .catch((error: unknown) =>
            fail(error instanceof Error ? error.message : String(error)),
          );
      },
      (error: unknown) =>
        fail(error instanceof Error ? error.message : String(error)),
    );

    return session;
  };

  activeSession = createSession(false);

  type Op = { kind: "write"; chunk: string } | { kind: "run"; run: () => void };
  let queue: Op[] | undefined = [];
  activeSession.ready.then(
    () => {
      const ops = queue ?? [];
      queue = undefined;
      emit("ready", undefined);
      for (const op of ops) {
        if (op.kind === "write")
          activeSession?.peer().notify(METHODS.write, { chunk: op.chunk });
        else op.run();
      }
    },
    () => {},
  );

  const enqueue = (run: () => void) => {
    if (queue) queue.push({ kind: "run", run });
    else run();
  };

  const request = <T>(method: string, params?: unknown) =>
    new Promise<T>((resolve, reject) => {
      const session = activeSession;
      if (!session || disposed) {
        reject(new Error("Widget disposed"));
        return;
      }
      session.ready.then(
        () =>
          enqueue(() => {
            session
              .peer()
              .request(method, params, { timeoutMs: REQUEST_TIMEOUT_MS })
              .then((value) => resolve(value as T), reject);
          }),
        reject,
      );
    });

  const notify = (method: string, params: unknown) => {
    const session = activeSession;
    if (!session || disposed) return;
    enqueue(() => {
      try {
        session.peer().notify(method, params);
      } catch {}
    });
  };

  const replayState = (session: Session) => {
    const peer = session.peer();
    if (lastToolInput) {
      peer.notify(
        lastToolInput.partial ? METHODS.toolInputPartial : METHODS.toolInput,
        { arguments: lastToolInput.args },
      );
    }
    if (lastToolResult) peer.notify(METHODS.toolResult, lastToolResult.result);
  };

  const remount = async (next: string): Promise<EndResult> => {
    const previous = activeSession;
    // The newest replacement wins, so one still booting retires now rather than reaching the host until it settles.
    pendingSession?.dispose();
    const session = createSession(true);
    pendingSession = session;
    hasPendingWidgetState = false;
    let result: EndResult;
    try {
      await session.ready;
      if (disposed || pendingSession !== session)
        throw new Error("Widget replacement superseded");
      replayState(session);
      result = (await session
        .peer()
        .request(
          METHODS.replace,
          { code: next },
          { timeoutMs: REQUEST_TIMEOUT_MS },
        )) as EndResult;
      if (disposed || pendingSession !== session)
        throw new Error("Widget replacement superseded");
    } catch (error) {
      const superseded = !disposed && pendingSession !== session;
      if (pendingSession === session) {
        pendingSession = undefined;
        hasPendingWidgetState = false;
        if (hasHeldWidgetState && !disposed) {
          hasHeldWidgetState = false;
          widgetState = heldWidgetState;
          try {
            options.onWidgetState?.(widgetState);
          } catch {}
        }
      }
      session.dispose();
      if (disposed) throw new Error("Widget disposed");
      throw superseded ? new Error("Widget replacement superseded") : error;
    }
    pendingSession = undefined;
    hasHeldWidgetState = false;
    activeSession = session;
    if (hasPendingWidgetState) widgetState = pendingWidgetState;
    // The new frame has rendered completely, so it swaps in without a fade.
    session.slot.style.cssText = "display:block";
    previous?.dispose();
    if (hasPendingWidgetState) {
      hasPendingWidgetState = false;
      try {
        options.onWidgetState?.(widgetState);
      } catch {}
    }
    session.deliverInitialized();
    applySize(session, result.size);
    return result;
  };

  const handle: WidgetHandle = {
    ready: activeSession.ready,
    get code() {
      return code;
    },
    get ended() {
      return ended;
    },
    get iframe() {
      return activeSession?.iframe();
    },
    write(chunk) {
      if (disposed || !chunk) return;
      if (ended) throw new Error("Cannot write after end(); use replace()");
      code += chunk;
      const last = queue?.[queue.length - 1];
      if (queue) {
        if (last?.kind === "write") last.chunk += chunk;
        else queue.push({ kind: "write", chunk });
        return;
      }
      activeSession?.peer().notify(METHODS.write, { chunk });
    },
    async end() {
      ended = true;
      const result = await request<EndResult>(METHODS.end);
      emit("end", result);
      return result;
    },
    async replace(next) {
      // While a remount is pending, the frame on screen is still the one whose scripts ran.
      const scriptsRan =
        pendingSession !== undefined || (ended && SCRIPT_TAG.test(code));
      code = next;
      ended = true;
      const result = scriptsRan
        ? await remount(next)
        : await request<EndResult>(METHODS.replace, { code: next });
      emit("end", result);
      return result;
    },
    setTheme(next) {
      tokens = next;
      context = { ...context, ...themeContext(next) };
      notify(METHODS.hostContextChanged, themeContext(next));
      // An iframe whose color-scheme differs from its document's paints an
      // opaque canvas, so the element follows only after the frame switched.
      const session = activeSession;
      const followTheme = () => {
        const iframe = session?.iframe();
        if (iframe && tokens === next)
          iframe.style.colorScheme = next.colorScheme;
      };
      request(METHODS.inspect).then(followTheme, followTheme);
    },
    setContext(partial) {
      context = { ...context, ...partial };
      notify(METHODS.hostContextChanged, partial);
    },
    notifyToolInput(args, notifyOptions) {
      const partial = notifyOptions?.partial ?? false;
      lastToolInput = { args, partial };
      notify(partial ? METHODS.toolInputPartial : METHODS.toolInput, {
        arguments: args,
      });
    },
    notifyToolResult(result) {
      lastToolResult = { result };
      notify(METHODS.toolResult, result);
    },
    async screenshot(screenshotOptions) {
      return readScreenshot(
        await request<unknown>(METHODS.screenshot, screenshotOptions ?? {}),
      );
    },
    async inspect() {
      const inspection = getInspection(await request(METHODS.inspect));
      return { ...inspection, code };
    },
    on(event, listener) {
      let set = listeners.get(event);
      if (!set) {
        set = new Set();
        listeners.set(event, set);
      }
      set.add(listener as (payload: never) => void);
      return () => set.delete(listener as (payload: never) => void);
    },
    dispose() {
      if (disposed) return;
      disposed = true;
      queue = undefined;
      pendingSession?.dispose();
      pendingSession = undefined;
      activeSession?.dispose();
      activeSession = undefined;
      listeners.clear();
    },
  };

  internalRequests.set(handle, request);

  if (options.code !== undefined) {
    handle.write(options.code);
    void handle.end().catch(() => {});
  }

  return handle;
}

/**
 * Clears what widgets with this `id` stored (localStorage, sessionStorage,
 * IndexedDB, Cache Storage, and cookies) by loading a hidden frame on the
 * same origin. Resolves with the storage kinds that were cleared.
 */
export async function clearWidgetStorage(
  id: string,
  options: Pick<
    CreateWidgetOptions,
    "product" | "unsafeShimDomain" | "readyTimeoutMs"
  > = {},
): Promise<ClearStorageResult> {
  const container = document.createElement("div");
  container.setAttribute("aria-hidden", "true");
  container.style.cssText =
    "position:fixed;left:0;top:0;width:1px;height:1px;overflow:hidden;opacity:0;pointer-events:none;";
  document.body.appendChild(container);
  let widget: WidgetHandle | undefined;
  try {
    widget = createWidget({ ...options, container, id });
    await widget.ready;
    return await internalRequests.get(widget)!<ClearStorageResult>(
      METHODS.clearStorage,
    );
  } finally {
    widget?.dispose();
    container.remove();
  }
}
