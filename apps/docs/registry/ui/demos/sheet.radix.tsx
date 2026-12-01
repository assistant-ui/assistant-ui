"use client";

import { Button } from "@/registry/ui/radix/button";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from "@/registry/ui/radix/sheet";

const frame = "flex flex-wrap items-center justify-center gap-4 p-10";

export function SheetDemo() {
  return (
    <div className={frame}>
      <Sheet>
        <SheetTrigger asChild>
          <Button variant="outline">Open thread list</Button>
        </SheetTrigger>
        <SheetContent side="right">
          <SheetHeader>
            <SheetTitle>Threads</SheetTitle>
            <SheetDescription>
              Recent conversations in this workspace.
            </SheetDescription>
          </SheetHeader>
        </SheetContent>
      </Sheet>
    </div>
  );
}

export function SheetSidesDemo() {
  return (
    <div className={frame}>
      {(["left", "right", "top", "bottom"] as const).map((side) => (
        <Sheet key={side}>
          <SheetTrigger asChild>
            <Button variant="outline">{side}</Button>
          </SheetTrigger>
          <SheetContent side={side}>
            <SheetHeader>
              <SheetTitle>From the {side}</SheetTitle>
              <SheetDescription>
                The panel enters from the {side} edge.
              </SheetDescription>
            </SheetHeader>
          </SheetContent>
        </Sheet>
      ))}
    </div>
  );
}
