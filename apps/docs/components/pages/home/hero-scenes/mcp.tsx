"use client";

import { CheckIcon, Loader2Icon } from "lucide-react";
import { ChatPanelUserMessage } from "@/components/assistant-ui/elements/chat-panel";
import {
  McpServerPanel,
  type McpServer,
} from "@/components/assistant-ui/elements/mcp-server-panel";
import {
  field,
  inkButton,
  mono,
} from "@/components/assistant-ui/elements/surfaces";
import { ToolCall } from "@/components/assistant-ui/elements/tool-call";
import { GitHubIcon } from "@/components/icons/github";
import { McpIcon } from "@/components/icons/mcp";
import { cn } from "@/lib/utils";
import { card, revealed, useSceneClock } from "./stage";

const SERVER_URL = "https://api.githubcopilot.com/mcp/";

const GITHUB_TOOLS = [
  "list_pull_requests",
  "get_pull_request",
  "search_code",
  "create_issue",
];

const CONNECTED: readonly McpServer[] = [
  {
    id: "linear",
    name: "Linear",
    transport: "sse",
    status: "connected",
    tools: ["list_issues", "save_issue", "list_projects"],
  },
  {
    id: "postgres",
    name: "Postgres",
    transport: "stdio",
    status: "connected",
    tools: ["query", "list_tables", "describe_table"],
  },
];

/** The MCP Server Panel in back as GitHub connects and its tools load; an MCP config form, then a Tool Call to the new server, in front. */
export function McpScene() {
  const formAt = 300;
  const typeFrom = 800;
  const typedEnd = typeFrom + SERVER_URL.length * 30;
  const connectAt = typedEnd + 500;
  const connectedAt = connectAt + 1100;
  const toolsEnd = connectedAt + GITHUB_TOOLS.length * 180;
  const askAt = toolsEnd + 600;
  const callAt = askAt + 500;
  const doneAt = callAt + 1500;
  const t = useSceneClock(doneAt + 600);
  const typed = revealed(t, typeFrom, 30, SERVER_URL.length);
  const pressing = t >= connectAt - 250 && t < connectAt;
  const connected = t >= connectedAt;

  const servers: readonly McpServer[] =
    t < connectAt
      ? CONNECTED
      : [
          {
            id: "github",
            name: "GitHub",
            transport: "streamable-http",
            status: connected ? "connected" : "connecting",
            tools: GITHUB_TOOLS.slice(
              0,
              revealed(t, connectedAt, 180, GITHUB_TOOLS.length),
            ),
          },
          ...CONNECTED,
        ];

  return (
    <>
      <McpServerPanel
        className={cn(
          card,
          "absolute top-4 right-4 left-10 w-auto max-w-none rounded-(--radius-thread)",
        )}
        servers={servers}
        {...(connected ? { expandedId: "github" } : {})}
      />
      {t >= formAt && t < askAt ? (
        <div
          className={cn(
            card,
            "fade-in slide-in-from-bottom-2 animate-in absolute bottom-4 left-4 flex w-[calc(100%-3.5rem)] max-w-[18.5rem] flex-col gap-3 rounded-(--radius-thread) p-4 duration-300",
          )}
        >
          <div className="flex items-center gap-2 text-[13px] font-medium">
            <McpIcon className="size-3.5" />
            Add server
          </div>
          <div className="flex flex-col gap-1.5">
            <span className="text-muted-foreground text-[12px]">Name</span>
            <div
              className={cn(
                field,
                "flex h-8 items-center gap-2 rounded-lg px-2.5 text-[13px]",
              )}
            >
              <GitHubIcon className="size-3.5 shrink-0" />
              GitHub
            </div>
          </div>
          <div className="flex flex-col gap-1.5">
            <span className="text-muted-foreground text-[12px]">URL</span>
            <div
              className={cn(
                field,
                mono,
                "flex h-8 items-center overflow-hidden rounded-lg px-2.5 whitespace-nowrap",
              )}
            >
              <span className="min-w-0 truncate">
                {SERVER_URL.slice(0, typed)}
              </span>
              {t >= typeFrom && typed < SERVER_URL.length ? (
                <span className="ms-px inline-block h-3.5 w-px shrink-0 bg-blue-500" />
              ) : null}
            </div>
          </div>
          <div className="flex items-center justify-end gap-1.5 pt-1">
            <span className="text-muted-foreground px-3 text-[12.5px]">
              Cancel
            </span>
            <span
              className={cn(
                inkButton,
                "flex h-8 items-center gap-1.5 rounded-full px-3.5 text-[12.5px] font-medium",
                pressing && "scale-[0.96] opacity-80",
              )}
            >
              {connected ? (
                <CheckIcon className="size-3.5" />
              ) : t >= connectAt ? (
                <Loader2Icon className="size-3.5 animate-spin motion-reduce:animate-none" />
              ) : null}
              <span>
                {connected
                  ? "Connected"
                  : t >= connectAt
                    ? "Connecting"
                    : "Connect"}
              </span>
            </span>
          </div>
        </div>
      ) : null}
      {t >= askAt ? (
        <div
          className={cn(
            card,
            "fade-in slide-in-from-bottom-2 animate-in absolute bottom-4 left-4 flex w-[calc(100%-3.5rem)] max-w-[18.5rem] flex-col gap-2.5 rounded-(--radius-thread) p-4 duration-300",
          )}
        >
          <ChatPanelUserMessage>
            What's waiting on my review?
          </ChatPanelUserMessage>
          {t >= callAt ? (
            <div inert className="fade-in animate-in duration-300">
              <ToolCall
                className="max-w-none"
                label="Called GitHub"
                activeLabel="Calling GitHub"
                query="list_pull_requests"
                request={'{"reviewer": "me", "state": "open"}'}
                result="#2141 Restore drafts per thread, #2156 Fix the stream cursor"
                running={t < doneAt}
                open={t >= doneAt + 150}
                onOpenChange={() => undefined}
              />
            </div>
          ) : null}
        </div>
      ) : null}
    </>
  );
}
