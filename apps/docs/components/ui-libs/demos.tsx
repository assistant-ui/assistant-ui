"use client";

import type { ComponentType } from "react";
import dynamic from "@/lib/dynamic";
import { guardLazy } from "@/lib/lazy-component";
import type { UiLibId } from "@/lib/ui-libs";

// Every UI library's demos, by library and slug. Each loads on its own, so a
// gallery bundles only the demos it shows.
const DEMOS: Record<UiLibId, Record<string, ComponentType>> = {
  "atif-ui": {
    transcript: guardLazy(
      dynamic(() => import("./atif-ui/demos").then((m) => m.TranscriptDemo)),
    ),
    trace: guardLazy(
      dynamic(() => import("./atif-ui/demos").then((m) => m.TraceDemo)),
    ),
    "trace-header": guardLazy(
      dynamic(() => import("./atif-ui/demos").then((m) => m.TraceHeaderDemo)),
    ),
    waterfall: guardLazy(
      dynamic(() => import("./atif-ui/demos").then((m) => m.WaterfallDemo)),
    ),
  },
};

export function UiLibDemo({ lib, slug }: { lib: string; slug: string }) {
  const Demo = DEMOS[lib as UiLibId]?.[slug];
  return Demo ? <Demo /> : null;
}
