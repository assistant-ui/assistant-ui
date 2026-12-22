import type { ComponentType } from "react";
import type { UiLibId } from "@/lib/ui-libs";
import { TranscriptDemo } from "./trajectory-ui/demos";

// Every UI library's demos, by library and slug. Each renders on the server,
// so a page ships only the client components its demo draws with.
const DEMOS: Record<UiLibId, Record<string, ComponentType>> = {
  "trajectory-ui": {
    transcript: TranscriptDemo,
  },
};

export function UiLibDemo({ lib, slug }: { lib: string; slug: string }) {
  const Demo = DEMOS[lib as UiLibId]?.[slug];
  return Demo ? <Demo /> : null;
}
