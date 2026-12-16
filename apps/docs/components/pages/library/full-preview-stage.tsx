"use client";

import type { ComponentProps } from "react";
import { PreviewStage } from "@/components/pages/library/preview-stage";
import { TooltipProvider } from "@/components/ui/tooltip";

// Farm hydrates each client module an async page imports as an isolated
// island and renders the children of that module's exports on their own,
// wherever they are used. preview-stage.tsx exports MenuPopup, whose children
// need the menu around them, so pages import PreviewStage through this module.
export function FullPreviewStage(props: ComponentProps<typeof PreviewStage>) {
  return (
    <TooltipProvider>
      <PreviewStage {...props} />
    </TooltipProvider>
  );
}
