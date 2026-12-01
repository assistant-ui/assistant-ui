"use client";

import { CopyIcon, RefreshCwIcon } from "lucide-react";
import { Button } from "@/registry/ui/radix/button";
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/registry/ui/radix/tooltip";

const frame = "flex flex-wrap items-center justify-center gap-4 p-10";

export function TooltipDemo() {
  return (
    <div className={frame}>
      <TooltipProvider>
        <Tooltip>
          <TooltipTrigger asChild>
            <Button variant="outline">Hover me</Button>
          </TooltipTrigger>
          <TooltipContent>Copy message</TooltipContent>
        </Tooltip>
      </TooltipProvider>
    </div>
  );
}

export function TooltipIconDemo() {
  return (
    <div className={frame}>
      <TooltipProvider>
        <Tooltip>
          <TooltipTrigger asChild>
            <Button size="icon" variant="ghost" aria-label="Copy message">
              <CopyIcon className="size-4" />
            </Button>
          </TooltipTrigger>
          <TooltipContent>Copy message</TooltipContent>
        </Tooltip>
        <Tooltip>
          <TooltipTrigger asChild>
            <Button size="icon" variant="ghost" aria-label="Regenerate">
              <RefreshCwIcon className="size-4" />
            </Button>
          </TooltipTrigger>
          <TooltipContent>Regenerate</TooltipContent>
        </Tooltip>
      </TooltipProvider>
    </div>
  );
}
