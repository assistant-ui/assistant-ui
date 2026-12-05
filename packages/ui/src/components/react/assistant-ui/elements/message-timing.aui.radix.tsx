"use client";

import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/radix/tooltip";
import type { FC, ReactElement } from "react";
import * as Shared from "./message-timing.shared";

const primitives = {
  Tooltip,
  TooltipProvider,
  TooltipContent,
  renderTrigger: (button: ReactElement) => (
    <TooltipTrigger asChild>{button}</TooltipTrigger>
  ),
};

/**
 * Shows streaming stats (TTFT, total time, tok/s, chunks) as a badge with a
 * hover/focus tooltip. Renders nothing until the stream completes.
 *
 * Place it inside `ActionBarPrimitive.Root` in your `thread.tsx` so it
 * inherits the action bar's autohide behaviour:
 *
 * ```tsx
 * import { MessageTiming } from "@/components/assistant-ui/elements/message-timing.aui";
 *
 * <ActionBarPrimitive.Root >
 *   <ActionBarPrimitive.Copy />
 *   <ActionBarPrimitive.Reload />
 *   <MessageTiming />  // <-- add this
 * </ActionBarPrimitive.Root>
 * ```
 *
 * @param side - Side of the tooltip relative to the badge trigger.
 * @default "right"
 */
export const MessageTiming: FC<Shared.MessageTimingProps> = (props) => (
  <Shared.MessageTiming {...props} primitives={primitives} />
);
