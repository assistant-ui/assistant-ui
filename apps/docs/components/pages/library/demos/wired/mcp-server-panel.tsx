"use client";

import { useState } from "react";
import {
  McpServerPanel,
  type McpServer,
} from "@/components/assistant-ui/elements/mcp-server-panel";
import { WiredThread, useTicks, useWiredStatus } from "./wired-thread";

const CONNECT_TENTHS = 16;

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
    id: "sentry",
    name: "sentry",
    transport: "streamable-http",
    status: "failed",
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

const AUTHORIZED_TOOLS: Record<string, readonly string[]> = {
  linear: ["list_issues", "save_issue", "get_team"],
};

type Question = {
  prompt: string;
  expand: string;
  reply: string;
};

const QUESTIONS: readonly Question[] = [
  {
    prompt: "Which tools can you use?",
    expand: "github",
    reply:
      "Two servers are up with 5 tools. Linear needs you to sign in, and Sentry is down.",
  },
  {
    prompt: "Connect Linear",
    expand: "linear",
    reply: "Linear is waiting on you. Authorize it and its tools show up here.",
  },
  {
    prompt: "Why can't you read Sentry?",
    expand: "sentry",
    reply:
      "The Sentry server refused the connection, so none of its tools are available.",
  },
];

const questionFor = (prompt: string): Question =>
  QUESTIONS.find((question) => question.prompt === prompt) ?? {
    prompt,
    expand: "",
    reply: "None of the connected servers has a tool for that.",
  };

const STATUS = {
  idle: ["Waiting", "Nothing has been asked yet."],
  connecting: [
    "Connecting",
    "Each server is reached before its tools are listed.",
  ],
  listed: ["Listed", "Open a server to see its transport and tools."],
  authorized: ["Authorized", "Linear is signed in and its tools are listed."],
  stopped: [
    "Stopped",
    "The check was stopped while servers were still connecting.",
  ],
} as const;

/** Ask about the agent's tool servers and see which are up, which need sign-in and which failed. */
export function WiredMcpServerPanel() {
  const [run, setRun] = useState<{
    id: number;
    question: Question;
    expandedId: string;
    authorized: boolean;
    stopped: boolean;
  } | null>(null);
  const authorized = run?.authorized === true;
  const tick = useTicks(
    run !== null && !run.stopped,
    100,
    run?.id,
    CONNECT_TENTHS,
  );
  const connecting = run !== null && !run.stopped && tick < CONNECT_TENTHS;
  const phase = !run
    ? "idle"
    : run.stopped
      ? "stopped"
      : connecting
        ? "connecting"
        : authorized
          ? "authorized"
          : "listed";
  const [label, note] = STATUS[phase];
  useWiredStatus(label, note);

  const servers = SERVERS.map((server): McpServer =>
    connecting || run?.stopped
      ? { ...server, status: "connecting", tools: [] }
      : authorized && server.status === "needs-auth"
        ? {
            ...server,
            status: "connected",
            tools: AUTHORIZED_TOOLS[server.id] ?? [],
          }
        : server,
  );

  return (
    <WiredThread
      starters={QUESTIONS.map((question) => question.prompt)}
      placeholder="Or ask about another tool"
      hint="Ask which tools the agent can reach."
      prompt={run?.question.prompt ?? null}
      running={connecting}
      onSend={(prompt) => {
        const question = questionFor(prompt);
        setRun({
          id: (run?.id ?? 0) + 1,
          question,
          expandedId: question.expand,
          authorized: false,
          stopped: false,
        });
      }}
      onStop={() =>
        setRun((current) => current && { ...current, stopped: true })
      }
    >
      {run && (
        <>
          <McpServerPanel
            servers={servers}
            {...(connecting || run.stopped
              ? {}
              : {
                  expandedId: run.expandedId,
                  onToggle: (id: string) =>
                    setRun(
                      (current) =>
                        current && {
                          ...current,
                          expandedId: current.expandedId === id ? "" : id,
                        },
                    ),
                  onAuthorize: () =>
                    setRun(
                      (current) => current && { ...current, authorized: true },
                    ),
                })}
            className="w-full"
          />
          {!connecting && (
            <p className="fade-in animate-in text-sm leading-relaxed duration-500">
              {run.stopped
                ? "Stopped before every server answered."
                : authorized
                  ? "Linear is connected. I can read and file issues there now."
                  : run.question.reply}
            </p>
          )}
        </>
      )}
    </WiredThread>
  );
}
