"use client";

import { createElement } from "react";
import { MessageTiming } from "@/components/assistant-ui/elements/message-timing";
import { states as fixtures } from "@/components/demo/elements/states/message-timing";
import type { LibraryStates } from "../states";
import { DEFAULT_STATE, fixtureOf } from "./pick";

const Streaming = fixtureOf(fixtures, "streaming");
const Complete = fixtureOf(fixtures, "complete");

export const states: LibraryStates = [
  DEFAULT_STATE,
  {
    key: "streaming",
    label: "Streaming",
    note: "The reply is still arriving, so the timing is not final yet.",
    Component: ({ variant }) =>
      variant === "static" ? (
        <MessageTiming
          stats={[
            { label: "ttft", value: "0.4s" },
            { label: "elapsed", value: "1.3s" },
            { label: "tok/s", value: "58" },
          ]}
          streaming
        />
      ) : (
        createElement(Streaming)
      ),
  },
  {
    key: "complete",
    label: "Complete",
    note: "The reply finished, so the timing shows its final numbers.",
    Component: ({ variant }) =>
      variant === "static" ? (
        <MessageTiming
          stats={[
            { label: "ttft", value: "0.4s" },
            { label: "total", value: "2.6s" },
            { label: "tok/s", value: "61" },
            { label: "tokens", value: "1,204" },
            { label: "cost", value: "$0.018" },
          ]}
        />
      ) : (
        createElement(Complete)
      ),
  },
];
