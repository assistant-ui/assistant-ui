"use client";

import { RuntimeDemo } from "@/components/demo/elements/aui/surface";
import { ToolFallbackReceiptSample } from "@/components/pages/docs/samples/tool-fallback";
import { states as fixtures } from "@/components/demo/elements/states/tool-fallback";
import type { LibraryStates } from "../states";
import { DEFAULT_STATE, pickFixtures } from "./pick";

const [running, requiresAction, ...ended] = pickFixtures(fixtures, {
  running: "Running",
  "requires-action": "Needs approval",
  denied: "Denied",
  "tool-error": "Tool failed",
  error: "Run failed",
  cancelled: "Cancelled",
});

// The approved receipt was a variant on /elements; it is the call after the user said yes.
export const states: LibraryStates = [
  DEFAULT_STATE,
  running!,
  requiresAction!,
  {
    key: "approved",
    label: "Approved",
    note: "The user allowed the call, so the receipt records the approval next to the result.",
    Component: () => (
      <RuntimeDemo>
        <ToolFallbackReceiptSample />
      </RuntimeDemo>
    ),
  },
  ...ended,
];
