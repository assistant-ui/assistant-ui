"use client";

import { Thread } from "@/components/assistant-ui/elements/thread.aui";
import { SampleRuntimeProvider } from "@/registry/examples/lib/sample-runtime-provider";
import { DemoSurface } from "@/registry/examples/lib/surface";

export function AuiThreadDemo() {
  return (
    <SampleRuntimeProvider>
      <DemoSurface className="bg-muted/40">
        <div className="h-full w-full">
          <Thread />
        </div>
      </DemoSurface>
    </SampleRuntimeProvider>
  );
}
