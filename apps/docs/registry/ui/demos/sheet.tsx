"use client";

import { Button } from "@/registry/ui/base/button";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from "@/registry/ui/base/sheet";

const frame = "flex flex-wrap items-center justify-center gap-4 p-10";

export function SheetDemo() {
  return (
    <div className={frame}>
      <Sheet>
        <SheetTrigger
          render={<Button variant="outline">Open thread list</Button>}
        />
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
          <SheetTrigger render={<Button variant="outline">{side}</Button>} />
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
