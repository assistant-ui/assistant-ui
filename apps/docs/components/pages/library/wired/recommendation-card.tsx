"use client";

import { useState } from "react";
import { RecommendationCard } from "@/components/assistant-ui/elements/recommendation-card";
import { WiredThread, useWiredStatus } from "./wired-thread";

type Pick = {
  title: string;
  text: string;
  confidence: string;
  accepted: string;
  reply: string;
};

type Advice = {
  prompt: string;
  /** The best pick first, then the alternatives in turn. */
  picks: readonly [Pick, ...Pick[]];
};

const ADVICE: readonly Advice[] = [
  {
    prompt: "Which database should I use?",
    picks: [
      {
        title: "Use Postgres",
        text: "You already run it for billing, and pgvector covers the search you asked about.",
        confidence: "High confidence",
        accepted: "Going with Postgres",
        reply: "I'll add the Postgres client and a first migration.",
      },
      {
        title: "Use SQLite",
        text: "SQLite is one file with no server, and enough while the app runs in one region.",
        confidence: "Medium confidence",
        accepted: "Going with SQLite",
        reply: "I'll set up SQLite with a file next to the app.",
      },
    ],
  },
  {
    prompt: "How should I chart this data?",
    picks: [
      {
        title: "Use a line chart",
        text: "Two years of monthly revenue reads best as one trend, with the launch marked.",
        confidence: "High confidence",
        accepted: "Line chart it is",
        reply: "Here comes the line chart, with the March launch marked.",
      },
      {
        title: "Use a bar chart",
        text: "A bar per quarter is easier to compare, but hides the dip in August.",
        confidence: "Medium confidence",
        accepted: "Bar chart it is",
        reply: "I'll group the months into quarters and draw the bars.",
      },
    ],
  },
  {
    prompt: "Which plan fits our team?",
    picks: [
      {
        title: "Take the Team plan",
        text: "At 14 seats it costs $350 a month and includes the shared workspace you need.",
        confidence: "High confidence",
        accepted: "Team plan picked",
        reply: "I'll draft the upgrade so you can check it before paying.",
      },
      {
        title: "Take the Pro plan",
        text: "Pro seats cost less, but each person would keep their own workspace.",
        confidence: "Low confidence",
        accepted: "Pro plan picked",
        reply: "I'll list the 14 people who need a Pro seat.",
      },
    ],
  },
];

const adviceFor = (prompt: string): Advice =>
  ADVICE.find((entry) => entry.prompt === prompt) ?? {
    prompt,
    picks: [
      {
        title: "Start small",
        text: "Try the simplest version first and see what it teaches you.",
        confidence: "Medium confidence",
        accepted: "Starting small",
        reply: "I'll sketch the simplest version first.",
      },
    ],
  };

const STATUS = {
  idle: ["Waiting", "Nothing has been asked yet."],
  open: [
    "Recommending",
    "The agent makes one pick; Alternatives shows the next best.",
  ],
  accepted: ["Accepted", "The pick is locked in and the agent acts on it."],
} as const;

/** Ask for advice, flip through the alternatives, and accept a pick. */
export function WiredRecommendationCard() {
  const [run, setRun] = useState<{
    id: number;
    advice: Advice;
    index: number;
    accepted: boolean;
  } | null>(null);
  const phase = !run ? "idle" : run.accepted ? "accepted" : "open";
  const [label, note] = STATUS[phase];
  useWiredStatus(label, note);
  const pick = run
    ? (run.advice.picks[run.index] ?? run.advice.picks[0])
    : null;

  return (
    <WiredThread
      starters={ADVICE.map((entry) => entry.prompt)}
      placeholder="Or ask for other advice"
      hint="Ask which way to go and the agent recommends one."
      prompt={run?.advice.prompt ?? null}
      running={false}
      onSend={(prompt) =>
        setRun({
          id: (run?.id ?? 0) + 1,
          advice: adviceFor(prompt),
          index: 0,
          accepted: false,
        })
      }
      onStop={() => undefined}
    >
      {run && pick && (
        <>
          <RecommendationCard
            key={run.id}
            state={run.accepted ? "accepted" : "idle"}
            question={pick.title}
            confidenceLabel={pick.confidence}
            acceptedLabel={pick.accepted}
            onAccept={() =>
              setRun((current) => current && { ...current, accepted: true })
            }
            onAlternatives={() =>
              setRun(
                (current) =>
                  current && {
                    ...current,
                    index: (current.index + 1) % current.advice.picks.length,
                  },
              )
            }
          >
            {pick.text}
          </RecommendationCard>
          {run.accepted && (
            <p className="fade-in animate-in text-sm leading-relaxed duration-500">
              {pick.reply}
            </p>
          )}
        </>
      )}
    </WiredThread>
  );
}
