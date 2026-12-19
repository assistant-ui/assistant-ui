"use client";

import { Thread } from "@/components/assistant-ui/elements/thread.aui";
import { McpConfigDialog } from "@/components/assistant-ui/elements/mcp-config.aui";
import { Providers } from "./providers";

export default function Home() {
  return (
    <Providers>
      <main className="grid h-dvh grid-rows-[auto_1fr]">
        <header className="flex items-center justify-between gap-3 border-b px-4 py-3">
          <div className="flex flex-col">
            <h1 className="text-base font-semibold tracking-tight">
              Kling AI Official Remote MCP
            </h1>
            <p className="text-muted-foreground text-xs">
              Connect Global (kling.ai) or China Mainland (klingai.com) via
              OAuth 2.1, then generate video (Kling 4.5 Preview), Image 4.0, and
              Audio 1.0 directly in chat.
            </p>
          </div>
          <McpConfigDialog />
        </header>
        <Thread />
      </main>
    </Providers>
  );
}
