"use client";

import { CopyIcon, RefreshCwIcon } from "lucide-react";
import { Button } from "@/registry/ui/base/button";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/registry/ui/base/tooltip";

const frame = "flex flex-wrap items-center justify-center gap-4 p-10";

export function TooltipDemo() {
  return (
    <div className={frame}>
      <Tooltip>
        <TooltipTrigger render={<Button variant="outline">Hover me</Button>} />
        <TooltipContent>Copy message</TooltipContent>
      </Tooltip>
    </div>
  );
}

export function TooltipIconDemo() {
  return (
    <div className={frame}>
      <Tooltip>
        <TooltipTrigger
          render={
            <Button size="icon" variant="ghost" aria-label="Copy message">
              <CopyIcon className="size-4" />
            </Button>
          }
        />
        <TooltipContent>Copy message</TooltipContent>
      </Tooltip>
      <Tooltip>
        <TooltipTrigger
          render={
            <Button size="icon" variant="ghost" aria-label="Regenerate">
              <RefreshCwIcon className="size-4" />
            </Button>
          }
        />
        <TooltipContent>Regenerate</TooltipContent>
      </Tooltip>
    </div>
  );
}
