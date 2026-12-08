"use client";

import { useEffect, useState } from "react";
import {
  OptionList,
  type OptionListOption,
} from "@/components/assistant-ui/elements/option-list";

type Look = { variant?: "single" | "multiple" };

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

/** The question each look asks: one pick, or several. */
function question(variant: Look["variant"]) {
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

function useReceiptLoop() {
  const [choice, setChoice] = useState<string[] | undefined>(undefined);

  useEffect(() => {
    if (choice === undefined) return;
    const id = setTimeout(() => setChoice(undefined), 2600);
    return () => clearTimeout(id);
  }, [choice]);

  const confirm = (ids: string[]) =>
    new Promise<void>((resolve) =>
      setTimeout(() => {
        setChoice(ids);
        resolve();
      }, 700),
    );

  return { choice, confirm };
}

export function OptionListLive({ variant = "single" }: Look) {
  const { choice, confirm } = useReceiptLoop();

  if (variant === "multiple") {
    return (
      <OptionList
        key={choice === undefined ? "open" : "receipt"}
        aria-label="Which checks should run before the deploy?"
        options={CHECKS}
        selectionMode="multiple"
        defaultValue={["typecheck", "unit"]}
        maxSelections={3}
        choice={choice}
        onConfirm={confirm}
      />
    );
  }
  return (
    <OptionList
      key={choice === undefined ? "open" : "receipt"}
      aria-label="How should I handle the duplicate contacts?"
      options={DUPLICATES}
      choice={choice}
      onConfirm={confirm}
    />
  );
}

export function OptionListUnavailable({ variant = "single" }: Look) {
  return (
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
      selectionMode={variant}
      onConfirm={noop}
    />
  );
}

export function OptionListLimitReached() {
  return (
    <OptionList
      aria-label="Which checks should run before the deploy?"
      options={CHECKS}
      selectionMode="multiple"
      defaultValue={["typecheck", "unit", "lint"]}
      maxSelections={3}
      onConfirm={noop}
    />
  );
}

export function OptionListBelowMinimum() {
  return (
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
  );
}

export function OptionListAnswered({ variant }: Look) {
  const { answer, ...props } = question(variant);
  return <OptionList {...props} choice={answer} />;
}

export function OptionListNothingPicked() {
  return (
    <OptionList
      aria-label="Which checks should run before the deploy?"
      options={CHECKS}
      selectionMode="multiple"
      choice={[]}
    />
  );
}

export function OptionListReadOnly({ variant }: Look) {
  const { answer: _answer, ...props } = question(variant);
  return <OptionList {...props} />;
}

export function OptionListLongOptions({ variant = "single" }: Look) {
  return (
    <OptionList
      aria-label="How should the migration handle threads that fail to import?"
      options={[
        {
          id: "skip",
          label: "Skip threads that fail to import and keep going",
          description:
            "Failed threads are listed in migration-report.json so you can retry them later with pnpm migrate --only-failed.",
        },
        {
          id: "stop",
          label: "Stop the whole migration at the first failure",
          description:
            "Nothing after the failing thread is imported, and the remote store keeps what was already written.",
        },
        {
          id: "retry",
          label: "Retry each failing thread three times before skipping it",
        },
      ]}
      selectionMode={variant}
      onConfirm={noop}
    />
  );
}
