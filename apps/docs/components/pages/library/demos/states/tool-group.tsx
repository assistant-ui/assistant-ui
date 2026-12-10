"use client";

import { createElement } from "react";
import {
  ToolGroup,
  type GroupedTool,
} from "@/components/assistant-ui/elements/tool-group";
import { states as fixtures } from "@/components/demo/elements/states/tool-group";
import type { LibraryStates } from "../states";
import { DEFAULT_STATE, fixtureOf } from "./pick";

const noop = () => {};

const done = (
  id: string,
  name: string,
  target: string,
  durationMs: number,
): GroupedTool => ({ id, name, target, state: "done", durationMs });

const READS = [
  done("a", "read_file", "packages/core/src/convertMessages.ts", 42),
  done("b", "read_file", "packages/ui/src/composer.tsx", 38),
  done("c", "grep", "useDraft", 61),
];

const Running = fixtureOf(fixtures, "running");
const Failed = fixtureOf(fixtures, "partial");

export const states: LibraryStates = [
  DEFAULT_STATE,
  {
    key: "running",
    label: "Running",
    note: "The last call in the group is still running, so the label shimmers.",
    Component: ({ variant }) =>
      variant === "static" ? (
        <ToolGroup
          label="Reading 4 files in parallel"
          tools={[
            ...READS,
            {
              id: "d",
              name: "read_file",
              target: "packages/core/src/queue/message-queue.ts",
              state: "running",
            },
          ]}
          open
          onOpenChange={noop}
        />
      ) : (
        createElement(Running)
      ),
  },
  {
    key: "partial",
    label: "One failed",
    note: "One call failed while the others had already finished.",
    Component: ({ variant }) =>
      variant === "static" ? (
        <ToolGroup
          label="Read 4 files in parallel"
          tools={[
            ...READS,
            {
              id: "d",
              name: "read_file",
              target: "packages/core/src/queue/message-queue.ts",
              state: "failed",
            },
          ]}
          open
          onOpenChange={noop}
        />
      ) : (
        createElement(Failed)
      ),
  },
];
