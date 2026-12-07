"use client";

import { AtifTraceHeader } from "@/components/assistant-ui/elements/atif-trace-header";
import {
  ATIF_FAILED,
  ATIF_STARTED,
  ATIF_START_TIMES_ONLY,
} from "../atif-trace-sample";
import { defineStates } from "./types";

export const states = defineStates([
  { key: "default", label: "Default" },
  {
    key: "error",
    label: "Failed run",
    note: "The run failed and no model call reported a cost, so the cost is left out.",
    Component: () => (
      <AtifTraceHeader document={ATIF_FAILED} className="max-w-2xl" />
    ),
  },
  {
    key: "partial",
    label: "No cost",
    note: "Only some model calls reported tokens and none reported a cost.",
    Component: () => (
      <AtifTraceHeader document={ATIF_START_TIMES_ONLY} className="max-w-2xl" />
    ),
  },
  {
    key: "empty",
    label: "Just started",
    note: "The run is live and has recorded nothing to count yet.",
    Component: () => (
      <AtifTraceHeader document={ATIF_STARTED} className="max-w-2xl" />
    ),
  },
]);
