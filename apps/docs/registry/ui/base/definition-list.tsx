import type { ComponentProps } from "react";
import { cn } from "@/lib/utils";

/**
 * A spec sheet on hairlines: one opens the list, one closes every row, and a
 * row pairs a mono term with quiet annotations above its details.
 */
export function DefinitionList({ className, ...props }: ComponentProps<"dl">) {
  return (
    <dl
      className={cn("border-border/60 w-full border-t", className)}
      {...props}
    />
  );
}

export function Definition({ className, ...props }: ComponentProps<"div">) {
  return (
    <div
      className={cn("border-border/60 border-b py-3", className)}
      {...props}
    />
  );
}

export function DefinitionTerm({ className, ...props }: ComponentProps<"dt">) {
  return (
    <dt
      className={cn(
        "text-muted-foreground flex flex-wrap items-baseline gap-x-2 gap-y-1 text-xs",
        className,
      )}
      {...props}
    />
  );
}

export function DefinitionName({
  className,
  ...props
}: ComponentProps<"span">) {
  return (
    <span
      className={cn(
        "text-foreground font-mono text-xs font-medium tracking-tight [font-variant-ligatures:none]",
        className,
      )}
      {...props}
    />
  );
}

export function DefinitionAnnotation({
  className,
  ...props
}: ComponentProps<"span">) {
  return (
    <span
      className={cn(
        "text-muted-foreground font-mono text-[11px] tracking-tight [font-variant-ligatures:none]",
        className,
      )}
      {...props}
    />
  );
}

export function DefinitionDetails({
  className,
  ...props
}: ComponentProps<"dd">) {
  return (
    <dd
      className={cn(
        "text-foreground/80 pt-1 text-[13px] leading-relaxed",
        className,
      )}
      {...props}
    />
  );
}
