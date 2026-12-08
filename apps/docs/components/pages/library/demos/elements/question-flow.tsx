"use client";

import { useEffect, useState } from "react";
import {
  QuestionFlow,
  type QuestionFlowStep,
} from "@/components/assistant-ui/elements/question-flow";

const noop = () => {};

const STEPS: readonly QuestionFlowStep[] = [
  {
    id: "audience",
    question: "Who should receive the project update?",
    options: [
      { id: "team", label: "The project team" },
      { id: "leads", label: "Department leads" },
      { id: "company", label: "The whole company" },
    ],
  },
  {
    id: "topics",
    question: "What should the update cover?",
    description: "Choose everything that belongs in this update.",
    selectionMode: "multiple",
    minSelections: 1,
    options: [
      { id: "milestones", label: "Milestones" },
      { id: "risks", label: "Open risks" },
      { id: "next", label: "What happens next" },
    ],
  },
  {
    id: "timing",
    question: "When should it be sent?",
    options: [
      { id: "today", label: "Today" },
      { id: "monday", label: "Monday morning" },
      { id: "review", label: "After a review" },
    ],
  },
];

export function QuestionFlowLive() {
  const [choice, setChoice] = useState<Record<string, string[]> | undefined>(
    undefined,
  );

  useEffect(() => {
    if (choice === undefined) return;
    const id = setTimeout(() => setChoice(undefined), 2600);
    return () => clearTimeout(id);
  }, [choice]);

  return (
    <QuestionFlow
      key={choice === undefined ? "open" : "receipt"}
      steps={STEPS}
      choice={choice}
      onComplete={(answers) =>
        new Promise<void>((resolve) => {
          setTimeout(() => {
            setChoice(answers);
            resolve();
          }, 700);
        })
      }
    />
  );
}

export function QuestionFlowPrefilled() {
  return (
    <QuestionFlow
      steps={STEPS}
      defaultValue={{ audience: ["leads"], topics: ["milestones", "risks"] }}
      onComplete={noop}
    />
  );
}

export function QuestionFlowMultiplePick() {
  return (
    <QuestionFlow
      steps={[STEPS[1]!]}
      defaultValue={{ topics: ["milestones"] }}
      completeLabel="Send update"
      onComplete={noop}
    />
  );
}

export function QuestionFlowAnswered() {
  return (
    <QuestionFlow
      steps={STEPS}
      choice={{
        audience: ["leads"],
        topics: ["milestones", "risks"],
        timing: ["monday"],
      }}
    />
  );
}

export function QuestionFlowPartialAnswers() {
  return (
    <QuestionFlow
      steps={STEPS.map((step) =>
        step.id === "topics" ? { ...step, minSelections: 0 } : step,
      )}
      choice={{ audience: ["team"], topics: [], timing: ["today"] }}
    />
  );
}

export function QuestionFlowReadOnly() {
  return <QuestionFlow steps={STEPS} />;
}

export function QuestionFlowLongQuestion() {
  return (
    <QuestionFlow
      steps={[
        {
          id: "retention",
          question:
            "How long should archived conversations and their generated files be kept before they are deleted for good?",
          description:
            "This applies to every workspace member, including conversations shared through public links.",
          options: [
            {
              id: "30",
              label: "30 days",
              description: "Matches the default for new workspaces.",
            },
            {
              id: "365",
              label: "One year, then delete the files but keep the text",
            },
            {
              id: "forever",
              label: "Keep everything until an admin deletes it",
            },
          ],
        },
        STEPS[2]!,
      ]}
      onComplete={noop}
    />
  );
}
