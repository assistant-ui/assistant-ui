"use client";

import dynamic from "@/lib/dynamic";
import { FallbackBoundary } from "@/lib/fallback-boundary";

const LazyElementDemo = dynamic(() =>
  import("./element-demos").then((m) => m.ElementDemo),
);

/**
 * An element demo inside a `DemoCard`: the demo map loads when the card mounts
 * it, not with the page. A demo that fails to load leaves its card empty
 * instead of taking down the catalog; React.lazy keeps that failure, so the
 * cards stay empty until the page reloads.
 */
export function CardDemo({ demo }: { demo: string }) {
  return (
    <FallbackBoundary fallback={null}>
      <LazyElementDemo demo={demo} />
    </FallbackBoundary>
  );
}
