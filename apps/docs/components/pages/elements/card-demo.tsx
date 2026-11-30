"use client";

import dynamic from "@/lib/dynamic";

const LazyElementDemo = dynamic(() =>
  import("./element-demos").then((m) => m.ElementDemo),
);

/** An element demo inside a `DemoCard`: the demo map loads when the card mounts it, not with the page. */
export function CardDemo({ demo }: { demo: string }) {
  return <LazyElementDemo demo={demo} />;
}
