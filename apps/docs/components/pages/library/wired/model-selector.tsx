"use client";

import { useState } from "react";
import {
  ClaudeLogo,
  GeminiLogo,
  OpenAILogo,
} from "@/components/assistant-ui/elements/logos";
import {
  ModelSelectorContent,
  ModelSelectorRoot,
  ModelSelectorTrigger,
  type ModelOption,
} from "@/components/assistant-ui/elements/model-selector.aui";
import { WiredThread, useTicks, useWiredStatus } from "./wired-thread";

const MODELS = [
  {
    id: "claude-sonnet-4-5",
    name: "Claude Sonnet 4.5",
    description: "Careful, explains its reasoning",
    icon: <ClaudeLogo />,
    efforts: true,
  },
  {
    id: "gpt-5",
    name: "GPT-5",
    description: "Short and direct",
    icon: <OpenAILogo />,
  },
  {
    id: "gemini-2-5-pro",
    name: "Gemini 2.5 Pro",
    description: "Lists the options",
    icon: <GeminiLogo />,
  },
] as const satisfies readonly ModelOption[];

type ModelId = (typeof MODELS)[number]["id"];

type Question = {
  prompt: string;
  replies: Record<ModelId, string>;
};

const QUESTIONS: readonly Question[] = [
  {
    prompt: "Name our new budgeting app",
    replies: {
      "claude-sonnet-4-5":
        "Try Ledgerly. It says what the app does in one word.",
      "gpt-5": "Pennywise.",
      "gemini-2-5-pro": "Three options: Ledgerly, Tally, or Keel.",
    },
  },
  {
    prompt: "Should I use Postgres or SQLite?",
    replies: {
      "claude-sonnet-4-5":
        "SQLite, until more than one server writes to it. Moving later is a dump and a restore.",
      "gpt-5": "SQLite for one server, Postgres for more.",
      "gemini-2-5-pro":
        "SQLite for a single app server, Postgres for many writers, or Turso for SQLite at the edge.",
    },
  },
];

const questionFor = (prompt: string): Question =>
  QUESTIONS.find((question) => question.prompt === prompt) ?? {
    prompt,
    replies: {
      "claude-sonnet-4-5": "Here is my take. Switch models to compare.",
      "gpt-5": "Here is a short answer. Switch models to compare.",
      "gemini-2-5-pro": "A few angles on that. Switch models to compare.",
    },
  };

const isModelId = (value: string): value is ModelId =>
  MODELS.some((model) => model.id === value);

const STATUS = {
  idle: ["Waiting", "Nothing has been asked yet."],
  writing: ["Writing", "The answer streams in from the model on the trigger."],
  done: [
    "Answered",
    "Pick another model to hear its answer to the same question.",
  ],
  stopped: ["Stopped", "The answer was stopped partway through."],
} as const;

/** Ask once, then switch the model under the answer to hear another take. */
export function WiredModelSelector() {
  const [model, setModel] = useState<ModelId>(MODELS[0].id);
  const [effort, setEffort] = useState("medium");
  const [run, setRun] = useState<{
    id: number;
    question: Question;
    stoppedAt: number | null;
  } | null>(null);
  const words = run?.question.replies[model].split(" ") ?? [];
  const ticks = useTicks(run !== null && run.stoppedAt === null, 90, run?.id);
  const stopped = run !== null && run.stoppedAt !== null;
  const running = run !== null && !stopped && ticks < words.length;
  const phase = !run
    ? "idle"
    : stopped
      ? "stopped"
      : running
        ? "writing"
        : "done";
  const [label, note] = STATUS[phase];
  useWiredStatus(label, note);
  const ask = (question: Question) =>
    setRun({ id: (run?.id ?? 0) + 1, question, stoppedAt: null });

  return (
    <WiredThread
      starters={QUESTIONS.map((question) => question.prompt)}
      placeholder="Or ask something else"
      hint="Ask something, then switch models under the answer to compare."
      prompt={run?.question.prompt ?? null}
      running={running}
      onSend={(prompt) => ask(questionFor(prompt))}
      onStop={() =>
        setRun((current) => current && { ...current, stoppedAt: ticks })
      }
    >
      {run && (
        <>
          <ModelSelectorRoot
            models={MODELS}
            value={model}
            onValueChange={(next) => {
              if (!isModelId(next) || next === model) return;
              setModel(next);
              ask(run.question);
            }}
            effort={effort}
            onEffortChange={setEffort}
          >
            <ModelSelectorTrigger
              variant="ghost"
              size="sm"
              className="-ms-2.5"
            />
            <ModelSelectorContent />
          </ModelSelectorRoot>
          <p className="text-sm leading-relaxed">
            {words.slice(0, run.stoppedAt ?? ticks).join(" ")}
            {stopped && (
              <span className="text-muted-foreground"> (stopped)</span>
            )}
          </p>
        </>
      )}
    </WiredThread>
  );
}
