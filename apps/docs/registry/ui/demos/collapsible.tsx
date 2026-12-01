"use client";

import { useState } from "react";
import { ChevronsUpDownIcon } from "lucide-react";
import { Button } from "@/registry/ui/base/button";
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from "@/registry/ui/base/collapsible";

const frame = "flex flex-wrap items-center justify-center gap-4 p-10";

export function CollapsibleDemo() {
  const [open, setOpen] = useState(false);

  return (
    <div className={frame}>
      <Collapsible
        open={open}
        onOpenChange={setOpen}
        className="w-full max-w-72"
      >
        <CollapsibleTrigger
          render={
            <Button variant="ghost" className="w-full justify-between">
              What ran in this turn
              <ChevronsUpDownIcon className="size-3.5" />
            </Button>
          }
        />
        <CollapsibleContent>
          <div className="text-muted-foreground flex flex-col gap-1.5 px-3 py-2 font-mono text-[12px]">
            <span>&gt; read /docs/architecture</span>
            <span>&gt; ran get_weather</span>
            <span>&gt; present(&lt;Weather /&gt;)</span>
          </div>
        </CollapsibleContent>
      </Collapsible>
    </div>
  );
}
