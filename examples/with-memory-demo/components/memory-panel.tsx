"use client";

import { MemoryChips } from "@/components/assistant-ui/elements/memory-chips";
import { forget, useDeleteFailed, useMemories } from "@/lib/memory";

export function MemoryPanel() {
  const memories = useMemories();
  const deleteFailed = useDeleteFailed();
  return (
    <section
      aria-label="What the assistant remembers"
      className="flex max-h-40 flex-col gap-2 overflow-y-auto border-t p-3 sm:max-h-[50%] sm:p-4"
    >
      <MemoryChips chips={memories} onForget={forget} />
      {deleteFailed && (
        <p role="alert">
          Could not remove the memory from this browser. Try again.
        </p>
      )}
      {memories.length === 0 && (
        <p className="text-muted-foreground text-xs">
          Nothing yet. Tell the assistant something about you.
        </p>
      )}
      <p className="text-muted-foreground text-xs">
        Demo memory, kept in this browser. supermemory is not called.
      </p>
    </section>
  );
}
