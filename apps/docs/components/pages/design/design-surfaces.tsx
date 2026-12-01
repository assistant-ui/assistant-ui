import type { ComponentProps } from "react";
import { ghostButton } from "@/components/assistant-ui/elements/surfaces";
import { Kbd, KbdGroup } from "@/components/ui/kbd";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import { cn } from "@/lib/utils";

export * from "@/components/assistant-ui/elements/surfaces";

export const siteOutlineButton =
  "flex items-center justify-center rounded-full border border-border text-foreground outline-hidden transition-[background-color,scale] duration-150 hover:bg-foreground/[0.04] active:scale-[0.96] focus-visible:ring-1 focus-visible:ring-foreground/20 motion-reduce:transition-none dark:hover:bg-foreground/[0.06]";

export const siteMutedButton =
  "flex items-center justify-center rounded-full bg-foreground/[0.06] text-foreground outline-hidden transition-[background-color,scale] duration-150 hover:bg-foreground/[0.09] active:scale-[0.96] focus-visible:ring-1 focus-visible:ring-foreground/20 motion-reduce:transition-none forced-colors:border dark:bg-foreground/[0.09] dark:hover:bg-foreground/[0.12]";

export function SiteShortcutButton({
  tooltip,
  shortcut,
  side = "bottom",
  className,
  children,
  ...rest
}: ComponentProps<"button"> & {
  tooltip: string;
  shortcut?: string[];
  side?: "top" | "bottom" | "left" | "right";
}) {
  return (
    <Tooltip>
      <TooltipTrigger
        render={
          <button
            type="button"
            aria-label={tooltip}
            className={cn(ghostButton, "size-8", className)}
            {...rest}
          />
        }
      >
        {children}
      </TooltipTrigger>
      <TooltipContent side={side}>
        {tooltip}
        {shortcut ? (
          <KbdGroup>
            {shortcut.map((key) => (
              <Kbd key={key}>{key}</Kbd>
            ))}
          </KbdGroup>
        ) : null}
      </TooltipContent>
    </Tooltip>
  );
}
