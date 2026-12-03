"use client";

import { createElement } from "react";
import {
  ReasoningPanel,
  type ReasoningStep,
} from "@/components/assistant-ui/elements/reasoning-panel";
import { states as fixtures } from "@/components/demo/elements/states/reasoning";
import type { LibraryStates } from "../states";
import { DEFAULT_STATE, fixtureOf } from "./pick";

const noop = () => {};

const STEPS: ReasoningStep[] = [
  {
    title: "Reading the request",
    body: "The user wants drafts restored per thread, so the composer state has to move out of component state.",
  },
  {
    title: "Locating the seam",
    body: "Draft state already flows through the runtime; persisting it per thread id avoids a parallel store.",
  },
  {
    title: "Settling on an approach",
    body: "Keep a map keyed by thread id, hydrate on switch, and clear the entry once a message is sent.",
  },
];

const Streaming = fixtureOf(fixtures, "streaming");
const Collapsed = fixtureOf(fixtures, "collapsed");

export const states: LibraryStates = [
  DEFAULT_STATE,
  {
    key: "streaming",
    label: "Streaming",
    note: "Reasoning is still arriving, so the panel stays open with a live preview.",
    Component: ({ variant }) =>
      variant === "static" ? (
        <ReasoningPanel
          steps={STEPS}
          visibleSteps={2}
          streaming
          open
          onOpenChange={noop}
          restingLabel="Thought for 5s"
        />
      ) : (
        createElement(Streaming)
      ),
  },
  {
    key: "collapsed",
    label: "Collapsed",
    note: "Finished reasoning folds away and the trigger says how long it took.",
    Component: ({ variant }) =>
      variant === "static" ? (
        <ReasoningPanel
          steps={STEPS}
          visibleSteps={STEPS.length}
          streaming={false}
          open={false}
          onOpenChange={noop}
          restingLabel="Thought for 5s"
        />
      ) : (
        createElement(Collapsed)
      ),
  },
];
