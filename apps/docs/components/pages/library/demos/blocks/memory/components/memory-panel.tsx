"use client";

import { XIcon } from "lucide-react";
import { MemoryChips } from "@/components/assistant-ui/elements/memory-chips";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { forgetAll, forgetMemories, useMemories } from "../lib/memory-store";

export const MEMORY_PANEL_ID = "memory-panel";

export function MemoryPanel({ onClose }: { onClose: () => void }) {
  const { memories, fresh } = useMemories();

  return (
    <aside
      id={MEMORY_PANEL_ID}
      aria-label="Memory"
      className="bg-background absolute inset-0 z-20 flex flex-col md:static md:w-80 md:shrink-0 md:border-l"
    >
      <div className="flex h-12 shrink-0 items-center justify-between px-4">
        <h2 className="text-sm font-medium">Memory</h2>
        <Button
          variant="ghost"
          size="icon-sm"
          aria-label="Close memory"
          onClick={onClose}
          className="text-muted-foreground"
        >
          <XIcon />
        </Button>
      </div>
      <div className="flex min-h-0 flex-1 flex-col gap-4 overflow-y-auto px-4 pb-4">
        <p className="text-muted-foreground text-sm">
          What the assistant knows about you. It reads this in every chat, and
          saves to it as you talk.
        </p>
        {memories.length > 0 ? (
          <MemoryChips
            chips={memories.map((memory) => ({
              ...memory,
              change: fresh.has(memory.id) ? "added" : "existing",
            }))}
            onForget={(id) => forgetMemories([id])}
          />
        ) : (
          <p className="text-muted-foreground/70 text-sm">
            Nothing saved yet. Tell it about yourself, then start a new chat.
          </p>
        )}
      </div>
      <div className={cn("shrink-0 p-3", memories.length === 0 && "hidden")}>
        <Button
          variant="ghost"
          size="sm"
          onClick={forgetAll}
          className="text-muted-foreground w-full"
        >
          Forget everything
        </Button>
      </div>
    </aside>
  );
}
