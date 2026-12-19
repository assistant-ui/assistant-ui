"use client";

import type { ComponentType } from "react";
import dynamic from "@/lib/dynamic";
import { guardLazy } from "@/lib/lazy-component";
import type { UiLibId } from "@/lib/ui-libs";

// Every UI library's demos, by library and slug. Each loads on its own, so a
// gallery bundles only the demos it shows.
const DEMOS: Record<UiLibId, Record<string, ComponentType>> = {
  "trajectory-ui": {
    transcript: guardLazy(
      dynamic(() =>
        import("./trajectory-ui/demos").then((m) => m.TranscriptDemo),
      ),
    ),
  },
};

export function UiLibDemo({ lib, slug }: { lib: string; slug: string }) {
  const Demo = DEMOS[lib as UiLibId]?.[slug];
  return Demo ? <Demo /> : null;
}
