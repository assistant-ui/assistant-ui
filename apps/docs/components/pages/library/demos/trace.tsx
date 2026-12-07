"use client";

import { parseAtif } from "@/components/assistant-ui/atif-ui/atif";
import { Trace } from "@/components/assistant-ui/elements/trace";
import { ATIF_FAILED, ATIF_SAMPLE } from "@/components/ui-libs/atif-ui/sample";

const SAMPLE = parseAtif(ATIF_SAMPLE);

const scroll = "h-full w-full max-w-2xl overflow-y-auto";

export function TraceDemo() {
  return (
    <div className={scroll}>
      <Trace document={SAMPLE} />
    </div>
  );
}

export function TraceFailedDemo() {
  return (
    <div className={scroll}>
      <Trace document={ATIF_FAILED} />
    </div>
  );
}
