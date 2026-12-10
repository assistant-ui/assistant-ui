"use client";

import { SparklesIcon, Trash2Icon } from "lucide-react";
import { TooltipIconButton } from "@/components/assistant-ui/elements/tooltip-icon-button";
import type { LibraryStates } from "../states";
import { DEFAULT_STATE } from "./pick";

export const states: LibraryStates = [
  DEFAULT_STATE,
  {
    key: "disabled",
    label: "Disabled",
    note: "The second button is disabled, so it dims and ignores clicks.",
    Component: ({ variant }) => {
      const destructive = variant === "destructive";
      const Icon = destructive ? Trash2Icon : SparklesIcon;
      const props = destructive
        ? ({ tooltip: "Delete thread", variant: "destructive" } as const)
        : ({ tooltip: "Generate", variant: "outline" } as const);
      return (
        <div className="flex items-center gap-3">
          <TooltipIconButton {...props}>
            <Icon />
          </TooltipIconButton>
          <TooltipIconButton {...props} disabled>
            <Icon />
          </TooltipIconButton>
        </div>
      );
    },
  },
];
