"use client";

import { useAui, useAuiState } from "@assistant-ui/react";
import { useTheme } from "next-themes";
import { useEffect, useMemo, useRef, useState } from "react";
import {
  CommandPalette,
  type PaletteCommand,
} from "@/components/assistant-ui/elements/command-palette";
import { ContextBreakdown } from "@/components/assistant-ui/elements/context-breakdown";
import { CostMeter } from "@/components/assistant-ui/elements/cost-meter";
import { DaySeparator } from "@/components/assistant-ui/elements/day-separator";
import {
  McpServerPanel,
  type McpServer,
} from "@/components/assistant-ui/elements/mcp-server-panel";
import { ModelPicker } from "@/components/assistant-ui/elements/model-picker";
import { PromptLibrary } from "@/components/assistant-ui/elements/prompt-library";
import { ReasoningEffort } from "@/components/assistant-ui/elements/reasoning-effort";
import { ScrollAnchor } from "@/components/assistant-ui/elements/scroll-anchor";
import { SettingsPanel } from "@/components/assistant-ui/elements/settings-panel";
import { SharedConversation } from "@/components/assistant-ui/elements/shared-conversation";
import { field } from "@/components/assistant-ui/elements/surfaces";
import { ThreadSearch } from "@/components/assistant-ui/elements/thread-search";
import { usePreviews } from "../../lib/activity";
import { EFFORTS, findModel, isEffort, MODELS } from "../../lib/models";
import { CORE_SCENARIOS } from "../../lib/scripted/core";
import { updateSettings, useSettings, type Settings } from "../../lib/settings";
import { useStore } from "../../lib/store";
import { FAMILIES } from "../../lib/tools";
import { costOf, dollars, useUsage } from "../../lib/usage";
import { cn } from "@/lib/utils";
import {
  closeOverlay,
  findOpen,
  openOverlay,
  openSettings,
  SETTINGS_TABS,
  settingsTab,
  tourStep,
  useOverlay,
} from "./overlays";
import { Sheet } from "./sheet";
import { useChats } from "./sidebar";
import { primaryButton } from "./ui";
import { VoiceMode } from "./voice-mode";

const textOf = (content: readonly { type: string; text?: string }[]) =>
  content
    .map((part) => (part.type === "text" ? (part.text ?? "") : ""))
    .join(" ")
    .replace(/<attachment[\s\S]*?<\/attachment>/g, "")
    .replace(/\s+/g, " ")
    .trim();

/** Scenarios a person would start; ones that only answer a button press have no command. */
const PROMPTS = [
  ...CORE_SCENARIOS.filter((scenario) => scenario.id !== "greeting"),
  ...FAMILIES.flatMap((family) =>
    family.scenarios.filter((scenario) => scenario.command !== undefined),
  ),
];

/** Every panel that opens over the chat; one at a time. */
export function Panels({ onToggleSidebar }: { onToggleSidebar: () => void }) {
  const open = useOverlay();
  const change = (next: boolean) => {
    if (!next) closeOverlay();
  };
  return (
    <>
      <Sheet
        open={open === "palette"}
        onOpenChange={change}
        title="Commands"
        bare
        className="max-w-lg"
      >
        <Palette onToggleSidebar={onToggleSidebar} />
      </Sheet>
      <Sheet
        open={open === "prompts"}
        onOpenChange={change}
        title="Prompt library"
        bare
      >
        <Prompts />
      </Sheet>
      <Sheet open={open === "voice"} onOpenChange={change} title="Voice" bare>
        {open === "voice" && <VoiceMode onEnd={closeOverlay} />}
      </Sheet>
      <Sheet
        open={open === "settings"}
        onOpenChange={change}
        title="Settings"
        className="max-w-lg"
      >
        <Settings />
      </Sheet>
      <Sheet open={open === "share"} onOpenChange={change} title="Share chat">
        <Share />
      </Sheet>
      <Sheet
        open={open === "search"}
        onOpenChange={change}
        title="Search chats"
        bare
      >
        <SearchChats />
      </Sheet>
      <Sheet open={open === "history"} onOpenChange={change} title="This chat">
        <History />
      </Sheet>
    </>
  );
}

/* Commands ----------------------------------------------------------- */

