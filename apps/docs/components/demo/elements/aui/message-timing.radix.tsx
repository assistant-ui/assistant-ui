"use client";

import { MessageTimingSample } from "@/components/pages/docs/samples/message-timing.radix";
import { DemoSurface } from "./surface";

export function AuiMessageTimingDemo() {
  return (
    <DemoSurface>
      <MessageTimingSample />
    </DemoSurface>
  );
}
