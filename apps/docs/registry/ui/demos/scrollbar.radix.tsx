"use client";

import { ScrollArea } from "@/registry/ui/radix/scroll-area";

const MESSAGE_COUNT = 20;

export function ScrollbarDemo() {
  return (
    <div className="flex items-center justify-center p-10">
      <ScrollArea className="border-border/60 h-48 w-[400px] max-w-full rounded-2xl border">
        <div className="space-y-4 p-4">
          {Array.from({ length: MESSAGE_COUNT }, (_, i) => (
            <p key={i} className="text-[13px]">
              Message {i + 1}: This is a sample message to demonstrate the
              custom scrollbar styling.
            </p>
          ))}
        </div>
      </ScrollArea>
    </div>
  );
}
