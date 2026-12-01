"use client";

import { DemoStage } from "@/components/demo/elements/demo-stage";
import { SampleFramedContext } from "@/components/pages/docs/samples/sample-frame";
import { LibraryDemo } from "@/components/pages/library/library-demo";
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
  return (
    <TooltipProvider>
      <div className={cn("h-full w-full", !wide && "p-6")}>
        <DemoStage replay={replay}>
          <SampleFramedContext value={true}>
            <LibraryDemo demo={name} />
          </SampleFramedContext>
        </DemoStage>
      </div>
    </TooltipProvider>
  );
}
