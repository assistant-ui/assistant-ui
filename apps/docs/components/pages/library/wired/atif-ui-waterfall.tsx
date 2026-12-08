"use client";

import { AtifWaterfall } from "@/components/assistant-ui/atif-ui/waterfall";
import { AtifReplayThread } from "./atif-replay";

export function WiredAtifWaterfall() {
  return (
    <AtifReplayThread hint="Ask what happened in a run and its waterfall grows span by span as it replays.">
      {(document) => <AtifWaterfall document={document} />}
    </AtifReplayThread>
  );
}
