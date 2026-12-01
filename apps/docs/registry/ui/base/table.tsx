import type { ComponentProps } from "react";
import { cn } from "@/lib/utils";

/**
 * A data table on a rounded hairline panel: a hairline under the header and
 * between rows, and no vertical rules. The wrapper scrolls horizontally so
 * wide tables never scroll the page.
 */
export function Table({ className, ...props }: ComponentProps<"table">) {
  return (
    <div className="not-prose border-border/60 relative w-full overflow-x-auto rounded-2xl border">
      <table
        className={cn(
          "w-full caption-bottom text-[13px] [&_tbody_tr:last-child]:border-b-0",
          className,
        )}
        {...props}
      />
    </div>
  );
}

export function TableHeader({ className, ...props }: ComponentProps<"thead">) {
  return <thead className={cn(className)} {...props} />;
}

export function TableBody({ className, ...props }: ComponentProps<"tbody">) {
  return (
    <tbody
      className={cn(
        "[&_tr:hover]:bg-foreground/[0.03] dark:[&_tr:hover]:bg-foreground/[0.04]",
        className,
      )}
      {...props}
    />
  );
}

export function TableFooter({ className, ...props }: ComponentProps<"tfoot">) {
  return (
    <tfoot
      className={cn(
        "border-border/60 text-foreground border-t font-medium",
        className,
      )}
      {...props}
    />
  );
}

export function TableRow({ className, ...props }: ComponentProps<"tr">) {
  return (
    <tr
      className={cn(
        "border-border/60 border-b transition-colors duration-150 ease-[cubic-bezier(0.23,1,0.32,1)] motion-reduce:transition-none",
        className,
      )}
      {...props}
    />
  );
}

export function TableHead({ className, ...props }: ComponentProps<"th">) {
  return (
    <th
      className={cn(
        "text-muted-foreground h-9 px-4 text-start align-middle font-mono text-[11px] font-medium tracking-tight whitespace-nowrap",
        className,
      )}
      {...props}
    />
  );
}

export function TableCell({ className, ...props }: ComponentProps<"td">) {
  return (
    <td
      className={cn(
        "text-foreground/80 px-4 py-2.5 align-top leading-5",
        className,
      )}
      {...props}
    />
  );
}

export function TableCaption({
  className,
  ...props
}: ComponentProps<"caption">) {
  return (
    <caption
      className={cn(
        "border-border/60 text-muted-foreground border-t px-4 py-2.5 text-start text-xs",
        className,
      )}
      {...props}
    />
  );
}