function Palette({ onToggleSidebar }: { onToggleSidebar: () => void }) {
  const aui = useAui();
  const { resolvedTheme, setTheme } = useTheme();
  const [query, setQuery] = useState("");
  const [active, setActive] = useState("new-chat");

  const actions: Record<string, () => void> = {
    "new-chat": () => aui.threads().switchToNewThread(),
    "search-chats": () => openOverlay("search"),
    find: () => findOpen.set(true),
    prompts: () => openOverlay("prompts"),
    voice: () => openOverlay("voice"),
    share: () => openOverlay("share"),
    models: () => openSettings("model"),
    settings: () => openSettings("general"),
    usage: () => openSettings("usage"),
    connectors: () => openSettings("connectors"),
    tour: () => {
      aui.threads().switchToNewThread();
      tourStep.set(0);
    },
    history: () => openOverlay("history"),
    sidebar: onToggleSidebar,
    theme: () => setTheme(resolvedTheme === "dark" ? "light" : "dark"),
  };
  const commands: PaletteCommand[] = [
    { id: "new-chat", label: "New chat", group: "Chat", keys: ["⌘", "⇧", "O"] },
    {
      id: "search-chats",
      label: "Search chats",
      group: "Chat",
      keys: ["⌘", "⇧", "K"],
    },
    { id: "find", label: "Find in this chat", group: "Chat", keys: ["⌘", "F"] },
    {
      id: "prompts",
      label: "Open the prompt library",
      group: "Chat",
      keys: ["⌘", "/"],
    },
    { id: "voice", label: "Talk with voice", group: "Chat", keys: [] },
    { id: "share", label: "Share this chat", group: "Chat", keys: [] },
    { id: "models", label: "Choose a model", group: "Settings", keys: [] },
    {
      id: "settings",
      label: "Open settings",
      group: "Settings",
      keys: ["⌘", ","],
    },
    { id: "usage", label: "Usage and cost", group: "Settings", keys: [] },
    { id: "connectors", label: "Connectors", group: "Settings", keys: [] },
    { id: "tour", label: "Getting started", group: "View", keys: [] },
    { id: "history", label: "This chat, by day", group: "View", keys: [] },
    {
      id: "sidebar",
      label: "Show or hide chats",
      group: "View",
      keys: ["⌘", "B"],
    },
    { id: "theme", label: "Switch light and dark", group: "View", keys: ["D"] },
    ...PROMPTS.map((scenario) => ({
      id: `prompt:${scenario.id}`,
      label: scenario.title,
      group: "Ask",
      keys: scenario.command ? [`/${scenario.command}`] : [],
    })),
  ];

  return (
    <CommandPalette
      className="max-w-none"
      commands={commands}
      query={query}
      activeId={active}
      onQueryChange={setQuery}
      onActiveChange={setActive}
      onRun={(id) => {
        closeOverlay();
        if (id.startsWith("prompt:")) {
          const scenario = PROMPTS.find((entry) => `prompt:${entry.id}` === id);
          if (scenario) aui.thread().append(scenario.prompt);
          return;
        }
        actions[id]?.();
      }}
    />
  );
}

