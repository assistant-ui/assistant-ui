import { mergeProps } from "@base-ui/react/merge-props";
import { useRender } from "@base-ui/react/use-render";
import { cva, type VariantProps } from "class-variance-authority";

import { cn } from "@/lib/utils";

const badgeVariants = cva(
  "focus-visible:ring-foreground/20 aria-invalid:ring-destructive/40 inline-flex h-5 w-fit shrink-0 items-center justify-center gap-1 overflow-hidden rounded-full border border-transparent px-2 text-[11px] font-medium whitespace-nowrap transition-colors duration-150 ease-[cubic-bezier(0.23,1,0.32,1)] outline-none focus-visible:ring-1 aria-invalid:ring-1 motion-reduce:transition-none [&>svg]:pointer-events-none [&>svg]:size-3",
  {
    variants: {
      variant: {
        default: "bg-foreground text-background [a&]:hover:opacity-90",
        secondary:
          "bg-foreground/[0.06] text-foreground dark:bg-foreground/[0.09] [a&]:hover:bg-foreground/[0.09] dark:[a&]:hover:bg-foreground/[0.12]",
        destructive:
          "bg-destructive/10 text-destructive focus-visible:ring-destructive/30 dark:bg-destructive/20 [a&]:hover:bg-destructive/15 dark:[a&]:hover:bg-destructive/25",
        outline:
          "border-border/60 text-foreground [a&]:hover:bg-foreground/[0.04] dark:[a&]:hover:bg-foreground/[0.06]",
        ghost:
          "text-muted-foreground [a&]:hover:bg-foreground/[0.06] [a&]:hover:text-foreground dark:[a&]:hover:bg-foreground/[0.09]",
        link: "text-foreground decoration-foreground/30 underline-offset-4 [a&]:hover:underline",
      },
    },
    defaultVariants: {
      variant: "default",
    },
  },
);

function Badge({
  className,
  variant = "default",
  render,
  ...props
}: useRender.ComponentProps<"span"> & VariantProps<typeof badgeVariants>) {
  const defaultProps = {
    "data-slot": "badge",
    className: cn(badgeVariants({ variant }), className),
  };

  return useRender({
    defaultTagName: "span",
    props: mergeProps<"span">(defaultProps, props),
    render,
    state: {
      slot: "badge",
      variant,
    },
  });
}

export { Badge, badgeVariants };
