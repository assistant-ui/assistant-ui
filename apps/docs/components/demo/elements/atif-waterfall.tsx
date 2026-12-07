"use client";

import { AtifWaterfall } from "@/components/assistant-ui/elements/atif-waterfall";
import { parseAtif } from "@/components/assistant-ui/utils/atif";
import { ATIF_SAMPLE } from "./atif-trace-sample";

const DOCUMENT = parseAtif(ATIF_SAMPLE);

export function AtifWaterfallDemo() {
  return <AtifWaterfall document={DOCUMENT} className="max-w-2xl" />;
}
