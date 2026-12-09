import type { SkillPrompt } from "./skill-demo";

export const reactMcp: readonly SkillPrompt[] = [
  {
    prompt: "Add a Linear MCP connector",
    reads: "SKILL.md",
    steps: [
      {
        title: "app/providers.tsx",
        language: "tsx",
        code: `const connectors = [
  defineConnector({
    id: "linear",
    name: "Linear",
    url: "https://mcp.linear.app",
    auth: { type: "oauth", scopes: ["read"] },
    icon: "/icons/linear.svg",
  }),
];`,
      },
    ],
    reply:
      "Linear is now a preset users can connect with OAuth, and its tools reach the model as linear__toolName. Users cannot remove a preset.",
  },
  {
    prompt: "Add an MCP settings dialog",
    reads: "SKILL.md",
    steps: [
      {
        title: "Terminal",
        language: "sh",
        code: "npx assistant-ui@latest add mcp-config",
      },
      {
        title: "components/server-settings.tsx",
        language: "tsx",
        code: `export function ServerSettings() {
  return <McpConfigDialog />;
}`,
      },
    ],
    reply:
      "Users can now add and connect MCP servers from a dialog. Render it under the manager provider.",
  },
  {
    prompt: "Move the MCP OAuth callback",
    reads: "references/oauth.md",
    steps: [
      {
        title: "app/providers.tsx",
        language: "tsx",
        code: `import { McpManagerResource } from "@assistant-ui/react-mcp";

const mcp = McpManagerResource({
  connectors,
  oauthRedirectUri: \`\${window.location.origin}/auth/mcp\`,
});`,
      },
      {
        title: "app/auth/mcp/page.tsx",
        language: "tsx",
        code: `"use client";

import { McpOAuthCallback } from "@assistant-ui/react-mcp";
import { useRouter } from "next/navigation";
import { Providers } from "../../providers";`,
      },
    ],
    reply:
      "OAuth now returns to /auth/mcp, where McpOAuthCallback completes sign-in. The route must match oauthRedirectUri exactly.",
  },
];
