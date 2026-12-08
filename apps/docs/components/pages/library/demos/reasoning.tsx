"use client";

import {
  ReasoningContent,
  ReasoningRoot,
  ReasoningText,
  ReasoningTrigger,
} from "@/components/assistant-ui/elements/reasoning";

export function ReasoningDemo() {
  return (
    <div className="w-full max-w-md text-sm">
      <ReasoningRoot defaultOpen>
        <ReasoningTrigger duration={6} />
        <ReasoningContent>
          <ReasoningText>
            <p>
              The type check went from 12s to 41s after the upgrade. Project
              references now check every package on each run, so incremental
              builds should fix it.
            </p>
          </ReasoningText>
        </ReasoningContent>
      </ReasoningRoot>
      <p>
        Set <code>incremental: true</code> in the root tsconfig and the type
        check drops back to about 12 seconds.
      </p>
    </div>
  );
}
