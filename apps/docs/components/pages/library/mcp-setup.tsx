"use client";

import { useState } from "react";
import { ChoiceMenu } from "@/components/pages/library/preview-stage";
import { CodeBox, SetupStep } from "@/components/pages/library/code-box";

const MCP_URL = "https://www.assistant-ui.com/mcp";

const json = (value: unknown) => JSON.stringify(value, null, 2);

const STDIO = { command: "npx", args: ["-y", "@assistant-ui/mcp-docs-server"] };

const QUICK_INSTALL = [
  {
    label: "Claude Code",
    code: `claude mcp add --transport http assistant-ui ${MCP_URL}`,
  },
  {
    label: "Other editors",
    code: "npx assistant-ui@latest mcp",
  },
] as const;

const CLIENTS: readonly {
  name: string;
  intro: string;
  code: string;
  note: string;
}[] = [
  {
    name: "Cursor",
    intro: "Add to .cursor/mcp.json:",
    code: json({ mcpServers: { "assistant-ui": { url: MCP_URL } } }),
    note: 'Then open Cursor Settings, go to MCP, find "assistant-ui" and enable it.',
  },
  {
    name: "Windsurf",
    intro: "Add to ~/.codeium/windsurf/mcp_config.json:",
    code: json({ mcpServers: { "assistant-ui": { serverUrl: MCP_URL } } }),
    note: "Then fully quit and reopen Windsurf.",
  },
  {
    name: "VSCode",
    intro: "Add to .vscode/mcp.json in your project:",
    code: json({
      servers: { "assistant-ui": { type: "http", url: MCP_URL } },
    }),
    note: 'Then enable "Chat > MCP" in Settings and use GitHub Copilot Chat in Agent mode.',
  },
  {
    name: "Zed",
    intro: "Add to your Zed settings file (~/.config/zed/settings.json):",
    code: json({
      context_servers: {
        "assistant-ui": { command: { path: STDIO.command, args: STDIO.args } },
      },
    }),
    note: "Zed starts MCP servers as local commands, so this uses the stdio package.",
  },
  {
    name: "Claude Code",
    intro: "Run in your project:",
    code: `claude mcp add --transport http assistant-ui ${MCP_URL}`,
    note: "The server is available as soon as it is added.",
  },
  {
    name: "Claude Desktop",
    intro: "Add to claude_desktop_config.json:",
    code: json({ mcpServers: { "assistant-ui": STDIO } }),
    note: "Claude Desktop only runs local commands, so this uses the stdio package. Restart it afterwards.",
  },
];

/** How to connect the docs MCP server: the one-line installs, then the config for each editor. */
export function McpSetup() {
  const [clientName, setClientName] = useState(CLIENTS[0]!.name);
  const client =
    CLIENTS.find((entry) => entry.name === clientName) ?? CLIENTS[0]!;

  return (
    <ol className="flex min-w-0 flex-col gap-3">
      {QUICK_INSTALL.map((step) => (
        <SetupStep key={step.label} title={step.label}>
          <CodeBox label={step.label} code={step.code} />
        </SetupStep>
      ))}
      <SetupStep title="By hand" note={client.note}>
        <div className="flex items-center gap-1">
          <ChoiceMenu
            label="Editor"
            side="bottom"
            align="start"
            value={client.name}
            options={CLIENTS.map((entry) => ({
              key: entry.name,
              label: entry.name,
            }))}
            onChange={setClientName}
          />
          <p className="text-muted-foreground min-w-0 truncate text-xs">
            {client.intro}
          </p>
        </div>
        <CodeBox
          label={client.name}
          code={client.code}
          language={client.code.startsWith("{") ? "json" : "bash"}
        />
      </SetupStep>
    </ol>
  );
}
