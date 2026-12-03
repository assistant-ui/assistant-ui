"use client";

import dynamic from "next/dynamic";
import type { ComponentType } from "react";

/** Each wired demo by its key under /view, loaded on its own as the demos are. */
export const WIRED_DEMO_COMPONENTS: Record<string, ComponentType> = {
  "wired/loading-state": dynamic(() =>
    import("./loading-state").then((m) => m.WiredLoadingState),
  ),
  "wired/terminal-block": dynamic(() =>
    import("./terminal-block").then((m) => m.WiredTerminalBlock),
  ),
};
