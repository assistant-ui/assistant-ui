"use client";

import { AtifWaterfall } from "@/components/assistant-ui/atif-ui/waterfall";
import { ATIF_FAILED } from "@/components/ui-libs/atif-ui/sample";

export { WaterfallDemo } from "@/components/ui-libs/atif-ui/demos";

export function WaterfallFailedDemo() {
  return (
    <div className="h-full w-full max-w-2xl overflow-y-auto">
      <AtifWaterfall document={ATIF_FAILED} />
    </div>
  );
}
