import { Skeleton } from "@/registry/ui/base/skeleton";

const frame = "flex flex-wrap items-center justify-center gap-4 p-10";

export function SkeletonDemo() {
  return (
    <div className={frame}>
      <div className="flex w-full max-w-72 items-center gap-3">
        <Skeleton className="size-10 rounded-full" />
        <div className="flex flex-1 flex-col gap-2">
          <Skeleton className="h-3.5 w-4/5" />
          <Skeleton className="h-3.5 w-3/5" />
        </div>
      </div>
    </div>
  );
}

export function SkeletonCardDemo() {
  return (
    <div className={frame}>
      <div className="border-border/60 flex w-full max-w-72 flex-col gap-3 rounded-2xl border p-4">
        <Skeleton className="h-24 w-full" />
        <Skeleton className="h-4 w-4/5" />
        <Skeleton className="h-4 w-3/5" />
        <div className="flex items-center gap-2 pt-1">
          <Skeleton className="size-6 rounded-full" />
          <Skeleton className="h-3.5 w-24" />
        </div>
      </div>
    </div>
  );
}
