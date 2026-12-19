"use client";

import type { ReactNode } from "react";
import { AssistantRuntimeProvider, AuiConfig } from "@assistant-ui/react";
import { useChatRuntime } from "@assistant-ui/ai-sdk";
import { McpManagerResource, defineConnector } from "@assistant-ui/react-mcp";
import { lastAssistantMessageIsCompleteWithToolCalls } from "ai";

const connectors = [
  defineConnector({
    id: "kling-ai",
    name: "Kling AI (Global)",
    url: "https://kling.ai/mcp/plugin",
    auth: {
      type: "oauth",
      scopes: ["generation.create", "generation.read", "account.credit.read"],
    },
  }),
  defineConnector({
    id: "kling-ai-cn",
    name: "Kling AI (China Mainland / 国内站)",
    url: "https://klingai.com/mcp/plugin",
    auth: {
      type: "oauth",
      scopes: ["generation.create", "generation.read", "account.credit.read"],
    },
  }),
];

export function Providers({ children }: { children: ReactNode }) {
  const config = AuiConfig({ mcp: McpManagerResource({ connectors }) });
  const runtime = useChatRuntime({
    sendAutomaticallyWhen: lastAssistantMessageIsCompleteWithToolCalls,
  });
  return (
    <AssistantRuntimeProvider runtime={runtime} config={config}>
      {children}
    </AssistantRuntimeProvider>
  );
}
