"use client";

import {
  type ToolCallMessagePartProps,
  useAssistantInstructions,
} from "@assistant-ui/react";
import { useMemo, type ReactNode } from "react";
import { TraceLine } from "@/components/shared/trace-line";
import { forgetMemory, useMemories } from "@/lib/memory-store";
import { buildMemoryInstruction } from "@/lib/memory-instruction";

type RememberArgs = {
  text: string;
};

type RememberResult = {
  id: string;
  text: string;
  change: "added" | "existing";
};

type RememberToolUIProps = Pick<
  ToolCallMessagePartProps<RememberArgs, RememberResult>,
  "result" | "status"
> & {
  onForget?: (id: string) => void;
};

export function MemoryInstructions(): null {
  const memories = useMemories();
  const instruction = useMemo(
    () => buildMemoryInstruction(memories.map((memory) => memory.text)),
    [memories],
  );

  useAssistantInstructions({
    instruction,
    disabled: memories.length === 0,
  });

  return null;
}

export function RememberToolUI({
  result,
  status,
  onForget = forgetMemory,
}: RememberToolUIProps): ReactNode {
  if (status?.type === "running") {
    return <TraceLine live label="saving" detail="to memory" />;
  }

  if (!result) return null;

  return (
    <div className="flex items-baseline gap-3">
      <TraceLine live={false} label="remembered" detail={result.text} />
      <button
        type="button"
        aria-label={`Forget "${result.text}"`}
        onClick={() => onForget(result.id)}
        className="decoration-foreground/20 hover:text-foreground hover:decoration-foreground/60 text-muted-foreground shrink-0 font-mono text-[12px] underline underline-offset-[3px] transition-colors"
      >
        forget
      </button>
    </div>
  );
}
