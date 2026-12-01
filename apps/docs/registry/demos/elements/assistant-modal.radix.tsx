"use client";

import { AssistantModal } from "@/components/assistant-ui/elements/assistant-modal.aui.radix";
import { SampleRuntimeProvider } from "@/components/pages/docs/samples/sample-runtime-provider";

export function AssistantModalDemo() {
  return (
    <SampleRuntimeProvider>
      <div className="text-muted-foreground flex h-full w-full items-center justify-center text-sm">
        Open the assistant from the button in the corner.
      </div>
      <AssistantModal />
    </SampleRuntimeProvider>
  );
}
