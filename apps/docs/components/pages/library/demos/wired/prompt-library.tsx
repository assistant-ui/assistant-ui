"use client";

import { useState } from "react";
import {
  PromptLibrary,
  type SavedPrompt,
} from "@/components/assistant-ui/elements/prompt-library";
import { WiredThread, useTicks, useWiredStatus } from "./wired-thread";

const REPLY_TENTHS = 20;

const PROMPTS: readonly SavedPrompt[] = [
  {
    id: "review",
    name: "Review this PR",
    body: "Review {branch} against the repo conventions. Judge whether it should exist before checking correctness.",
    variables: ["branch"],
  },
  {
    id: "changeset",
    name: "Write a changeset",
    body: "Write a patch changeset for {package} in lowercase, one line.",
    variables: ["package"],
  },
  {
    id: "explain",
    name: "Explain this file",
    body: "Explain what this file does and which invariants it protects.",
    variables: [],
  },
];

/** What each prompt fills its variables with, and what the model answers. */
const FILLED: Record<
  string,
  { values: Record<string, string>; reply: string }
> = {
  review: {
    values: { branch: "fix/draft-restore" },
    reply:
      "fix/draft-restore should exist: it fixes a real data loss. One problem: the test never switches back to the first thread.",
  },
  changeset: {
    values: { package: "@assistant-ui/react" },
    reply:
      '---\n"@assistant-ui/react": patch\n---\n\nfix: keep the draft when switching threads',
  },
  explain: {
    values: {},
    reply:
      "composer-draft.ts keeps one unsent draft per thread. Its invariant: a draft is cleared only by a send or an explicit discard.",
  },
};

const fill = (prompt: SavedPrompt) =>
  prompt.variables.reduce(
    (body, variable) =>
      body.replace(
        `{${variable}}`,
        FILLED[prompt.id]?.values[variable] ?? variable,
      ),
    prompt.body,
  );

const STARTERS = [
  { prompt: "Find my review prompt", query: "review" },
  { prompt: "Show my saved prompts", query: "" },
] as const;

const STATUS = {
  idle: ["Waiting", "No saved prompt has been asked for yet."],
  choosing: [
    "Choosing",
    "Arrow through the saved prompts and press Enter or double-click to use one.",
  ],
  running: [
    "Running",
    "The saved prompt was sent with its variables filled in.",
  ],
  done: ["Done", "The saved prompt got its answer."],
  stopped: ["Stopped", "The reply was stopped before it finished."],
} as const;

/** Ask for a saved prompt, pick it from the library, and send it with its variables filled. */
export function WiredPromptLibrary() {
  const [run, setRun] = useState<{
    id: number;
    prompt: string;
    query: string;
    selectedId: string;
    sent: SavedPrompt | null;
    stopped: boolean;
  } | null>(null);
  const sent = run?.sent ?? null;
  const ticks = useTicks(
    sent !== null && !run?.stopped,
    100,
    `${run?.id}-${sent?.id}`,
    REPLY_TENTHS,
  );
  const running = sent !== null && !run?.stopped && ticks < REPLY_TENTHS;
  const phase = !run
    ? "idle"
    : run.stopped
      ? "stopped"
      : !run.sent
        ? "choosing"
        : running
          ? "running"
          : "done";
  const [label, note] = STATUS[phase];
  useWiredStatus(label, note);
  const update = (patch: Partial<NonNullable<typeof run>>) =>
    setRun((current) => current && { ...current, ...patch });

  return (
    <WiredThread
      starters={STARTERS.map((starter) => starter.prompt)}
      placeholder="Or search your prompts"
      hint="Ask for one of your saved prompts and send it from the library."
      prompt={sent ? fill(sent) : (run?.prompt ?? null)}
      running={running}
      onSend={(prompt) => {
        const query =
          STARTERS.find((starter) => starter.prompt === prompt)?.query ??
          prompt;
        setRun({
          id: (run?.id ?? 0) + 1,
          prompt,
          query,
          selectedId:
            PROMPTS.find((saved) =>
              saved.name.toLowerCase().includes(query.toLowerCase()),
            )?.id ?? "",
          sent: null,
          stopped: false,
        });
      }}
      onStop={() => update({ stopped: true })}
    >
      {run &&
        (phase === "choosing" ? (
          <PromptLibrary
            prompts={PROMPTS}
            query={run.query}
            selectedId={run.selectedId}
            onQueryChange={(query) => update({ query })}
            onSelect={(selectedId) => update({ selectedId })}
            onInsert={(id) =>
              update({ sent: PROMPTS.find((saved) => saved.id === id) ?? null })
            }
            className="fade-in slide-in-from-bottom-1 animate-in duration-500"
          />
        ) : phase === "running" ? (
          <p className="text-muted-foreground text-sm">Working on it</p>
        ) : phase === "stopped" ? (
          <p className="text-muted-foreground text-sm">
            Stopped before it finished.
          </p>
        ) : (
          <p className="fade-in animate-in text-sm leading-relaxed whitespace-pre-wrap duration-500">
            {sent && FILLED[sent.id]?.reply}
          </p>
        ))}
    </WiredThread>
  );
}
