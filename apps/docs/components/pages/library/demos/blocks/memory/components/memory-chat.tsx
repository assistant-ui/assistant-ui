"use client";

import { AssistantChatTransport, useChatRuntime } from "@assistant-ui/ai-sdk";
import {
  AssistantRuntimeProvider,
  AuiConfig,
  type FeedbackAdapter,
  Suggestions,
  ThreadListPrimitive,
  Tools,
  useAssistantInstructions,
} from "@assistant-ui/react";
import { lastAssistantMessageIsCompleteWithToolCalls } from "ai";
import { BrainIcon, SquarePenIcon } from "lucide-react";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { useIsMobile } from "@/hooks/use-mobile";
import data from "../app/memory/data.json";
import { useMemories } from "../lib/memory-store";
import { MEMORY_PANEL_ID, MemoryPanel } from "./memory-panel";
import { MemoryThread } from "./memory-thread";
import { memoryInstructions, toolkit } from "./memory-tools";

const transport = new AssistantChatTransport({
  api: "/blocks/demos/memory/api/chat",
});

const config = AuiConfig({
  tools: Tools({ toolkit }),
  suggestions: Suggestions(data.suggestions),
});

/** Ratings from the reply actions. Send them to your analytics here. */
const feedback: FeedbackAdapter = { submit: () => {} };

export function MemoryChat() {
  const runtime = useChatRuntime({
    transport,
    adapters: { feedback },
    sendAutomaticallyWhen: lastAssistantMessageIsCompleteWithToolCalls,
  });
  const isMobile = useIsMobile();
  const [open, setOpen] = useState<boolean | null>(null);
  const panelOpen = open ?? !isMobile;

  return (
    <AssistantRuntimeProvider runtime={runtime} config={config}>
      <MemoryInstructions />
      <div className="relative flex h-full">
        <div className="flex min-w-0 flex-1 flex-col">
          <Header
            panelOpen={panelOpen}
            onTogglePanel={() => setOpen(!panelOpen)}
          />
          <div className="min-h-0 flex-1">
            <MemoryThread />
          </div>
        </div>
        {panelOpen && <MemoryPanel onClose={() => setOpen(false)} />}
      </div>
    </AssistantRuntimeProvider>
  );
}

function MemoryInstructions() {
  const { memories } = useMemories();
  useAssistantInstructions(memoryInstructions(memories));
  return null;
}

function Header({
  panelOpen,
  onTogglePanel,
}: {
  panelOpen: boolean;
  onTogglePanel: () => void;
}) {
  const { memories } = useMemories();

  return (
    <header className="flex h-12 shrink-0 items-center justify-between gap-2 px-3">
      <ThreadListPrimitive.New asChild>
        <Button variant="ghost" size="sm" className="text-muted-foreground">
          <SquarePenIcon />
          New chat
        </Button>
      </ThreadListPrimitive.New>
      <Button
        variant="ghost"
        size="sm"
        aria-expanded={panelOpen}
        aria-controls={MEMORY_PANEL_ID}
        onClick={onTogglePanel}
        className="text-muted-foreground"
      >
        <BrainIcon />
        Memory
        <span className="text-muted-foreground/70 tabular-nums">
          {memories.length}
        </span>
      </Button>
    </header>
  );
}
