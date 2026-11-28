"use client";

import { Components } from "@/registry/__components__";
import { DemoStage } from "@/registry/examples/lib/demo-stage";
import { TooltipProvider } from "@/components/ui/tooltip";
import { cn } from "@/lib/utils";

export function ComponentPreview({
  name,
  replay,
  wide,
}: {
  name: string;
  replay: boolean;
  wide: boolean;
}) {
  const Component = Components[name];
  if (!Component) return null;

  return (
    <TooltipProvider>
      <div className={cn("h-full w-full", !wide && "p-6")}>
        <DemoStage replay={replay}>
          <Component />
        </DemoStage>
      </div>
    </TooltipProvider>
  );
}
