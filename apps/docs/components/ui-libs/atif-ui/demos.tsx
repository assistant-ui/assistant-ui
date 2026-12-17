"use client";

import { AtifTranscript } from "@/components/assistant-ui/atif-ui/transcript";
import { KITCHEN_SINK } from "./kitchen-sink";

export function TranscriptDemo() {
  return <AtifTranscript document={KITCHEN_SINK} className="h-full w-full" />;
}
