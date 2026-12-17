"use client";

import { type CSSProperties, useEffect, useRef, useState } from "react";
import { useIsomorphicLayoutEffect } from "../utils/useIsomorphicLayoutEffect";
import {
  isShimLoadError,
  type RenderedFrame,
  SafeContentFrame,
  type SandboxOption,
} from "safe-content-frame";
import { invokeUserCallback } from "@assistant-ui/core/internal";

const DEFAULT_PRODUCT = "assistant-ui-sandbox";
const DEFAULT_MAX_HEIGHT = 800;
const LOAD_TIMEOUT_MS = 10_000;

export type SandboxHostConfig = {
  sandbox?: SandboxOption[];
  useShadowDom?: boolean;
  enableBrowserCaching?: boolean;
  salt?: string;
  /**
   * Loads the Safe Content Frame shim from a domain you host instead of
   * `scf.auiusercontent.com`. Isolation holds only when the domain is a public
   * suffix on the Public Suffix List.
   */
  unsafeShimDomain?: string;
  product?: string;
  className?: string;
  style?: CSSProperties;
  unsafeDocumentWrite?: boolean;
};

export type SandboxHostFrame = Pick<
  RenderedFrame,
  "iframe" | "origin" | "sendMessage"
>;

export type SandboxHostApi = {
  setHeight: (height: number) => void;
};

export type SandboxBridge = {
  onMessage: (event: MessageEvent) => void;
  dispose: () => void;
};

export type SandboxContent = { html: string };

export type SandboxHostProps = {
  content: SandboxContent;
  contentKey: string;
  sandbox?: SandboxHostConfig | undefined;
  maxHeight?: number | undefined;
  createBridge: (
    frame: SandboxHostFrame,
    host: SandboxHostApi,
  ) => SandboxBridge;
  onError?: ((error: Error) => void) | undefined;
  containerProps?: Record<string, string | undefined> | undefined;
};

export function isSandboxFrameMessage(
  event: MessageEvent,
  frame: { iframe: HTMLIFrameElement; origin: string },
): boolean {
  return (
    event.source === frame.iframe.contentWindow && event.origin === frame.origin
  );
}

type LiveSnapshot = {
  content: SandboxContent;
  sandbox: SandboxHostConfig | undefined;
  createBridge: SandboxHostProps["createBridge"];
  onError: SandboxHostProps["onError"];
};

export function SandboxHost({
  content,
  contentKey,
  sandbox,
  maxHeight = DEFAULT_MAX_HEIGHT,
  createBridge,
  onError,
  containerProps,
}: SandboxHostProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const [contentHeight, setContentHeight] = useState<number | undefined>(
    undefined,
  );

  const liveRef = useRef<LiveSnapshot>({
    content,
    sandbox,
    createBridge,
    onError,
  });
  useIsomorphicLayoutEffect(() => {
    liveRef.current = { content, sandbox, createBridge, onError };
  }, [content, sandbox, createBridge, onError]);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    let cancelled = false;
    let frame: RenderedFrame | null = null;
    let bridge: SandboxBridge | null = null;
    let onMessage: ((event: MessageEvent) => void) | null = null;
    const renderController = new AbortController();

    const { content: liveContent, sandbox: sb } = liveRef.current;

    const reportError = (err: unknown) => {
      const error = err instanceof Error ? err : new Error(String(err));
      invokeUserCallback(
        "assistant-ui",
        "SandboxHost onError",
        liveRef.current.onError?.bind(liveRef.current),
        error,
      );
    };

    let scf: SafeContentFrame;
    try {
      scf = new SafeContentFrame(sb?.product ?? DEFAULT_PRODUCT, {
        ...(sb?.sandbox !== undefined && { sandbox: sb.sandbox }),
        ...(sb?.useShadowDom !== undefined && {
          useShadowDom: sb.useShadowDom,
        }),
        ...(sb?.enableBrowserCaching !== undefined && {
          enableBrowserCaching: sb.enableBrowserCaching,
        }),
        ...(sb?.salt !== undefined && { salt: sb.salt }),
        ...(sb?.unsafeShimDomain !== undefined && {
          unsafeShimDomain: sb.unsafeShimDomain,
        }),
      });
    } catch (err) {
      reportError(err);
      return;
    }

    const renderOpts = {
      signal: renderController.signal,
      ...(sb?.unsafeDocumentWrite !== undefined && {
        unsafeDocumentWrite: sb.unsafeDocumentWrite,
      }),
    };

    scf
      .renderHtml(liveContent.html, container, renderOpts)
      .then((rendered) => {
        if (cancelled) {
          rendered.dispose();
          return;
        }
        frame = rendered;

        const hostApi: SandboxHostApi = {
          setHeight: (height) => {
            if (
              typeof height === "number" &&
              Number.isFinite(height) &&
              height > 0
            ) {
              setContentHeight(height);
            }
          },
        };

        bridge = liveRef.current.createBridge(
          {
            iframe: rendered.iframe,
            origin: rendered.origin,
            sendMessage: rendered.sendMessage,
          },
          hostApi,
        );

        // Single owner of the window listener; the cross-origin guard runs
        // here so the bridge only sees frame-validated messages.
        onMessage = (event) => {
          if (!isSandboxFrameMessage(event, rendered)) return;
          bridge?.onMessage(event);
        };
        window.addEventListener("message", onMessage);

        // renderHtml resolves at iframe load, which a shim that was never
        // served also reaches, so a completed render is only known once the
        // frame says so. render-timeout is excluded because the shim is
        // running and the guest may still paint, and reporting it would leave
        // a host that renders an error state showing one over a frame that
        // recovers.
        rendered.fullyLoadedPromiseWithTimeout(LOAD_TIMEOUT_MS).catch((err) => {
          if (cancelled) return;
          if (isShimLoadError(err) && err.code === "render-timeout") return;
          reportError(err);
        });
      })
      .catch((err) => {
        if (cancelled) return;
        frame?.dispose();
        frame = null;
        reportError(err);
      });

    return () => {
      cancelled = true;
      let cleanupFailed = false;
      let cleanupError: unknown;
      const runCleanup = (cleanup: () => void) => {
        try {
          cleanup();
        } catch (error) {
          if (cleanupFailed) {
            console.error(error);
          } else {
            cleanupFailed = true;
            cleanupError = error;
          }
        }
      };

      if (onMessage) {
        const listener = onMessage;
        onMessage = null;
        runCleanup(() => window.removeEventListener("message", listener));
      }
      const bridgeToDispose = bridge;
      bridge = null;
      if (bridgeToDispose) runCleanup(() => bridgeToDispose.dispose());
      runCleanup(() => renderController.abort());
      const frameToDispose = frame;
      frame = null;
      if (frameToDispose) runCleanup(() => frameToDispose.dispose());
      runCleanup(() => setContentHeight(undefined));

      if (cleanupFailed) throw cleanupError;
    };
    // oxlint-disable-next-line react/exhaustive-deps -- re-init only on contentKey change; live values flow through liveRef
  }, [contentKey]);

  const resolvedHeight =
    contentHeight != null ? Math.min(contentHeight, maxHeight) : undefined;
  const mergedStyle =
    resolvedHeight != null
      ? { ...sandbox?.style, height: resolvedHeight }
      : sandbox?.style;

  return (
    <div
      {...containerProps}
      ref={containerRef}
      className={sandbox?.className}
      style={mergedStyle}
    />
  );
}
