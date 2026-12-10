"use client";

import { Suggestions } from "@/components/assistant-ui/elements/suggestions";
import { states as fixtures } from "@/components/demo/elements/states/follow-up-suggestions";
import type { LibraryStates } from "../states";
import { DEFAULT_STATE, pickFixtures } from "./pick";

const noop = () => {};

const SUGGESTIONS = [
  "Add optimistic updates",
  "Show me the diff",
  "Why not React context?",
  "Write a regression test",
];

export const states: LibraryStates = [
  DEFAULT_STATE,
  ...pickFixtures(fixtures, { running: "Running" }, ["runtime"]),
  {
    key: "selected",
    label: "Selected",
    note: "The reader picked a suggestion, so it stays filled in.",
    only: ["pills", "list"],
    Component: ({ variant }) => (
      <Suggestions
        suggestions={SUGGESTIONS}
        selectedSuggestion="Show me the diff"
        cycle={0}
        onSuggestion={noop}
        variant={variant === "list" ? "list" : "pills"}
      />
    ),
  },
];
