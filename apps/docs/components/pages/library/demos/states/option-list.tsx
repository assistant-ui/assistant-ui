"use client";

import {
  OptionList,
  type OptionListOption,
} from "@/components/assistant-ui/elements/option-list";
import type { LibraryStates } from "../states";
import { DEFAULT_STATE } from "./pick";

const noop = () => {};

const DUPLICATES: readonly OptionListOption[] = [
  {
    id: "merge",
    label: "Merge duplicates",
    description: "Combine each pair into one contact, keeping every field.",
  },
  {
    id: "keep",
    label: "Keep both",
    description: "Leave the pairs as separate contacts.",
  },
  {
    id: "review",
    label: "Review each pair",
    description: "Walk through the 12 pairs one at a time.",
  },
];

const CHECKS: readonly OptionListOption[] = [
  { id: "typecheck", label: "Typecheck" },
  { id: "unit", label: "Unit tests", description: "About 40 seconds." },
  { id: "e2e", label: "End-to-end tests", description: "About 6 minutes." },
  { id: "lint", label: "Lint" },
];

/** The question each variant asks: one pick, or several. */
function question(variant: string | undefined) {
  return variant === "multiple"
    ? ({
        "aria-label": "Which checks should run before the deploy?",
        options: CHECKS,
        selectionMode: "multiple",
        answer: ["typecheck", "unit", "e2e"],
      } as const)
    : ({
        "aria-label": "How should I handle the duplicate contacts?",
        options: DUPLICATES,
        selectionMode: "single",
        answer: ["merge"],
      } as const);
}

export const states: LibraryStates = [
  DEFAULT_STATE,
  {
    key: "disabled-option",
    label: "Unavailable",
    note: "One option cannot be picked right now.",
    Component: ({ variant }) => (
      <OptionList
        aria-label="Where should the build run?"
        options={[
          { id: "local", label: "On this machine" },
          { id: "ci", label: "In CI", description: "Uses the shared runners." },
          {
            id: "gpu",
            label: "On a GPU runner",
            description: "No GPU runners are online.",
            disabled: true,
          },
        ]}
        selectionMode={variant === "multiple" ? "multiple" : "single"}
        onConfirm={noop}
      />
    ),
  },
  {
    key: "max-reached",
    label: "Limit reached",
    note: "Three of three picks are made, so the remaining options are locked.",
    only: ["multiple"],
    Component: () => (
      <OptionList
        aria-label="Which checks should run before the deploy?"
        options={CHECKS}
        selectionMode="multiple"
        defaultValue={["typecheck", "unit", "lint"]}
        maxSelections={3}
        onConfirm={noop}
      />
    ),
  },
  {
    key: "below-minimum",
    label: "Below minimum",
    note: "Confirm stays inactive until at least two reviewers are picked.",
    only: ["multiple"],
    Component: () => (
      <OptionList
        aria-label="Pick at least two reviewers"
        options={[
          { id: "ana", label: "Ana Ruiz" },
          { id: "jun", label: "Jun Park" },
          { id: "lee", label: "Lee Okafor" },
        ]}
        selectionMode="multiple"
        defaultValue={["jun"]}
        minSelections={2}
        confirmLabel="Request review"
        onConfirm={noop}
      />
    ),
  },
  {
    key: "success",
    label: "Answered",
    note: "The answer is committed and stays as a receipt.",
    Component: ({ variant }) => {
      const { answer, ...props } = question(variant);
      return <OptionList {...props} choice={answer} />;
    },
  },
  {
    key: "read-only",
    label: "Read only",
    note: "With nothing to confirm, the list only shows its options.",
    Component: ({ variant }) => {
      const { answer: _answer, ...props } = question(variant);
      return <OptionList {...props} />;
    },
  },
];
