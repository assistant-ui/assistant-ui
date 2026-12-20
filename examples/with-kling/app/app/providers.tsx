"use client";

import { useEffect, useMemo, useState, type ReactNode } from "react";
import { AssistantRuntimeProvider, AuiConfig } from "@assistant-ui/react";
import { useAui } from "@assistant-ui/store";
import { useChatRuntime } from "@assistant-ui/ai-sdk";
import { McpManagerResource, defineConnector } from "@assistant-ui/react-mcp";
import { lastAssistantMessageIsCompleteWithToolCalls } from "ai";

export const KLING_OAUTH_CHANNEL = "with-kling-mcp-oauth";
export const KLING_OAUTH_STORAGE_KEY = "with-kling-mcp-oauth-complete";

const DEFAULT_ORIGIN = "http://localhost:3010";
const OAUTH_SCOPES = [
  "generation.create",
  "generation.read",
  "account.credit.read",
];

function McpOAuthSyncListener() {
  const aui = useAui();

  useEffect(() => {
    const reconnect = (serverId: unknown) => {
      if (typeof serverId !== "string" || !serverId) return;
      void aui.mcp.server({ id: serverId }).connect();
    };

    let channel: BroadcastChannel | null = null;
    if (typeof BroadcastChannel !== "undefined") {
      channel = new BroadcastChannel(KLING_OAUTH_CHANNEL);
      channel.addEventListener("message", (event) => {
        reconnect((event.data as { serverId?: unknown } | null)?.serverId);
      });
    }

    const onStorage = (event: StorageEvent) => {
      if (event.key !== KLING_OAUTH_STORAGE_KEY || !event.newValue) return;
      try {
        const payload = JSON.parse(event.newValue) as { serverId?: unknown };
        reconnect(payload.serverId);
      } catch {
        // Ignore malformed storage entries from unrelated tabs.
      }
    };
    window.addEventListener("storage", onStorage);

    return () => {
      channel?.close();
      window.removeEventListener("storage", onStorage);
    };
  }, [aui]);

  return null;
}

export function Providers({ children }: { children: ReactNode }) {
  const [origin, setOrigin] = useState(DEFAULT_ORIGIN);

  useEffect(() => {
    if (window.location.origin !== DEFAULT_ORIGIN) {
      setOrigin(window.location.origin);
    }
  }, []);

  const connectors = useMemo(
    () => [
      defineConnector({
        id: "kling-ai",
        name: "Kling AI (Global)",
        url: `${origin}/api/mcp/global`,
        auth: {
          type: "oauth",
          scopes: OAUTH_SCOPES,
        },
      }),
      defineConnector({
        id: "kling-ai-cn",
        name: "Kling AI (China Mainland / 国内站)",
        url: `${origin}/api/mcp/cn`,
        auth: {
          type: "oauth",
          scopes: OAUTH_SCOPES,
        },
      }),
    ],
    [origin],
  );

  const config = AuiConfig({ mcp: McpManagerResource({ connectors }) });
  const runtime = useChatRuntime({
    sendAutomaticallyWhen: lastAssistantMessageIsCompleteWithToolCalls,
  });
  return (
    <AssistantRuntimeProvider runtime={runtime} config={config}>
      <McpOAuthSyncListener />
      {children}
    </AssistantRuntimeProvider>
  );
}
