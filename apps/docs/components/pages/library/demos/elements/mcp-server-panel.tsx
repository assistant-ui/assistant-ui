"use client";

import { useState } from "react";
import {
  McpServerPanel,
  type McpServer,
} from "@/components/assistant-ui/elements/mcp-server-panel";

const noop = () => {};

const handlers = { onToggle: noop, onAuthorize: noop };

const SERVERS: readonly McpServer[] = [
  {
    id: "github",
    name: "github-mcp",
    transport: "streamable-http",
    status: "connected",
    tools: ["list_issues", "create_pr", "get_diff"],
  },
  {
    id: "linear",
    name: "linear",
    transport: "sse",
    status: "needs-auth",
    tools: [],
  },
  {
    id: "fs",
    name: "filesystem",
    transport: "stdio",
    status: "connected",
    tools: ["read_file", "write_file"],
  },
];

export function McpServerPanelLive() {
  const [expandedId, setExpandedId] = useState("github");
  const [authorized, setAuthorized] = useState(false);

  return (
    <McpServerPanel
      servers={SERVERS.map((server) =>
        authorized && server.id === "linear"
          ? {
              ...server,
              status: "connected" as const,
              tools: ["list_issues", "save_issue"],
            }
          : server,
      )}
      expandedId={expandedId}
      onToggle={(id) => setExpandedId((current) => (current === id ? "" : id))}
      onAuthorize={() => setAuthorized(true)}
    />
  );
}

export function McpServerPanelNeedsAuth() {
  return <McpServerPanel servers={SERVERS} expandedId="linear" {...handlers} />;
}

export function McpServerPanelConnecting() {
  return (
    <McpServerPanel
      servers={SERVERS.map((server) =>
        server.id === "github"
          ? server
          : { ...server, status: "connecting" as const, tools: [] },
      )}
      expandedId="fs"
      {...handlers}
    />
  );
}

export function McpServerPanelFailed() {
  return (
    <McpServerPanel
      servers={[
        SERVERS[0]!,
        {
          id: "postgres",
          name: "postgres",
          transport: "stdio",
          status: "failed",
          tools: [],
        },
        SERVERS[2]!,
      ]}
      expandedId="postgres"
      {...handlers}
    />
  );
}

export function McpServerPanelEmpty() {
  return <McpServerPanel servers={[]} {...handlers} />;
}

export function McpServerPanelManyTools() {
  return (
    <McpServerPanel
      servers={[
        {
          id: "atlassian",
          name: "atlassian-confluence-enterprise.internal.acme.dev",
          transport: "streamable-http",
          status: "connected",
          tools: [
            "search_pages",
            "get_page",
            "create_page",
            "update_page",
            "list_spaces",
            "get_space",
            "list_comments",
            "add_comment",
            "search_issues",
            "get_issue",
            "create_issue",
            "transition_issue",
            "add_worklog",
            "list_boards",
          ],
        },
        SERVERS[2]!,
      ]}
      expandedId="atlassian"
      {...handlers}
    />
  );
}
