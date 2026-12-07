"use client";

import { AtifTrace } from "@/components/assistant-ui/elements/atif-trace";
import { ATIF_FAILED, ATIF_STARTED } from "../atif-trace-sample";
import { defineStates } from "./types";

export const states = defineStates([
  { key: "default", label: "Default" },
  {
    key: "error",
    label: "Failed run",
    note: "A command exits non-zero and the next model call errors, so the run ends failed.",
    Component: () => <AtifTrace document={ATIF_FAILED} className="max-w-2xl" />,
  },
  {
    key: "empty",
    label: "No steps",
    note: "The run has started but no step has been recorded yet.",
    Component: () => (
      <AtifTrace document={ATIF_STARTED} className="max-w-2xl" />
    ),
  },
]);
