"use client";

import { FallbackBoundary } from "@/lib/fallback-boundary";
import { lazyComponent } from "@/lib/lazy-component";

// The frame loads on the pages that show examples only. Imported directly it
// sat in a chunk that every docs page loads. If the chunk fails to load, the
// reader still gets the chart, without the tabs, for the rest of the visit
// (React keeps a lazy's failure). A chart that throws renders nothing instead
// of breaking the page.
export const ExampleFrame = lazyComponent(
  () => import("./example-frame").then((mod) => mod.ExampleFrame),
  ({ preview }) => (
    <div className="not-prose my-6">
      <div className="mx-auto w-full max-w-[640px]">
        <FallbackBoundary fallback={null}>{preview}</FallbackBoundary>
      </div>
    </div>
  ),
);
