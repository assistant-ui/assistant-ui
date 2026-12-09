"use client";

import { useState } from "react";
import {
  OptionList,
  type OptionListOption,
} from "@/components/assistant-ui/elements/option-list";
import { WiredThread, useWiredLook, useWiredStatus } from "./wired-thread";

const SAVE_MS = 600;

type Question = {
  prompt: string;
  question: string;
  options: readonly OptionListOption[];
  /** The most a multiple selection may hold. */
  max?: number;
  /** The reply, given the labels picked. */
  reply: (picked: string) => string;
};

const SINGLE: readonly Question[] = [
  {
    prompt: "Pick a database for the app",
    question: "Which database should the app use?",
    options: [
      {
        id: "postgres",
        label: "Postgres",
        description: "Relational, and you already run it for billing",
      },
      {
        id: "sqlite",
        label: "SQLite",
        description: "One file, enough for a single server",
      },
      {
        id: "mongo",
        label: "MongoDB",
        description: "Documents, with no schema to migrate",
      },
    ],
    reply: (picked) =>
      `Going with ${picked}. I'll add the client and a first migration.`,
  },
  {
    prompt: "Choose a font for the site",
    question: "Which typeface should the site use?",
    options: [
      { id: "inter", label: "Inter", description: "Neutral and very legible" },
      {
        id: "plex",
        label: "IBM Plex Sans",
        description: "A little more character",
      },
      {
        id: "gotham",
        label: "Gotham",
        description: "Not licensed for web use",
        disabled: true,
      },
    ],
    reply: (picked) => `${picked} it is. I'll load it from the font files.`,
  },
];

const MULTIPLE: readonly Question[] = [
  {
    prompt: "Pick the checks to run",
    question: "Which checks should run before merge?",
    options: [
      { id: "lint", label: "Lint", description: "About 20 seconds" },
      { id: "types", label: "Typecheck", description: "About 1 minute" },
      { id: "unit", label: "Unit tests", description: "About 3 minutes" },
      { id: "e2e", label: "End-to-end tests", description: "About 9 minutes" },
    ],
    reply: (picked) => `Done. ${picked} will run on every pull request.`,
  },
  {
    prompt: "Choose who to notify",
    question: "Which channels should hear about the release? Pick up to two.",
    options: [
      { id: "eng", label: "#eng" },
      { id: "support", label: "#support" },
      { id: "design", label: "#design" },
      { id: "sales", label: "#sales" },
    ],
    max: 2,
    reply: (picked) => `I'll post the release notes in ${picked}.`,
  },
];

const questionFor = (prompt: string, multiple: boolean): Question =>
  (multiple ? MULTIPLE : SINGLE).find((entry) => entry.prompt === prompt) ?? {
    prompt,
    question: "How should I start?",
    options: [
      { id: "ask", label: "Ask me a few questions first" },
      { id: "draft", label: "Write a first draft now" },
      { id: "examples", label: "Show me examples" },
    ],
    reply: (picked) => `Got it: ${picked}.`,
  };

const wait = (ms: number) =>
  new Promise<void>((resolve) => setTimeout(resolve, ms));

const STATUS = {
  idle: ["Waiting", "Nothing has been asked yet."],
  single: ["Asking", "Picking one option answers the question right away."],
  multiple: ["Asking", "Check as many as fit, then confirm the answer."],
  answered: ["Answered", "The list keeps just what you picked, as a receipt."],
} as const;

/** Ask for something with a choice in it and answer the agent's question from the list. */
export function WiredOptionList() {
  const multiple = useWiredLook() === "multiple";
  const [run, setRun] = useState<{
    id: number;
    multiple: boolean;
    question: Question;
    answer: readonly string[] | null;
  } | null>(null);
  const shown = run?.multiple === multiple ? run : null;
  const phase = !shown
    ? "idle"
    : shown.answer
      ? "answered"
      : multiple
        ? "multiple"
        : "single";
  const [label, note] = STATUS[phase];
  useWiredStatus(label, note);

  const picked = shown?.answer
    ? new Intl.ListFormat("en", { type: "conjunction" }).format(
        shown.question.options
          .filter((option) => shown.answer?.includes(option.id))
          .map((option) => option.label),
      )
    : "";

  return (
    <WiredThread
      starters={(multiple ? MULTIPLE : SINGLE).map((entry) => entry.prompt)}
      placeholder="Or ask for something else"
      hint="Ask for something with a choice in it, and the agent asks back."
      prompt={shown?.question.prompt ?? null}
      running={false}
      onSend={(prompt) =>
        setRun({
          id: (run?.id ?? 0) + 1,
          multiple,
          question: questionFor(prompt, multiple),
          answer: null,
        })
      }
      onStop={() => undefined}
    >
      {shown && (
        <>
          <p className="text-sm leading-relaxed">{shown.question.question}</p>
          <OptionList
            key={shown.id}
            options={shown.question.options}
            selectionMode={multiple ? "multiple" : "single"}
            maxSelections={shown.question.max}
            onConfirm={(ids) =>
              wait(SAVE_MS).then(() =>
                setRun(
                  (current) =>
                    current &&
                    (current.id === shown.id
                      ? { ...current, answer: ids }
                      : current),
                ),
              )
            }
          />
          {shown.answer && (
            <p className="fade-in animate-in text-sm leading-relaxed duration-500">
              {shown.question.reply(picked)}
            </p>
          )}
        </>
      )}
    </WiredThread>
  );
}
