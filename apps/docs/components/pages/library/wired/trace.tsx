"use client";

import { Trace } from "@/components/assistant-ui/elements/trace";
import { AtifReplayThread } from "./atif-replay";

export function WiredTrace() {
  return (
    <AtifReplayThread hint="Ask what happened in a run and its trace fills in turn by turn as it replays.">
      {(document) => <Trace document={document} />}
    </AtifReplayThread>
  );
}
