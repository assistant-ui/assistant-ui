"use client";

import { ArchiveIcon, Trash2Icon, XIcon } from "lucide-react";
import { TooltipIconButton } from "@/components/assistant-ui/elements/tooltip-icon-button";
import { DemoSurface } from "@/components/demo/elements/aui/surface";

export function TooltipIconButtonDestructiveDemo() {
  return (
    <DemoSurface>
      <div className="flex items-center gap-3">
        <TooltipIconButton tooltip="Delete thread" variant="destructive">
          <Trash2Icon />
        </TooltipIconButton>
        <TooltipIconButton tooltip="Archive thread" variant="destructive">
          <ArchiveIcon />
        </TooltipIconButton>
        <TooltipIconButton tooltip="Remove file" variant="destructive">
          <XIcon />
        </TooltipIconButton>
      </div>
    </DemoSurface>
  );
}
