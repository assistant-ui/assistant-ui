"use client";

import { ContextDisplay } from "@/components/assistant-ui/elements/context-display.radix";

const CONTEXT_WINDOW = 200_000;

export function ContextDisplayDemo() {
  return (
    <div className="flex flex-wrap items-center justify-center gap-10">
      <ContextDisplay.Ring
        modelContextWindow={CONTEXT_WINDOW}
        usage={{
          totalTokens: 48_200,
          inputTokens: 41_000,
          outputTokens: 7_200,
        }}
      />
      <ContextDisplay.Bar
        modelContextWindow={CONTEXT_WINDOW}
        usage={{
          totalTokens: 141_500,
          inputTokens: 128_300,
          outputTokens: 13_200,
        }}
      />
      <ContextDisplay.Text
        modelContextWindow={CONTEXT_WINDOW}
        usage={{
          totalTokens: 186_900,
          inputTokens: 170_400,
          outputTokens: 16_500,
        }}
      />
    </div>
  );
}
