"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { CreateCanvas } from "./create-canvas";
import { CreateCodeDialog } from "./create-code-dialog";
import { CreatePanel } from "./create-panel";
import { useCreateShortcuts } from "./create-shortcuts";
import { useCreateState } from "./create-state";
import type { CreateItemGroup, CreateTemplate } from "./create-types";

const workbenchLayout =
  "grid min-w-0 gap-4 lg:h-full lg:min-h-0 lg:grid-cols-[16rem_minmax(0,1fr)] lg:grid-rows-[minmax(0,1fr)]";

const canvasHeight =
  "h-[calc(100svh-7rem)] min-h-[32rem] sm:h-[calc(100svh-4.5rem)] lg:h-full lg:min-h-0";

export function CreateWorkbenchFallback() {
  return (
    <div aria-hidden className={workbenchLayout}>
      <div className="h-[21rem] sm:h-[15rem] lg:h-full" />
      <div
        className={`${canvasHeight} border-foreground/10 rounded-xl border`}
      />
    </div>
  );
}

export function CreateWorkbench({
  templates,
  groups,
}: {
  templates: readonly CreateTemplate[];
  groups: readonly CreateItemGroup[];
}) {
  const state = useCreateState({ groups });
  const [navigateOpen, setNavigateOpen] = useState(false);

  useCreateShortcuts({
    navigate: () => setNavigateOpen(true),
    shuffle: state.shuffle,
    undo: state.undo,
    redo: state.redo,
    reset: state.reset,
  });

  return (
    <div className={workbenchLayout}>
      <div className="min-w-0 lg:h-full lg:min-h-0">
        <CreatePanel
          state={state}
          onNavigate={() => setNavigateOpen(true)}
          footer={
            <CreateCodeDialog
              theme={state.theme}
              templates={templates}
              trigger={
                <Button size="sm" className="w-full">
                  Get code
                </Button>
              }
            />
          }
        />
      </div>
      <div className={`min-w-0 ${canvasHeight}`}>
        <CreateCanvas
          state={state}
          navigateOpen={navigateOpen}
          onNavigateOpenChange={setNavigateOpen}
        />
      </div>
    </div>
  );
}
