import type { ComponentProps } from "react";
import { cn } from "@/lib/utils";

export function Steps({ className, ...props }: ComponentProps<"div">) {
  return (
    <div
      className={cn("flex min-w-0 flex-col [counter-reset:step]", className)}
      {...props}
    />
  );
}

export function Step({ className, children, ...props }: ComponentProps<"div">) {
  return (
    <div
      className={cn(
        "group relative flex gap-3 [counter-increment:step]",
        className,
      )}
      {...props}
    >
      <div className="flex flex-col items-center">
        <div className="bg-foreground/[0.06] text-muted-foreground dark:bg-foreground/[0.09] flex size-6 shrink-0 items-center justify-center rounded-full text-xs font-medium tabular-nums after:content-[counter(step)]" />
        <div className="bg-border/60 my-1 w-px flex-1 group-last:hidden" />
      </div>
      <div className="min-w-0 flex-1 pt-0.5 pb-6 text-[13px] group-last:pb-0 [&>h3]:mt-0! [&>h3]:mb-2! [&>h3]:text-[13px]! [&>h3]:font-medium!">
        {children}
      </div>
    </div>
  );
}
