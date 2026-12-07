"use client";

import { AtifWaterfall } from "@/components/assistant-ui/elements/atif-waterfall";
import {
  ATIF_FAILED,
  ATIF_STARTED,
  ATIF_START_TIMES_ONLY,
} from "../atif-trace-sample";
import { defineStates } from "./types";

export const states = defineStates([
  { key: "default", label: "Default" },
  {
    key: "estimated",
    label: "Estimated",
    note: "The agent logged start times only, so each span closes where the next event starts and is drawn dashed.",
    Component: () => (
      <AtifWaterfall document={ATIF_START_TIMES_ONLY} className="max-w-2xl" />
    ),
  },
  {
    key: "error",
    label: "Failed run",
    note: "A command exits non-zero and the next model call errors.",
    Component: () => (
      <AtifWaterfall document={ATIF_FAILED} className="max-w-2xl" />
    ),
  },
  {
    key: "empty",
    label: "No spans",
    note: "The run has started but nothing with a timestamp has been recorded yet.",
    Component: () => (
      <AtifWaterfall document={ATIF_STARTED} className="max-w-2xl" />
    ),
  },
]);
