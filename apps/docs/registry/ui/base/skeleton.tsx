import { cn } from "@/lib/utils";

function Skeleton({ className, ...props }: React.ComponentProps<"div">) {
  return (
    <div
      data-slot="skeleton"
      className={cn(
        "bg-foreground/[0.06] dark:bg-foreground/[0.08] animate-pulse rounded-xl motion-reduce:animate-none",
        className,
      )}
      {...props}
    />
  );
}

export { Skeleton };
