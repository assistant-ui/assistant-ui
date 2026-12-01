"use client";

import { useMemo } from "react";
import { AuiConfig, AuiProvider } from "@assistant-ui/react";
import {
  defineConnector,
  McpManagerResource,
  McpMemoryStorage,
} from "@assistant-ui/react-mcp";
import { McpConfigDialog } from "@/components/assistant-ui/elements/mcp-config.aui.radix";

const connectors = [
  defineConnector({
    id: "docs-search",
    name: "Docs search",
    url: "https://mcp.example.com/docs",
    auth: { type: "none" },
  }),
  defineConnector({
    id: "issue-tracker",
    name: "Issue tracker",
    url: "https://mcp.example.com/issues",
    auth: { type: "oauth", scopes: ["issues:read"] },
  }),
];

export function McpConfigDemo() {
  // The servers are placeholders, so nothing connects until someone asks.
  const config = useMemo(
    () =>
      AuiConfig({
        mcp: McpManagerResource({
          connectors,
          storage: McpMemoryStorage(),
          autoConnect: false,
        }),
      }),
    [],
  );
  return (
    <AuiProvider extends={null} config={config}>
      <McpConfigDialog />
    </AuiProvider>
  );
}
