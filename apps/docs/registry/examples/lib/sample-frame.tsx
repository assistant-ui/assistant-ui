import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

export function SampleFrame({
  children,
  className,
}: {
  children: ReactNode;
  className?: string;
}) {
  return (
    <div className="not-prose my-6">
      <div className={cn("relative h-150", className)}>{children}</div>
    </div>
  );
}
