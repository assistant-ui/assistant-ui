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
              The user wants to know why the build got slower after the upgrade.
              The timing log shows the type check step went from 12s to 41s.
            </p>
            <p>
              The new version enables project references, so every package is
              checked again on each run. Turning on incremental builds should
              bring it back down.
            </p>
          </ReasoningText>
        </ReasoningContent>
      </ReasoningRoot>
      <p>
        The slowdown comes from the type check. Set{" "}
        <code>incremental: true</code> in the root tsconfig and the step drops
        back to about 12 seconds.
      </p>
    </div>
  );
}
