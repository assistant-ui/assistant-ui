"use client";

import { type CSSProperties, useEffect, useRef, useState } from "react";
import { useIsomorphicLayoutEffect } from "../utils/useIsomorphicLayoutEffect";
import type { RenderedFrame, SandboxOption } from "safe-content-frame";
import { invokeUserCallback } from "@assistant-ui/core/internal";
import { frameMode, prepareFrame, type PreparedFrame } from "./render-frame";

const DEFAULT_MAX_HEIGHT = 800;

export type LocalDocument = {
  url: string;
  dispose: () => void;
};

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
  /**
   * Serve CSP-prepared HTML through a trusted desktop host's custom protocol.
   * The host must restrict navigation, isolate the guest and revoke access on disposal.
   * The factory is read at mount. Change the React key to replace the document.
   */
  unsafeCreateLocalDocument?: (
    html: string,
    signal: AbortSignal,
  ) => Promise<LocalDocument>;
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
  onInitializationTimeout?: () => void;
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
  const source = frame.iframe.contentWindow;
  return (
    frame.iframe.isConnected &&
    source !== null &&
    event.source === source &&
    event.origin === frame.origin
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
  const mode = frameMode(sandbox);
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

    let frame: PreparedFrame | null = null;
    let bridge: SandboxBridge | null = null;
    const renderController = new AbortController();
    const { signal } = renderController;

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

    const fail = (error: unknown) => {
      if (signal.aborted) return;
      try {
        cleanup();
      } catch (cleanupError) {
        reportError(cleanupError);
      }
      reportError(error);
    };

    void prepareFrame(container, liveContent.html, sb, signal, fail)
      .then((rendered) => {
        if (signal.aborted) {
          rendered.dispose();
          return;
        }
        frame = rendered;
        const hostApi: SandboxHostApi = {
          ...(rendered.onInitializationTimeout && {
            onInitializationTimeout: rendered.onInitializationTimeout,
          }),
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

        window.addEventListener(
          "message",
          (event) => {
            if (!signal.aborted && isSandboxFrameMessage(event, rendered)) {
              bridge?.onMessage(event);
            }
          },
          { signal },
        );
        rendered.start(reportError);
      })
      .catch(fail);

    function cleanup() {
      if (signal.aborted) return;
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

      renderController.abort();
      runCleanup(() => bridge?.dispose());
      runCleanup(() => frame?.dispose());
      bridge = null;
      frame = null;
      setContentHeight(undefined);

      if (cleanupFailed) throw cleanupError;
    }

    return cleanup;
    // oxlint-disable-next-line react/exhaustive-deps -- other options are captured at mount
  }, [contentKey, mode]);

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
