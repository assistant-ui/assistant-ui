"use client";

import { defineToolkit } from "@assistant-ui/react";
import { BrainIcon } from "lucide-react";
import { z } from "zod";
import {
  MemoryChips,
  type MemoryChip,
} from "@/components/assistant-ui/elements/memory-chips";
import { field, mono } from "@/components/assistant-ui/elements/surfaces";
import { cn } from "@/lib/utils";
import {
  forgetMemories,
  saveMemories,
  useMemories,
  type Memory,
  type SavedMemory,
} from "../lib/memory-store";

const saveParameters = z.object({
  memories: z
    .array(
      z.object({
        text: z
          .string()
          .describe(
            "One durable fact about the user, short and in the third person, e.g. 'Is vegetarian'.",
          ),
        replaces: z
          .string()
          .optional()
          .describe(
            "The id of a saved memory this fact corrects or replaces. Leave out for a new fact.",
          ),
      }),
    )
    .min(1),
});

const forgetParameters = z.object({
  ids: z.array(z.string()).min(1).describe("Ids of saved memories to forget."),
});

export const toolkit = defineToolkit({
  save_memory: {
    type: "frontend",
    display: "standalone",
    description:
      "Save facts about the user that will still matter in later chats: who they are, what they like, their plans and constraints.",
    parameters: saveParameters,
    execute: async ({ memories }) => ({ saved: saveMemories(memories) }),
    render: function SaveMemory({ args, result }) {
      const { memories } = useMemories();
      const kept = new Set(memories.map((memory) => memory.id));
      const chips: MemoryChip[] = result
        ? result.saved
            .filter((memory: SavedMemory) => kept.has(memory.id))
            .map((memory: SavedMemory) => ({ ...memory }))
        : (args.memories ?? []).flatMap(
            (memory: { text?: string } | undefined, index: number) =>
              memory?.text
                ? [{ id: String(index), text: memory.text, change: "added" }]
                : [],
          );
      if (chips.length === 0) return null;
      return (
        <MemoryChips
          className="my-3"
          chips={chips}
          {...(result ? { onForget: (id) => forgetMemories([id]) } : {})}
        />
      );
    },
  },
  forget_memory: {
    type: "frontend",
    display: "standalone",
    description:
      "Forget saved memories the user asks you to drop, or that are no longer true.",
    parameters: forgetParameters,
    execute: async ({ ids }) => ({ forgotten: forgetMemories(ids) }),
    render: function ForgetMemory({ result }) {
      const forgotten: Memory[] = result?.forgotten ?? [];
      if (forgotten.length === 0) return null;
      return (
        <div className="my-3 flex w-full max-w-sm flex-col gap-2">
          <div className="flex items-center gap-1.5">
            <BrainIcon className="text-muted-foreground size-3.5" />
            <span className={cn(mono, "text-muted-foreground")}>
              forgot {forgotten.length}
            </span>
          </div>
          <div className="flex flex-wrap gap-1.5">
            {forgotten.map((memory) => (
              <span
                key={memory.id}
                className={cn(
                  field,
                  "text-muted-foreground rounded-full px-2.5 py-1 text-xs line-through",
                )}
              >
                {memory.text}
              </span>
            ))}
          </div>
        </div>
      );
    },
  },
});

export function memoryInstructions(memories: readonly Memory[]) {
  if (memories.length === 0) return "Nothing is saved about the user yet.";
  return [
    "Saved memories about the user, as id: fact:",
    ...memories.map((memory) => `- ${memory.id}: ${memory.text}`),
  ].join("\n");
}
