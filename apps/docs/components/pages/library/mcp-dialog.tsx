"use client";

import { Link } from "@farm.js/core/client";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { CodeBox } from "@/components/pages/library/code-box";

const MCP_URL = "https://www.assistant-ui.com/mcp";

const json = (value: unknown) => JSON.stringify(value, null, 2);

const STDIO = { command: "npx", args: ["-y", "@assistant-ui/mcp-docs-server"] };

const QUICK_INSTALL = [
  {
    label: "Claude Code",
    code: `claude mcp add --transport http assistant-ui ${MCP_URL}`,
  },
  {
    label: "Other editors, set up by the CLI",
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

export function McpDialog() {
  return (
    <Dialog>
      <DialogTrigger className="text-muted-foreground hover:text-foreground focus-visible:ring-ring/50 flex h-7 items-center rounded-[var(--lib-press,9999px)] px-2 text-sm transition-colors outline-none focus-visible:ring-1">
        MCP
      </DialogTrigger>
      <DialogContent className="max-h-[calc(100dvh-2rem)] grid-cols-[minmax(0,1fr)] overflow-y-auto sm:max-w-xl">
        <DialogHeader>
          <DialogTitle>Connect the MCP server</DialogTitle>
          <DialogDescription>
            Your coding agent can look up the assistant-ui docs, examples and
            templates while it works.
          </DialogDescription>
        </DialogHeader>
        <section className="flex min-w-0 flex-col gap-2">
          <h3 className="text-[13px] font-medium">Quick install</h3>
          {QUICK_INSTALL.map((step) => (
            <div key={step.label} className="flex min-w-0 flex-col gap-1.5">
              <p className="text-muted-foreground text-[13px]">{step.label}</p>
              <CodeBox label={step.label} code={step.code} />
            </div>
          ))}
        </section>
        <section className="flex min-w-0 flex-col gap-2">
          <h3 className="text-[13px] font-medium">Manual setup</h3>
          <Tabs defaultValue={CLIENTS[0]!.name} className="min-w-0 gap-3">
            <TabsList className="max-w-full justify-start overflow-x-auto *:h-6 *:flex-none *:rounded-sm *:px-2 *:text-xs group-data-[orientation=horizontal]/tabs:h-8">
              {CLIENTS.map((client) => (
                <TabsTrigger key={client.name} value={client.name}>
                  {client.name}
                </TabsTrigger>
              ))}
            </TabsList>
            {CLIENTS.map((client) => (
              <TabsContent
                key={client.name}
                value={client.name}
                className="flex min-w-0 flex-col gap-2"
              >
                <p className="text-[13px]">{client.intro}</p>
                <CodeBox label={client.name} code={client.code} />
                <p className="text-muted-foreground text-[13px]">
                  {client.note}
                </p>
              </TabsContent>
            ))}
          </Tabs>
        </section>
        <p className="text-muted-foreground text-[13px]">
          More in the{" "}
          <Link
            href="/docs/llm#mcp"
            className="text-foreground underline underline-offset-4 hover:no-underline"
          >
            MCP guide
          </Link>
          .
        </p>
      </DialogContent>
    </Dialog>
  );
}
