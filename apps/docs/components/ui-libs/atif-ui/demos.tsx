"use client";

import { parseAtif } from "@/components/assistant-ui/atif-ui/atif";
import { AtifTrace } from "@/components/assistant-ui/atif-ui/trace";
import { AtifTraceHeader } from "@/components/assistant-ui/atif-ui/trace-header";
import { AtifTranscript } from "@/components/assistant-ui/atif-ui/transcript";
import { AtifWaterfall } from "@/components/assistant-ui/atif-ui/waterfall";
import { KITCHEN_SINK } from "./kitchen-sink";
import { ATIF_SAMPLE } from "./sample";

const DOCUMENT = parseAtif(ATIF_SAMPLE);

// The canvas centers and clips its demo, so a tall block scrolls inside it.
const scroll = "h-full w-full max-w-2xl overflow-y-auto";

export function TraceDemo() {
  return (
    <div className={scroll}>
      <AtifTrace document={DOCUMENT} />
    </div>
  );
}

export function TraceHeaderDemo() {
  return <AtifTraceHeader document={DOCUMENT} className="max-w-2xl" />;
}

export function WaterfallDemo() {
  return (
    <div className={scroll}>
      <AtifWaterfall document={DOCUMENT} />
    </div>
  );
}

export function TranscriptDemo() {
  return <AtifTranscript document={KITCHEN_SINK} className="h-full w-full" />;
}
