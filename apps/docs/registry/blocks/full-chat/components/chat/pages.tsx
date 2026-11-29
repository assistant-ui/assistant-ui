"use client";

import { useAui, useAuiState } from "@assistant-ui/react";
import { useState } from "react";
import { ContextBreakdown } from "@/components/assistant-ui/elements/context-breakdown";
import { CostMeter } from "@/components/assistant-ui/elements/cost-meter";
import {
  McpServerPanel,
  type McpServer,
} from "@/components/assistant-ui/elements/mcp-server-panel";
import { Onboarding } from "@/components/assistant-ui/elements/onboarding";
import { SettingsPanel } from "@/components/assistant-ui/elements/settings-panel";
import { findModel } from "../../lib/models";
import { updateSettings, useSettings, type Settings } from "../../lib/settings";
import { costOf, dollars, useUsage } from "../../lib/usage";
import { SidebarToggle } from "./header";
import { ModelSettings } from "./model-settings";
import { PAGES, showChat, type PageKey } from "./overlays";

/** A page shown in place of the chat: Getting started, or one of the settings. */
export function Page({
  page,
  sidebarOpen,
  onToggleSidebar,
}: {
  page: PageKey;
  sidebarOpen: boolean;
  onToggleSidebar: () => void;
}) {
  const label = PAGES.find((entry) => entry.key === page)?.label ?? "";
  return (
    <>
      <header className="flex h-12 shrink-0 items-center gap-1 px-3">
        {!sidebarOpen && (
          <SidebarToggle
            sidebarOpen={sidebarOpen}
            onToggleSidebar={onToggleSidebar}
          />
        )}
        <h1 className="text-muted-foreground min-w-0 truncate px-1 text-sm">
          {label}
        </h1>
      </header>
      <div
        key={page}
        className="flex min-h-0 flex-1 flex-col overflow-y-auto px-4"
      >
        {page === "getting-started" ? (
          <GettingStarted />
        ) : (
          <div className="mx-auto flex w-full max-w-2xl flex-col pt-4 pb-16">
            {page === "general" && <General />}
            {page === "model" && <ModelTab />}
            {page === "usage" && <Usage />}
            {page === "connectors" && <Connectors />}
          </div>
        )}
      </div>
    </>
  );
}

/* Getting started ---------------------------------------------------- */

const STEPS = [
  {
    title: "Ask anything",
    body: "Type a question, or press / to see everything this assistant can do.",
    example: "Explain how a heat pump works, in plain words.",
  },
  {
    title: "Let it show you",
    body: "Charts, tables, maps, plans and code appear right in the chat when they say it better than words.",
    example: "/chart",
  },
  {
    title: "Stay in control",
    body: "Approve actions before they run, edit any message to try another way, and page through versions.",
    example: "Edit a sent message",
  },
] as const;

/** The tour, one step at a time; finishing or skipping it opens a new chat. */
function GettingStarted() {
  const aui = useAui();
  const [step, setStep] = useState(0);
  const start = () => {
    aui.threads().switchToNewThread();
    showChat();
  };
  return (
    <div className="my-auto flex justify-center py-10">
      <Onboarding
        steps={STEPS}
        index={step}
        onNext={() => (step + 1 < STEPS.length ? setStep(step + 1) : start())}
        onSkip={start}
      />
    </div>
  );
}

/* Usage -------------------------------------------------------------- */

