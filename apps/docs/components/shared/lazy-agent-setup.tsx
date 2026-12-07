"use client";

import { lazyComponent } from "@/lib/lazy-component";

/** The setup banner loads the catalog only where one renders. */
export const AgentSetup = lazyComponent(() =>
  import("@/components/shared/agent-setup").then((module) => module.AgentSetup),
);
