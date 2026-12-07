"use client";

import { Suspense, useState } from "react";
import { cn } from "@/lib/utils";
import { demoFrameClass } from "@/components/demo/utils/canvas";
import { DemoStage } from "@/components/demo/elements/demo-stage";
import { FallbackBoundary } from "@/lib/fallback-boundary";
import { ElementDemo } from "./element-demos";
import type { ElementVariant } from "./registry";

export function DemoVariants({
  slug,
  variants,
  replay,
}: {
  slug: string;
  variants: ElementVariant[];
  replay: boolean;
}) {
  const [key, setKey] = useState(variants[0]!.key);
  const active =
    variants.find((variant) => variant.key === key) ?? variants[0]!;

  return (
    <div className={cn(demoFrameClass, "h-[360px] flex-col items-stretch")}>
      <div className="flex min-h-0 flex-1 items-center justify-center p-5 md:p-6">
        <DemoStage key={active.key} replay={replay}>
          {/* next/dynamic adds no boundary to a server-rendered component: without the Suspense a variant that is still loading suspends the whole page, and without the FallbackBoundary one whose chunk fails crashes it. */}
          <FallbackBoundary fallback={null}>
            <Suspense fallback={null}>
              <ElementDemo demo={`${slug}/${active.key}`} />
            </Suspense>
          </FallbackBoundary>
        </DemoStage>
      </div>
      <div
        role="group"
        aria-label="Variants"
        className="border-foreground/10 flex h-9 shrink-0 items-center gap-0.5 border-t px-1.5"
      >
        {variants.map((variant) => {
          const selected = variant.key === active.key;
          return (
            <button
              key={variant.key}
              type="button"
              aria-pressed={selected}
              onClick={() => setKey(variant.key)}
              className={cn(
                "h-6 rounded-sm px-2 text-xs font-medium transition-colors motion-reduce:transition-none",
                selected
                  ? "bg-foreground/[0.06] text-foreground"
                  : "text-muted-foreground hover:text-foreground",
              )}
            >
              {variant.label}
            </button>
          );
        })}
      </div>
    </div>
  );
}