function Prompts() {
  const aui = useAui();
  const [query, setQuery] = useState("");
  const [selected, setSelected] = useState(PROMPTS[0]?.id ?? "");
  const prompts = useMemo(
    () =>
      PROMPTS.map((scenario) => ({
        id: scenario.id,
        name: scenario.title,
        body: scenario.prompt,
        variables: [] as string[],
      })),
    [],
  );
  const list = useRef<HTMLDivElement>(null);
  useEffect(() => {
    list.current
      ?.querySelector('[role="option"][aria-selected="true"]')
      ?.scrollIntoView({ block: "nearest" });
  }, [selected]);
  return (
    <div ref={list}>
      <PromptLibrary
        className="max-w-none [&_[role=listbox]]:max-h-[min(22rem,50vh)] [&_[role=listbox]]:overflow-y-auto"
        prompts={prompts}
        query={query}
        selectedId={selected}
        onQueryChange={setQuery}
        onSelect={setSelected}
        onInsert={(id) => {
          const scenario = PROMPTS.find((entry) => entry.id === id);
          if (!scenario) return;
          aui.composer().setText(scenario.prompt);
          closeOverlay();
          requestAnimationFrame(() =>
            document
              .querySelector<HTMLElement>("[data-composer-input]")
              ?.focus(),
          );
        }}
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
  const byModel = MODELS.map((entry) => {
    const mine = entries.filter((item) => item.model === entry.id);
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
  }).filter((line) => line.used > 0);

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
        limit={Number.parseInt(findModel(model).context, 10) * 1000}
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

/** Every setting, in tabs; the nav user and the palette open it on a tab. */
function Settings() {
  const tab = useStore(settingsTab);
  const tabs = useRef<HTMLDivElement>(null);
  return (
    <div className="flex flex-col gap-3">
      <div
        ref={tabs}
        role="tablist"
        aria-label="Settings"
        className={cn(field, "flex gap-0.5 rounded-full p-0.5")}
        onKeyDown={(event) => {
          if (event.key !== "ArrowRight" && event.key !== "ArrowLeft") return;
          event.preventDefault();
          const at = SETTINGS_TABS.findIndex((entry) => entry.key === tab);
          const step = event.key === "ArrowRight" ? 1 : -1;
          const next =
            SETTINGS_TABS[
              (at + step + SETTINGS_TABS.length) % SETTINGS_TABS.length
            ]!;
          settingsTab.set(next.key);
          tabs.current
            ?.querySelector<HTMLElement>(`#settings-tab-${next.key}`)
            ?.focus();
        }}
      >
        {SETTINGS_TABS.map((entry) => (
          <button
            key={entry.key}
            id={`settings-tab-${entry.key}`}
            type="button"
            role="tab"
            aria-selected={tab === entry.key}
            aria-controls="settings-tab-panel"
            tabIndex={tab === entry.key ? 0 : -1}
            onClick={() => settingsTab.set(entry.key)}
            className={cn(
              "focus-visible:ring-foreground/20 flex-1 rounded-full py-1 text-xs font-medium transition-[background-color,color] duration-150 outline-none focus-visible:ring-1",
              tab === entry.key
                ? "bg-background text-foreground/90"
                : "text-muted-foreground hover:text-foreground/70",
            )}
          >
            {entry.label}
          </button>
        ))}
      </div>
      <div
        id="settings-tab-panel"
        role="tabpanel"
        aria-labelledby={`settings-tab-${tab}`}
      >
        {tab === "general" && <General />}
        {tab === "model" && <ModelSettings />}
        {tab === "usage" && <Usage />}
        {tab === "connectors" && <Connectors />}
      </div>
    </div>
  );
}

function General() {
  const current = useSettings();
  return (
    <SettingsPanel
      className="max-w-none [&>div:first-child]:hidden"
      model={findModel(current.model).name}
      models={MODELS.map((entry) => entry.name)}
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

function ModelSettings() {
  const current = useSettings();
  const lastReasoning = useAuiState((s) => {
    const last = s.thread.messages.findLast(
      (message) => message.role === "assistant",
    );
    const usage = last?.metadata.custom?.["usage"] as
      | { reasoning?: number }
      | undefined;
    return usage?.reasoning ?? 0;
  });
  const model = findModel(current.model);
  return (
    <div className="flex flex-col gap-3">
      <ModelPicker
        className="max-w-none"
        models={MODELS.map((entry) => ({
          id: entry.id,
          name: entry.name,
          family: entry.family,
          context: entry.context,
          price: entry.price,
          capabilities: entry.capabilities,
        }))}
        selectedId={current.model}
        onSelect={(id) => updateSettings({ model: id })}
      />
      {model.reasoning && (
        <ReasoningEffort
          className="max-w-none"
          levels={EFFORTS}
          selectedKey={current.effort}
          spent={lastReasoning}
          onSelect={(key) => {
            if (isEffort(key)) updateSettings({ effort: key });
          }}
        />
      )}
    </div>
  );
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

/* Share, search, history -------------------------------------------- */

function Share() {
  const title = useAuiState(
    (s) =>
      s.threads.threadItems.find((item) => item.id === s.threads.mainThreadId)
        ?.title ?? "",
  );
  const transcript = useAuiState((s) =>
    s.thread.messages
      .map(
        (message) =>
          `${message.id}\t${message.role}\t${textOf(message.content)}`,
      )
      .join("\n"),
  );
  const [copied, setCopied] = useState(false);
  const turns = transcript.split("\n").flatMap((line) => {
    const [id = "", role = "", text = ""] = line.split("\t");
    return text && (role === "user" || role === "assistant")
      ? [{ id, role: role as "user" | "assistant", text }]
      : [];
  });
  const plain = turns
    .map(
      (turn) => `${turn.role === "user" ? "You" : "Assistant"}: ${turn.text}`,
    )
    .join("\n\n");

  return (
    <div className="flex flex-col gap-3">
      <p className="text-muted-foreground text-[13px]">
        This is how the chat reads to someone you send it to.
      </p>
      <SharedConversation
        className="max-w-none"
        title={title || "New chat"}
        sharedBy="You"
        sharedAt={new Date().toLocaleDateString(undefined, {
          month: "short",
          day: "numeric",
        })}
        turns={turns}
        onContinue={closeOverlay}
      />
      <div className="flex justify-end">
        <button
          type="button"
          className={primaryButton}
          onClick={() =>
            void navigator.clipboard
              .writeText(`${title || "Chat"}\n\n${plain}`)
              .then(
                () => setCopied(true),
                () => {},
              )
          }
        >
          {copied ? "Copied" : "Copy transcript"}
        </button>
      </div>
    </div>
  );
}

function SearchChats() {
  const aui = useAui();
  const chats = useChats();
  const previews = usePreviews();
  const [query, setQuery] = useState("");
  const [active, setActive] = useState(chats[0]?.id ?? "");
  const startOfToday = new Date().setHours(0, 0, 0, 0);
  return (
    <ThreadSearch
      className="max-w-none"
      threads={chats.map((chat) => ({
        id: chat.id,
        title: chat.title,
        group:
          chat.at !== undefined && chat.at >= startOfToday
            ? "Today"
            : "Earlier",
        preview: previews[chat.id] ?? chat.preview,
      }))}
      query={query}
      activeId={active}
      onQueryChange={setQuery}
      onActiveChange={setActive}
      onSelect={(id) => {
        aui.threads().switchToThread(id);
        closeOverlay();
      }}
    />
  );
}

/** The chat by day, or replayed a message at a time at reading pace. */
function History() {
  const [view, setView] = useState<"By day" | "Replay">("By day");
  const rows = useAuiState((s) =>
    s.thread.messages
      .map((message) =>
        [
          message.id,
          message.role,
          message.createdAt.toISOString(),
          textOf(message.content).slice(0, 160),
        ].join("\t"),
      )
      .join("\n"),
  );
  const today = new Date().toDateString();
  const messages = rows.split("\n").flatMap((line) => {
    const [id = "", role = "", at = "", text = ""] = line.split("\t");
    if (!text || (role !== "user" && role !== "assistant")) return [];
    const date = new Date(at);
    return [
      {
        id,
        role: role as "user" | "assistant",
        text,
        day:
          date.toDateString() === today
            ? "Today"
            : date.toLocaleDateString(undefined, {
                weekday: "long",
                month: "short",
                day: "numeric",
              }),
        time: date.toLocaleTimeString(undefined, {
          hour: "numeric",
          minute: "2-digit",
        }),
      },
    ];
  });
  return (
    <div className="flex flex-col gap-3">
      <div className="flex gap-1" role="tablist" aria-label="View">
        {(["By day", "Replay"] as const).map((label) => (
          <button
            key={label}
            type="button"
            role="tab"
            aria-selected={view === label}
            onClick={() => setView(label)}
            className={cn(
              "rounded-full px-3 py-1 text-xs font-medium transition-colors",
              view === label
                ? field
                : "text-muted-foreground hover:bg-foreground/[0.04]",
            )}
          >
            {label}
          </button>
        ))}
      </div>
      {view === "By day" ? (
        <DaySeparator className="max-w-none" messages={messages} />
      ) : (
        <ScrollAnchor
          key={messages.length}
          className="max-w-none"
          messages={messages.map(({ role, text }) => ({ role, text }))}
        />
      )}
    </div>
  );
}
