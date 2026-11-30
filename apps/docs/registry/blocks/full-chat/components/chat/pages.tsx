"use client";

import { useAui, useAuiState } from "@assistant-ui/react";
import { useEffect, useState } from "react";
import { CommandsPage } from "@/registry/blocks/commands-page/components/commands/commands-page";
import {
  ImagesPage,
  type ChatImage,
} from "@/registry/blocks/images-page/components/images-page/images-page";
import { MemoriesPage } from "@/registry/blocks/memories-page/components/memories/memories-page";
import { PromptsPage } from "@/registry/blocks/prompts-page/components/prompts/prompts-page";
import { ToolsPage } from "@/registry/blocks/tools-page/components/tools-page/tools-page";
import toolCatalog from "@/registry/blocks/tools-page/lib/tool-catalog.json";
import { MarketplacePage } from "@/registry/blocks/marketplace-page/components/marketplace/marketplace";
import { ModelSettings } from "@/registry/blocks/models-page/components/models/model-settings";
import { Profile } from "@/registry/blocks/profile-page/components/profile/profile";
import { GeneralSettings } from "@/registry/blocks/settings-page/components/settings/general-settings";
import { Usage } from "@/registry/blocks/usage-page/components/usage/usage";
import { Welcome } from "@/registry/blocks/welcome-page/components/welcome/welcome";
import { cn } from "@/lib/utils";
import { savedImages } from "../../lib/saved-chats";
import { updateSettings, useSettings } from "../../lib/settings";
import { FAMILIES } from "../../lib/tools";
import { HiddenSidebarNav } from "./header";
import { showChat, type PageKey } from "./overlays";
import { PROMPTS, useRunCommand } from "./panels";

const WIDE_PAGES: readonly PageKey[] = [
  "marketplace",
  "profile",
  "images",
  "tools",
];

/** A page shown in place of the chat, from its own page block. */
export function Page({
  page,
  sidebarOpen,
  onToggleSidebar,
}: {
  page: PageKey;
  sidebarOpen: boolean;
  onToggleSidebar: () => void;
}) {
  return (
    <>
      <header className="flex h-12 shrink-0 items-center gap-1 px-3">
        {!sidebarOpen && <HiddenSidebarNav onToggleSidebar={onToggleSidebar} />}
      </header>
      <div
        key={page}
        className="flex min-h-0 flex-1 flex-col overflow-y-auto px-4"
      >
        <div
          className={cn(
            "mx-auto flex w-full flex-1 flex-col pt-4 pb-16",
            WIDE_PAGES.includes(page) ? "max-w-3xl" : "max-w-2xl",
          )}
        >
          {page === "getting-started" && <GettingStarted />}
          {page === "marketplace" && <MarketplacePage />}
          {page === "profile" && <Profile />}
          {page === "general" && <GeneralSettings />}
          {page === "model" && <ModelTab />}
          {page === "usage" && <UsageTab />}
          {page === "commands" && (
            <CommandsTab onToggleSidebar={onToggleSidebar} />
          )}
          {page === "prompts" && <PromptsTab />}
          {page === "memories" && <MemoriesTab />}
          {page === "images" && <ImagesTab />}
          {page === "tools" && <ToolsTab />}
        </div>
      </div>
    </>
  );
}

function GettingStarted() {
  const aui = useAui();
  return (
    <Welcome
      onStart={() => {
        aui.threads().switchToNewThread();
        showChat();
      }}
    />
  );
}

function UsageTab() {
  const mainThreadId = useAuiState((s) => s.threads.mainThreadId);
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
  return (
    <Usage
      mainThreadId={mainThreadId}
      chars={chars}
      tools={tools}
      files={files}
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

/** Puts text in the composer of the open chat and goes back to it. */
function useDraft() {
  const aui = useAui();
  return (text: string) => {
    aui.composer().setText(text);
    showChat();
    requestAnimationFrame(() =>
      document.querySelector<HTMLElement>("[data-composer-input]")?.focus(),
    );
  };
}

/** Opens a saved chat by the id it is saved under. */
function useOpenChat() {
  const aui = useAui();
  return (chatId: string) => {
    const item = aui
      .threads()
      .getState()
      .threadItems.find(
        (entry) => entry.remoteId === chatId || entry.id === chatId,
      );
    if (!item) return;
    aui.threads().switchToThread(item.id);
    showChat();
  };
}

const PROMPT_GROUPS = [
  { id: "everyday", label: "Everyday" },
  ...FAMILIES.map((family) => ({ id: family.id, label: family.label })),
];

const FAMILY_OF = new Map(
  FAMILIES.flatMap((family) =>
    family.scenarios.map((scenario) => [scenario.id, family.id] as const),
  ),
);

const PROMPT_ITEMS = PROMPTS.map(({ id, title, prompt, command }) => ({
  id,
  title,
  prompt,
  group: FAMILY_OF.get(id) ?? "everyday",
  ...(command ? { command } : {}),
}));

function CommandsTab({ onToggleSidebar }: { onToggleSidebar: () => void }) {
  return <CommandsPage onRun={useRunCommand(onToggleSidebar)} />;
}

function PromptsTab() {
  const draft = useDraft();
  return (
    <PromptsPage
      prompts={PROMPT_ITEMS}
      groups={PROMPT_GROUPS}
      onUse={(item) => draft(item.prompt)}
    />
  );
}

function MemoriesTab() {
  const { memory } = useSettings();
  const openChat = useOpenChat();
  return (
    <MemoriesPage
      enabled={memory}
      onEnabledChange={(on) => updateSettings({ memory: on })}
      onOpenChat={openChat}
    />
  );
}

function ImagesTab() {
  const aui = useAui();
  const openChat = useOpenChat();
  const [images, setImages] = useState<ChatImage[] | null>(null);
  useEffect(() => {
    let live = true;
    savedImages().then(
      (list) => live && setImages(list),
      () => live && setImages([]),
    );
    return () => {
      live = false;
    };
  }, []);
  if (!images) return null;
  return (
    <ImagesPage
      images={images}
      onOpenChat={openChat}
      onMake={(prompt) => {
        const text = `Make a picture: ${prompt}`;
        showChat();
        if (aui.thread().getState().messages.length === 0) {
          aui.thread().append(text);
          return;
        }
        const before = aui.threads().getState().mainThreadId;
        // switchToNewThread returns before the new chat becomes the main thread.
        const stop = aui.subscribe(() => {
          if (aui.threads().getState().mainThreadId === before) return;
          stop();
          aui.thread().append(text);
        });
        aui.threads().switchToNewThread();
      }}
    />
  );
}

function ToolsTab() {
  const draft = useDraft();
  return <ToolsPage families={toolCatalog.families} onTry={draft} />;
}
