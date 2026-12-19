"use client";

import type { TrajectoryNode } from "@assistant-ui/trajectory/tree";
import { TrajectoryTranscript } from "@/components/assistant-ui/trajectory-ui/transcript";

export function TranscriptView({ tree }: { tree: TrajectoryNode }) {
  return <TrajectoryTranscript tree={tree} className="h-full w-full" />;
}
