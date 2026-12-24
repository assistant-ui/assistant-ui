import {
  type FC,
  type ReactNode,
  useEffect,
  useInsertionEffect,
  useRef,
  useState,
} from "react";
import { useAui, useAuiState } from "@assistant-ui/store";
import { decodeServerIdFromState } from "../auth/createOAuthProvider";
import { invokeMcpCallback } from "../utils/invokeMcpCallback";

const getCallbackServerId = (url: string): string | null => {
  try {
    const state = new URL(url).searchParams.get("state");
    return state && decodeServerIdFromState(state);
  } catch {
    return null;
  }
};

export const createMcpOAuthCallbackError = (
  err: unknown,
  serverId: string | null,
): Error => {
  const message = err instanceof Error ? err.message : String(err);
  if (serverId) {
    return new Error(
      `MCP OAuth callback for server "${serverId}" failed: ${message}`,
      { cause: err },
    );
  }
  return new Error(`MCP OAuth callback failed: ${message}`, { cause: err });
};

export type UseMcpOAuthCallbackOptions = {
  /** Defaults to `window.location.href`. */
  url?: string;
  onComplete?: (serverId: string) => void;
  onError?: (err: Error) => void;
};

export type UseMcpOAuthCallbackResult = {
  status: "idle" | "running" | "done" | "error";
  serverId: string | null;
  error: Error | null;
};

export function useMcpOAuthCallback(
  opts: UseMcpOAuthCallbackOptions = {},
): UseMcpOAuthCallbackResult {
  const aui = useAui();
  const isHydrated = useAuiState((s) => s.optional.mcp?.isHydrated ?? true);
  const [result, setResult] = useState<UseMcpOAuthCallbackResult>({
    status: "idle",
    serverId: null,
    error: null,
  });
  // Guard against React 18 Strict Mode's mount-unmount-remount: the effect
  // body must not run completeAuth twice for the same URL, otherwise the
  // single-use OAuth code is double-redeemed and the second attempt 4xxs.
  const startedRef = useRef<string | null>(null);
  const currentUrlRef = useRef<string | null>(null);
  const optsRef = useRef(opts);
  useInsertionEffect(() => {
    optsRef.current = opts;
  });

  useEffect(() => {
    const url =
      opts.url ?? (typeof window !== "undefined" ? window.location.href : null);
    currentUrlRef.current = url;
    if (!url) return;
    // Connectors exist from the start. A custom server has no entry to complete
    // against until storage has loaded.
    if (!isHydrated) {
      const serverId = getCallbackServerId(url);
      const { connectors } = aui.mcp.getState();
      if (!connectors.some(({ id }) => id === serverId)) return;
    }
    if (startedRef.current === url) return;
    startedRef.current = url;

    // A callback page can be handed a second login URL while the first
    // completeAuth is still in flight. That attempt keeps running, so it
    // publishes only while its own URL is still the one being attempted;
    // otherwise an older failure would overwrite the newer attempt's success.
    // The check is against the current URL rather than a teardown flag so that
    // Strict Mode's unmount-remount, which starts no new attempt, still
    // publishes the result of the one already running.
    const superseded = () => currentUrlRef.current !== url;

    void (async () => {
      let serverId: string | null = null;
      try {
        const parsed = new URL(url);
        const state = parsed.searchParams.get("state");
        if (state) serverId = decodeServerIdFromState(state);
        if (!state) throw new Error('missing "state" parameter');
        if (!serverId) {
          throw new Error("state was not created by assistant-ui MCP");
        }
        if (superseded()) return;
        setResult({ status: "running", serverId, error: null });
        await aui.mcp.server({ id: serverId }).completeAuth(url);
        if (superseded()) return;
        setResult({ status: "done", serverId, error: null });
      } catch (err) {
        if (superseded()) return;
        const error = createMcpOAuthCallbackError(err, serverId);
        setResult({ status: "error", serverId, error });
        invokeMcpCallback("onError", optsRef.current.onError, error);
        return;
      }

      invokeMcpCallback("onComplete", optsRef.current.onComplete, serverId);
    })();
  }, [aui, isHydrated, opts.url]);

  return result;
}

export const McpOAuthCallback: FC<
  UseMcpOAuthCallbackOptions & {
    children?: (result: UseMcpOAuthCallbackResult) => ReactNode;
  }
> = ({ children, ...opts }) => {
  const result = useMcpOAuthCallback(opts);
  if (children) return <>{children(result)}</>;
  return null;
};
