"use client";

import { AtifTrace } from "@/components/assistant-ui/elements/atif-trace";
import { parseAtif } from "@/components/assistant-ui/utils/atif";
import { ATIF_SAMPLE } from "./atif-trace-sample";

const DOCUMENT = parseAtif(ATIF_SAMPLE);

export function AtifTraceDemo() {
  return <AtifTrace document={DOCUMENT} className="max-w-2xl" />;
}