function Usage() {
  const usage = useUsage();
  const mainId = useAuiState((s) => s.threads.mainThreadId);
  const chars = useAuiState((s) =>
    s.thread.messages.reduce(
      (sum, message) =>
        sum +
        message.content.reduce(
          (inner, part) =>
            inner +
            (part.type === "text" || part.type === "reasoning"
              ? part.text.length
              : 0),
          0,
        ),
      0,
    ),
  );
  const tools = useAuiState((s) =>
    s.thread.messages.reduce(
      (sum, message) =>
        sum +
        message.content.reduce(
          (inner, part) =>
            inner +
            (part.type === "tool-call"
              ? part.argsText.length + JSON.stringify(part.result ?? "").length
              : 0),
          0,
        ),
      0,
    ),
  );
  const files = useAuiState((s) =>
    s.thread.messages.reduce(
      (sum, message) =>
        sum +
        message.content.reduce(
          (inner, part) =>
            inner +
            (part.type === "text"
              ? [
                  ...part.text.matchAll(/<attachment[\s\S]*?<\/attachment>/g),
                ].reduce((total, [match]) => total + match.length, 0)
              : 0),
          0,
        ),
      0,
    ),
  );
  const { systemPrompt, model } = useSettings();

  const entries = Object.values(usage);
  const session = entries.reduce((sum, entry) => sum + costOf(entry), 0);
  const last = entries
    .filter((entry) => entry.threadId === mainId)
    .sort((a, b) => b.at - a.at)[0];
  const { models } = useSettings();
  const byModel = [...new Set(entries.map((item) => item.model))]
    .map((id) => {
      const entry = findModel(id, models);
      const mine = entries.filter((item) => item.model === id);
      const input = mine.reduce((sum, item) => sum + item.inputTokens, 0);
      const output = mine.reduce((sum, item) => sum + item.outputTokens, 0);
      const cost = mine.reduce((sum, item) => sum + costOf(item), 0);
      return {
        model: entry.name,
        inputTokens: input,
        outputTokens: output,
        cost,
        used: mine.length,
      };
    })
    .filter((line) => line.used > 0);

  return (
    <div className="flex flex-col gap-3">
      <CostMeter
        className="max-w-none"
        runCost={last ? dollars(costOf(last)) : "$0.00"}
        sessionCost={dollars(session)}
        lines={byModel.map((line) => ({
          model: line.model,
          inputTokens: line.inputTokens,
          outputTokens: line.outputTokens,
          cost: dollars(line.cost),
          share: session === 0 ? 0 : line.cost / session,
        }))}
      />
      <ContextBreakdown
        className="max-w-none"
        limit={findModel(model, models).contextWindow ?? 128_000}
        segments={[
          {
            label: "System prompt",
            tokens: Math.round((900 + systemPrompt.length) / 4),
            tint: "bg-foreground/45",
          },
          { label: "Tools", tokens: 5800, tint: "bg-foreground/25" },
          {
            label: "Files",
            tokens: Math.round(files / 4),
            tint: "bg-blue-500/60 dark:bg-blue-400/60",
          },
          {
            label: "Conversation",
            tokens: Math.round((chars - files + tools) / 4),
            tint: "bg-blue-500 dark:bg-blue-400",
          },
        ]}
      />
    </div>
  );
}

/* Settings ----------------------------------------------------------- */

const TOGGLES: {
  key: keyof Settings & string;
  label: string;
  detail: string;
}[] = [
  {
    key: "memory",
    label: "Memory",
    detail: "Remember facts you share across chats",
  },
  {
    key: "followUps",
    label: "Follow-up suggestions",
    detail: "Offer next questions under replies",
  },
  {
    key: "timing",
    label: "Reply timing",
    detail: "Show speed and time under each reply",
  },
];

const CONNECTORS: McpServer[] = [
  {
    id: "github",
    name: "GitHub",
    transport: "http",
    status: "needs-auth",
    tools: ["search_issues", "create_pull_request", "get_file"],
  },
  {
    id: "calendar",
    name: "Calendar",
    transport: "http",
    status: "needs-auth",
    tools: ["list_events", "create_event"],
  },
  {
    id: "files",
    name: "Local files",
    transport: "stdio",
    status: "connected",
    tools: ["read_file", "list_directory", "search_files"],
  },
];

function General() {
  const current = useSettings();
  return (
    <SettingsPanel
      className="max-w-none [&>div:first-child]:hidden"
      model={findModel(current.model, current.models).name}
      models={current.models.map((entry) => entry.name)}
      systemPrompt={current.systemPrompt}
      temperature={current.temperature}
      toggles={TOGGLES.map((toggle) => ({
        ...toggle,
        on: Boolean(current[toggle.key]),
      }))}
      onSystemPromptChange={(systemPrompt) => updateSettings({ systemPrompt })}
      onTemperatureChange={(temperature) => updateSettings({ temperature })}
      onToggle={(key) => {
        const toggle = TOGGLES.find((entry) => entry.key === key);
        if (toggle) updateSettings({ [toggle.key]: !current[toggle.key] });
      }}
    />
  );
}

function ModelTab() {
  const lastReasoning = useAuiState((s) => {
    const last = s.thread.messages.findLast(
      (message) => message.role === "assistant",
    );
    const usage = last?.metadata.custom?.["usage"] as
      | { reasoning?: number }
      | undefined;
    return usage?.reasoning ?? 0;
  });
  return <ModelSettings lastReasoning={lastReasoning} />;
}

function Connectors() {
  const [servers, setServers] = useState(CONNECTORS);
  const [expanded, setExpanded] = useState<string>();
  return (
    <McpServerPanel
      className="max-w-none"
      servers={servers}
      {...(expanded !== undefined ? { expandedId: expanded } : {})}
      onToggle={(id) => setExpanded((open) => (open === id ? undefined : id))}
      onAuthorize={(id) => {
        setServers((all) =>
          all.map((server) =>
            server.id === id ? { ...server, status: "connecting" } : server,
          ),
        );
        setTimeout(
          () =>
            setServers((all) =>
              all.map((server) =>
                server.id === id ? { ...server, status: "connected" } : server,
              ),
            ),
          1200,
        );
      }}
    />
  );
}
