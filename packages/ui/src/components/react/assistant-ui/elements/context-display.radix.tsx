"use client";

import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/radix/tooltip";
import * as Shared from "./context-display.shared";
import type { FC } from "react";

export type { TokenUsage } from "../utils/context-usage";
export type {
  ContextDisplayRootProps,
  PresetProps,
} from "./context-display.shared";

export function ContextDisplayRoot({
  children,
  ...props
}: Shared.ContextDisplayRootProps) {
  return (
    <Shared.ContextDisplayRoot {...props}>
      <TooltipProvider>
        <Tooltip>{children}</Tooltip>
      </TooltipProvider>
    </Shared.ContextDisplayRoot>
  );
}
export function ContextDisplayTrigger(props: React.ComponentProps<"button">) {
  return <TooltipTrigger asChild>{Shared.triggerButton(props)}</TooltipTrigger>;
}
export function ContextDisplayContent(props: Shared.ContentProps) {
  return (
    <Shared.ContextDisplayContent {...props} TooltipContent={TooltipContent} />
  );
}
const parts = {
  Root: ContextDisplayRoot,
  Trigger: ContextDisplayTrigger,
  Content: ContextDisplayContent,
};
export const ContextDisplayRing: FC<Shared.PresetProps> = (props) => (
  <Shared.ContextDisplayPreset {...props} parts={parts} variant="ring" />
);
export const ContextDisplayBar: FC<Shared.PresetProps> = (props) => (
  <Shared.ContextDisplayPreset {...props} parts={parts} variant="bar" />
);
export const ContextDisplayText: FC<Shared.PresetProps> = (props) => (
  <Shared.ContextDisplayPreset {...props} parts={parts} variant="text" />
);

export const ContextDisplay = {
  ...parts,
  Ring: ContextDisplayRing,
  Bar: ContextDisplayBar,
  Text: ContextDisplayText,
};
