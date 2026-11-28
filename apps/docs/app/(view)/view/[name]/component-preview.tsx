"use client";

import { Components } from "@/registry/__components__";
import { SampleRuntimeProvider } from "@/registry/examples/lib/sample-runtime-provider";
import { DemoStage } from "@/registry/examples/lib/demo-stage";
import { TooltipProvider } from "@/components/ui/tooltip";
import { cn } from "@/lib/utils";

export function ComponentPreview({
  name,
  replay,
  wide,
  runtime,
}: {
  name: string;
  replay: boolean;
  wide: boolean;
  runtime: boolean;
}) {
  const Component = Components[name];
  if (!Component) return null;

  return (
    <TooltipProvider>
      <div className={cn("h-full w-full", !wide && "p-6")}>
        <DemoStage replay={replay}>
          {runtime ? (
            <SampleRuntimeProvider>
              <div className="w-full max-w-2xl">
                <Component />
              </div>
            </SampleRuntimeProvider>
          ) : (
            <Component />
          )}
        </DemoStage>
      </div>
    </TooltipProvider>
  );
}
