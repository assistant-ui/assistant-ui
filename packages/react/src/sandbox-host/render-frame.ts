import { invokeUserCallback } from "@assistant-ui/core/internal";
import { SafeContentFrame, isShimLoadError } from "safe-content-frame";
import type {
  LocalDocument,
  SandboxHostConfig,
  SandboxHostFrame,
} from "./SandboxHost";

const LOAD_TIMEOUT_MS = 10_000;

export type PreparedFrame = SandboxHostFrame & {
  start: (reportError: (error: unknown) => void) => void;
  dispose: () => void;
  onInitializationTimeout?: () => void;
};

export function frameMode(config?: SandboxHostConfig) {
  if (config?.unsafeCreateLocalDocument === undefined) return "shim";
  if (
    config.sandbox !== undefined ||
    config.product !== undefined ||
    config.salt !== undefined ||
    config.unsafeShimDomain !== undefined ||
    config.enableBrowserCaching !== undefined ||
    config.useShadowDom !== undefined ||
    config.unsafeDocumentWrite !== undefined
  )
    return "invalid";
  return "local";
}

export async function prepareFrame(
  container: HTMLElement,
  html: string,
  config: SandboxHostConfig | undefined,
  signal: AbortSignal,
  fail: (error: Error) => void,
): Promise<PreparedFrame> {
  if (frameMode(config) === "invalid") {
    throw new TypeError(
      "A local document cannot use Safe Content Frame options.",
    );
  }
  if (config?.unsafeCreateLocalDocument !== undefined) {
    return prepareLocalFrame(
      container,
      html,
      config.unsafeCreateLocalDocument,
      signal,
      fail,
    );
  }

  const {
    product = "assistant-ui-sandbox",
    sandbox,
    useShadowDom,
    enableBrowserCaching,
    salt,
    unsafeShimDomain,
    unsafeDocumentWrite,
  } = config ?? {};
  const scf = new SafeContentFrame(product, {
    ...(sandbox !== undefined && { sandbox }),
    ...(useShadowDom !== undefined && { useShadowDom }),
    ...(enableBrowserCaching !== undefined && { enableBrowserCaching }),
    ...(salt !== undefined && { salt }),
    ...(unsafeShimDomain !== undefined && { unsafeShimDomain }),
  });
  const rendered = await scf.renderHtml(html, container, {
    signal,
    ...(unsafeDocumentWrite !== undefined && { unsafeDocumentWrite }),
  });
  return {
    ...rendered,
    start(reportError) {
      // A running shim may still paint after a render timeout.
      rendered.fullyLoadedPromiseWithTimeout(LOAD_TIMEOUT_MS).catch((error) => {
        if (isShimLoadError(error) && error.code === "render-timeout") return;
        if (!signal.aborted) reportError(error);
      });
    },
  };
}

async function prepareLocalFrame(
  container: HTMLElement,
  html: string,
  create: NonNullable<SandboxHostConfig["unsafeCreateLocalDocument"]>,
  signal: AbortSignal,
  fail: (error: Error) => void,
): Promise<PreparedFrame> {
  const timer = setTimeout(
    () => fail(new Error("Timed out creating the local document.")),
    LOAD_TIMEOUT_MS,
  );
  const stopTimer = () => clearTimeout(timer);
  signal.addEventListener("abort", stopTimer, { once: true });
  let doc: LocalDocument;
  try {
    doc = await create(html, signal);
  } finally {
    stopTimer();
    signal.removeEventListener("abort", stopTimer);
  }
  const release = () => {
    void invokeUserCallback("assistant-ui", "local document dispose", () =>
      doc.dispose(),
    );
  };
  let iframe: HTMLIFrameElement;
  let url: URL;
  try {
    signal.throwIfAborted();
    url = new URL(doc.url);
    if (
      !url.hostname ||
      url.username ||
      url.password ||
      /^(?:https?|wss?|ftp|file|data|javascript|vbscript|blob|about|chrome|chrome-extension|devtools):$/.test(
        url.protocol,
      )
    ) {
      throw new TypeError(
        "Expected a local document URL on a host-registered scheme.",
      );
    }
    iframe = container.ownerDocument.createElement("iframe");
    iframe.setAttribute("sandbox", "allow-scripts");
    iframe.referrerPolicy = "no-referrer";
    iframe.style.cssText = "border:none;width:100%;height:100%";
  } catch (error) {
    release();
    throw error;
  }
  return {
    iframe,
    origin: "null",
    sendMessage(data, transfer) {
      // An opaque origin cannot be named as a postMessage target.
      if (!signal.aborted && iframe.isConnected)
        iframe.contentWindow?.postMessage(data, "*", transfer ?? []);
    },
    onInitializationTimeout: () =>
      fail(new Error("The local document did not initialize.")),
    start() {
      iframe.onerror = () =>
        fail(new Error("Failed to load the local document."));
      let phase: "blank" | "loading" | "loaded" = "blank";
      iframe.onload = () => {
        if (phase === "blank") {
          phase = "loading";
          iframe.src = url.href;
        } else if (phase === "loading") {
          phase = "loaded";
        } else {
          fail(new Error("The local document navigated away."));
        }
      };
      container.appendChild(iframe);
    },
    dispose() {
      iframe.onload = iframe.onerror = null;
      iframe.remove();
      release();
    },
  };
}
