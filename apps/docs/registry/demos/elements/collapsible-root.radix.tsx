"use client";

import { ChevronDownIcon } from "lucide-react";
import {
  CollapsibleContent,
  CollapsibleRoot,
  CollapsibleTrigger,
} from "@/components/assistant-ui/elements/collapsible-root.radix";

const FILES = ["composer.tsx", "thread.tsx", "message-actions.tsx"];

export function CollapsibleRootDemo() {
  return (
    <CollapsibleRoot
      defaultOpen
      className="w-full max-w-sm rounded-lg border px-3 py-2 text-sm"
    >
      <CollapsibleTrigger className="group text-muted-foreground hover:text-foreground flex w-full items-center justify-between py-1 transition-colors">
        <span>Edited 3 files</span>
        <ChevronDownIcon className="size-4 transition-transform group-data-panel-open:rotate-180" />
      </CollapsibleTrigger>
      <CollapsibleContent>
        <ul className="flex flex-col gap-1 pt-2 pb-1 font-mono text-xs">
          {FILES.map((file) => (
            <li key={file}>{file}</li>
          ))}
        </ul>
      </CollapsibleContent>
    </CollapsibleRoot>
  );
}
