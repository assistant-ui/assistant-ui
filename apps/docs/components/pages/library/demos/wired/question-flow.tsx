"use client";

import { useState } from "react";
import {
  QuestionFlow,
  type QuestionFlowStep,
} from "@/components/assistant-ui/elements/question-flow";
import { WiredThread, useWiredStatus } from "./wired-thread";

const SAVE_MS = 700;

type Interview = {
  prompt: string;
  lead: string;
  steps: readonly QuestionFlowStep[];
  reply: string;
};

const INTERVIEWS: readonly Interview[] = [
  {
    prompt: "Plan a team offsite",
    lead: "A few questions first, so I can shortlist venues.",
    steps: [
      {
        id: "when",
        question: "When should it be?",
        options: [
          { id: "next", label: "Next month" },
          { id: "two", label: "In two months" },
          { id: "quarter", label: "Next quarter" },
        ],
      },
      {
        id: "size",
        question: "How many people are coming?",
        options: [
          { id: "small", label: "Under 10" },
          { id: "mid", label: "10 to 25" },
          { id: "large", label: "Over 25" },
        ],
      },
      {
        id: "matters",
        question: "What matters most?",
        description: "Pick up to two.",
        selectionMode: "multiple",
        maxSelections: 2,
        options: [
          { id: "travel", label: "Short travel" },
          { id: "weather", label: "Good weather" },
          { id: "quiet", label: "A quiet venue" },
          { id: "city", label: "Near a city" },
        ],
      },
    ],
    reply: "Thanks. I'll come back with three venues that fit all of that.",
  },
  {
    prompt: "Set up a new repo",
    lead: "Three quick questions and I'll scaffold it.",
    steps: [
      {
        id: "language",
        question: "Which language?",
        options: [
          { id: "ts", label: "TypeScript" },
          { id: "py", label: "Python" },
          { id: "go", label: "Go" },
        ],
      },
      {
        id: "tooling",
        question: "What should it come with?",
        selectionMode: "multiple",
        options: [
          { id: "lint", label: "Linter" },
          { id: "format", label: "Formatter" },
          { id: "ci", label: "CI workflow" },
          { id: "release", label: "Release script" },
        ],
      },
      {
        id: "license",
        question: "Which license?",
        options: [
          { id: "mit", label: "MIT" },
          { id: "apache", label: "Apache 2.0" },
          { id: "none", label: "None for now" },
        ],
      },
    ],
    reply:
      "Scaffolding it now. The first commit will have everything you picked.",
  },
];

const interviewFor = (prompt: string): Interview =>
  INTERVIEWS.find((entry) => entry.prompt === prompt) ?? {
    prompt,
    lead: "Two questions before I start.",
    steps: [
      {
        id: "depth",
        question: "How thorough should it be?",
        options: [
          { id: "quick", label: "Quick pass" },
          { id: "deep", label: "Deep dive" },
        ],
      },
      {
        id: "format",
        question: "How should I send it?",
        options: [
          { id: "chat", label: "Here in the chat" },
          { id: "doc", label: "As a document" },
        ],
      },
    ],
    reply: "Got it. Starting now.",
  };

const wait = (ms: number) =>
  new Promise<void>((resolve) => setTimeout(resolve, ms));

const STATUS = {
  idle: ["Waiting", "Nothing has been asked yet."],
  asking: [
    "Asking",
    "One question at a time, with Back to change an earlier answer.",
  ],
  answered: ["Answered", "The flow folds into a summary of your answers."],
} as const;

/** Ask for something that needs details and answer the agent's questions one at a time. */
export function WiredQuestionFlow() {
  const [run, setRun] = useState<{
    id: number;
    interview: Interview;
    answered: boolean;
  } | null>(null);
  const phase = !run ? "idle" : run.answered ? "answered" : "asking";
  const [label, note] = STATUS[phase];
  useWiredStatus(label, note);

  return (
    <WiredThread
      starters={INTERVIEWS.map((entry) => entry.prompt)}
      placeholder="Or ask for something else"
      hint="Ask for something that needs details, and the agent asks for them."
      prompt={run?.interview.prompt ?? null}
      running={false}
      onSend={(prompt) =>
        setRun({
          id: (run?.id ?? 0) + 1,
          interview: interviewFor(prompt),
          answered: false,
        })
      }
      onStop={() => undefined}
    >
      {run && (
        <>
          <p className="text-sm leading-relaxed">{run.interview.lead}</p>
          <QuestionFlow
            key={run.id}
            steps={run.interview.steps}
            onComplete={() =>
              wait(SAVE_MS).then(() =>
                setRun(
                  (current) =>
                    current &&
                    (current.id === run.id
                      ? { ...current, answered: true }
                      : current),
                ),
              )
            }
          />
          {run.answered && (
            <p className="fade-in animate-in text-sm leading-relaxed duration-500">
              {run.interview.reply}
            </p>
          )}
        </>
      )}
    </WiredThread>
  );
}
