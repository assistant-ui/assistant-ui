"use client";

import { Separator } from "@/registry/ui/radix/separator";

const frame = "flex flex-wrap items-center justify-center gap-4 p-10";

export function SeparatorDemo() {
  return (
    <div className={frame}>
      <div className="flex w-full max-w-72 flex-col gap-3 text-[13px]">
        <span>Thread</span>
        <Separator />
        <div className="flex h-5 items-center gap-3">
          <span>Docs</span>
          <Separator orientation="vertical" />
          <span>Elements</span>
          <Separator orientation="vertical" />
          <span className="text-muted-foreground">Cloud</span>
        </div>
      </div>
    </div>
  );
}
