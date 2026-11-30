"use client";

import { useAui, useAuiState } from "@assistant-ui/react";
import { useTheme } from "next-themes";
import { useState } from "react";
import {
  CommandPalette,
  type PaletteCommand,
} from "@/components/assistant-ui/elements/command-palette";
import { DaySeparator } from "@/components/assistant-ui/elements/day-separator";
import { ScrollAnchor } from "@/components/assistant-ui/elements/scroll-anchor";
import { SharedConversation } from "@/components/assistant-ui/elements/shared-conversation";
import { field } from "@/components/assistant-ui/elements/surfaces";
import { ThreadSearch } from "@/components/assistant-ui/elements/thread-search";
import { COMMANDS } from "@/registry/blocks/commands-page/lib/commands";
import { usePreviews } from "../../lib/activity";
import { CORE_SCENARIOS } from "../../lib/scripted/core";
import { FAMILIES } from "../../lib/tools";
import { cn } from "@/lib/utils";
import {
  closeOverlay,
  findOpen,
  openDev,
  openOverlay,
  openPage,
  openSettings,
  showChat,
  useOverlay,
} from "./overlays";
import { DevPanel } from "./dev-panel";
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
export const PROMPTS = [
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
      <Sheet open={open === "voice"} onOpenChange={change} title="Voice" bare>
        {open === "voice" && <VoiceMode onEnd={closeOverlay} />}
      </Sheet>
      <Sheet
        open={open === "dev"}
        onOpenChange={change}
        title="Dev"
        className="max-w-3xl"
      >
        <DevPanel />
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

/** Commands that leave a page or panel open; every other one acts on the chat, so it comes back. */
const STAY_ON_PAGE = new Set([
  "search-chats",
  "models",
  "settings",
  "usage",
  "marketplace",
  "dev",
  "palette",
  "tour",
  "sidebar",
  "theme",
]);

/** Runs a command from the commands list, or a `prompt:<id>` scenario, by id. */
export function useRunCommand(onToggleSidebar: () => void) {
  const aui = useAui();
  const { resolvedTheme, setTheme } = useTheme();
  const actions: Record<string, () => void> = {
    "new-chat": () => aui.threads().switchToNewThread(),
    "search-chats": () => openOverlay("search"),
    find: () => findOpen.set(true),
    prompts: () => openPage("prompts"),
    voice: () => openOverlay("voice"),
    share: () => openOverlay("share"),
    models: () => openSettings("model"),
    settings: () => openSettings("general"),
    usage: () => openSettings("usage"),
    marketplace: () => openPage("marketplace"),
    tools: () => openPage("tools"),
    memories: () => openPage("memories"),
    dev: () => openDev(),
    palette: () => openOverlay("palette"),
    commands: () => openPage("commands"),
    profile: () => openPage("profile"),
    images: () => openPage("images"),
    tour: () => openPage("getting-started"),
    history: () => openOverlay("history"),
    sidebar: onToggleSidebar,
    theme: () => setTheme(resolvedTheme === "dark" ? "light" : "dark"),
  };
  return (id: string) => {
    closeOverlay();
    if (!STAY_ON_PAGE.has(id)) showChat();
    if (id.startsWith("prompt:")) {
      const scenario = PROMPTS.find((entry) => `prompt:${entry.id}` === id);
      if (scenario) aui.thread().append(scenario.prompt);
      return;
    }
    actions[id]?.();
  };
}

function Palette({ onToggleSidebar }: { onToggleSidebar: () => void }) {
  const run = useRunCommand(onToggleSidebar);
  const [query, setQuery] = useState("");
  const [active, setActive] = useState("new-chat");
  const commands: PaletteCommand[] = [
    ...COMMANDS.filter((command) => command.id !== "palette").map(
      ({ id, label, group, keys }) => ({ id, label, group, keys: [...keys] }),
    ),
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
      onRun={run}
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
        showChat();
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
