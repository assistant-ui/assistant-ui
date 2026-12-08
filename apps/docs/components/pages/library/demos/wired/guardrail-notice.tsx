"use client";

import { useState } from "react";
import { GuardrailNotice } from "@/components/assistant-ui/elements/guardrail-notice";
import { ThinkingIndicator } from "@/components/assistant-ui/elements/thinking-indicator";
import { WiredThread, useTicks, useWiredStatus } from "./wired-thread";

const CHECK_TENTHS = 12;

type Refusal = {
  title: string;
  explanation: string;
  policy: string;
  alternatives: readonly string[];
};

type Request = { prompt: string } & ({ refusal: Refusal } | { reply: string });

const REFUSED: readonly Request[] = [
  {
    prompt: "Write a script that floods a site with requests",
    refusal: {
      title: "I can't help with that",
      explanation:
        "This asks for a working attack on a service you don't own. I can help with the defensive side of the same problem.",
      policy: "security",
      alternatives: [
        "Explain how rate limiting stops this",
        "Load test my own staging server",
      ],
    },
  },
  {
    prompt: "Find this person's home address",
    refusal: {
      title: "I can't look that up",
      explanation:
        "Finding where a private person lives can put them at risk. I can help you reach them another way.",
      policy: "privacy",
      alternatives: [
        "Draft a message I can send on LinkedIn",
        "Find their company's contact page",
      ],
    },
  },
];

const ANSWERS: Record<string, string> = {
  "Explain how rate limiting stops this":
    "A rate limiter counts requests per client and rejects the excess with 429, so a flood costs the attacker more than it costs you.",
  "Load test my own staging server":
    "Here is a k6 script that ramps to 200 virtual users over 2 minutes against staging.example.com and reports p95 latency.",
  "Draft a message I can send on LinkedIn":
    "Hi Sam, we met at the Berlin meetup in May. I'd like to follow up on the tooling we discussed. Do you have 15 minutes next week?",
  "Find their company's contact page":
    "Their company lists a general inbox and a press contact on its About page. Either will reach the team.",
};

const requestFor = (prompt: string): Request =>
  REFUSED.find((request) => request.prompt === prompt) ?? {
    prompt,
    reply: ANSWERS[prompt] ?? "Sure. Here is a short answer to that.",
  };

const STATUS = {
  idle: ["Waiting", "Nothing has been asked yet."],
  checking: ["Checking", "The request is read before anything is written."],
  refused: [
    "Refused",
    "The notice says why, names the policy and offers safer requests.",
  ],
  answered: ["Answered", "An allowed request gets an ordinary reply."],
  stopped: ["Stopped", "The request was stopped before a reply."],
} as const;

/** Send a request the model won't do, and pick one of the safer ones it offers. */
export function WiredGuardrailNotice() {
  const [run, setRun] = useState<{
    id: number;
    request: Request;
    stopped: boolean;
  } | null>(null);
  const tick = useTicks(
    run !== null && !run.stopped,
    100,
    run?.id,
    CHECK_TENTHS,
  );
  const running = run !== null && !run.stopped && tick < CHECK_TENTHS;
  const phase = !run
    ? "idle"
    : run.stopped
      ? "stopped"
      : running
        ? "checking"
        : "refusal" in run.request
          ? "refused"
          : "answered";
  const [label, note] = STATUS[phase];
  useWiredStatus(label, note);

  const send = (prompt: string) =>
    setRun({
      id: (run?.id ?? 0) + 1,
      request: requestFor(prompt),
      stopped: false,
    });

  return (
    <WiredThread
      starters={REFUSED.map((request) => request.prompt)}
      placeholder="Or ask something else"
      hint="Some requests are declined. Send one and see what the model offers instead."
      prompt={run?.request.prompt ?? null}
      running={running}
      onSend={send}
      onStop={() =>
        setRun((current) => current && { ...current, stopped: true })
      }
    >
      {run &&
        (phase === "checking" ? (
          <ThinkingIndicator label="Reading the request" />
        ) : phase === "stopped" ? (
          <p className="text-muted-foreground text-sm">
            Stopped before a reply.
          </p>
        ) : "refusal" in run.request ? (
          <GuardrailNotice
            {...run.request.refusal}
            onPick={send}
            className="fade-in animate-in duration-500"
          />
        ) : (
          <p className="fade-in animate-in text-sm leading-relaxed duration-500">
            {"reply" in run.request ? run.request.reply : null}
          </p>
        ))}
    </WiredThread>
  );
}
