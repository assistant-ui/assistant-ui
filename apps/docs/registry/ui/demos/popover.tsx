"use client";

import { Button } from "@/registry/ui/base/button";
import {
  Popover,
  PopoverContent,
  PopoverDescription,
  PopoverHeader,
  PopoverTitle,
  PopoverTrigger,
} from "@/registry/ui/base/popover";

const frame = "flex flex-wrap items-center justify-center gap-4 p-10";

export function PopoverDemo() {
  return (
    <div className={frame}>
      <Popover>
        <PopoverTrigger
          render={<Button variant="outline">Context usage</Button>}
        />
        <PopoverContent className="w-64">
          <PopoverHeader>
            <PopoverTitle>Context usage</PopoverTitle>
            <PopoverDescription>
              12.4k of 200k tokens used in this thread.
            </PopoverDescription>
          </PopoverHeader>
        </PopoverContent>
      </Popover>
    </div>
  );
}
