"use client";

import dynamic from "@/lib/dynamic";

/** An element demo inside a `DemoCard`: the demo map loads when the card mounts it, not with the page. */
export const CardDemo = dynamic(() =>
  import("./element-demos").then((m) => m.ElementDemo),
);
