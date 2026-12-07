"use client";

import { AtifTraceHeader } from "@/components/assistant-ui/elements/atif-trace-header";
import { parseAtif } from "@/components/assistant-ui/utils/atif";
import { ATIF_SAMPLE } from "./atif-trace-sample";

const DOCUMENT = parseAtif(ATIF_SAMPLE);

export function AtifTraceHeaderDemo() {
  return <AtifTraceHeader document={DOCUMENT} className="max-w-2xl" />;
}
