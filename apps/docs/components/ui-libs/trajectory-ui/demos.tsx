"use client";

import { TrajectoryTranscript } from "@/components/assistant-ui/trajectory-ui/transcript";
import { KITCHEN_SINK } from "./kitchen-sink";

export function TranscriptDemo() {
  return (
    <TrajectoryTranscript document={KITCHEN_SINK} className="h-full w-full" />
  );
}
