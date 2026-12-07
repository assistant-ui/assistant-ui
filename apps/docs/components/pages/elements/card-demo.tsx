"use client";

import dynamic from "@/lib/dynamic";
import { guardLazy } from "@/lib/lazy-component";

/**
 * An element demo inside a `DemoCard`: the demo map loads when the card mounts
 * it, not with the page. A demo map that fails to load leaves its card empty
 * instead of taking down the catalog; React.lazy keeps that failure, so the
 * cards stay empty until the page reloads.
 */
export const CardDemo = guardLazy(
  dynamic(() => import("./element-demos").then((m) => m.ElementDemo)),
);
