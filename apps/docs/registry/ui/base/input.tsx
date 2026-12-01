import type * as React from "react";
import { Input as InputPrimitive } from "@base-ui/react/input";

import { cn } from "@/lib/utils";

function Input({ className, type, ...props }: React.ComponentProps<"input">) {
  return (
    <InputPrimitive
      type={type}
      data-slot="input"
      className={cn(
        "bg-foreground/[0.04] text-foreground placeholder:text-muted-foreground hover:bg-foreground/[0.06] focus-visible:bg-foreground/[0.06] focus-visible:ring-foreground/20 aria-invalid:ring-destructive/40 file:text-foreground dark:bg-foreground/[0.06] dark:hover:bg-foreground/[0.09] dark:focus-visible:bg-foreground/[0.09] h-8 w-full min-w-0 rounded-full px-3.5 text-[13px] transition-[background-color,box-shadow] duration-150 outline-none file:me-2 file:h-6 file:border-0 file:bg-transparent file:text-[13px] file:font-medium focus-visible:ring-1 disabled:pointer-events-none disabled:cursor-not-allowed disabled:opacity-50 aria-invalid:ring-1 motion-reduce:transition-none forced-colors:border",
        className,
      )}
      {...props}
    />
  );
}

export { Input };
