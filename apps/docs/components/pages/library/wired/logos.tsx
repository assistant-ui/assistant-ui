"use client";

import { useState, type ComponentType } from "react";
import {
  ClaudeLogo,
  GeminiLogo,
  OpenAILogo,
  type LogoProps,
} from "@/components/assistant-ui/elements/logos";
import { WiredThread, useTicks, useWiredStatus } from "./wired-thread";

type Reply = {
  prompt: string;
  /** The model that answers and its mark; none when the prompt names no model. */
  model?: { name: string; Logo: ComponentType<LogoProps> };
  text: string;
};

const REPLIES: readonly Reply[] = [
  {
    prompt: "Ask Claude for a haiku about deploys",
    model: { name: "Claude", Logo: ClaudeLogo },
    text: "Green checks down the line. Friday, four fifty-nine pm. Merge, and walk away.",
  },
  {
    prompt: "Ask ChatGPT to name my cat",
    model: { name: "ChatGPT", Logo: OpenAILogo },
    text: "Biscuit, if she is round. Pixel, if she is fast. Admiral, if she runs the house.",
  },
  {
    prompt: "Ask Gemini for a fact about octopuses",
    model: { name: "Gemini", Logo: GeminiLogo },
    text: "An octopus has three hearts, and one of them stops beating while it swims.",
  },
];

const replyFor = (prompt: string): Reply => {
  const exact = REPLIES.find((reply) => reply.prompt === prompt);
  if (exact) return exact;
  const named = REPLIES.find(
    (reply) =>
      reply.model &&
      prompt.toLowerCase().includes(reply.model.name.toLowerCase()),
  )?.model;
  return named
    ? {
        model: named,
        prompt,
        text: `${named.name} here. This reply is mine, so it carries my mark.`,
      }
    : {
        prompt,
        text: "No model was named, so no mark heads this reply. Name Claude, ChatGPT or Gemini to see one.",
      };
};

const STATUS = {
  idle: ["Waiting", "No model has been asked yet."],
  writing: ["Writing", "The provider's mark says who is answering."],
  done: ["Answered", "Each reply carries the mark of the model that wrote it."],
  stopped: ["Stopped", "The reply was stopped partway through."],
} as const;

/** Ask a named model and see its mark on the reply it writes. */
export function WiredLogos() {
  const [run, setRun] = useState<{
    id: number;
    reply: Reply;
    stoppedAt: number | null;
  } | null>(null);
  const words = run?.reply.text.split(" ") ?? [];
  const ticks = useTicks(
    run !== null && run.stoppedAt === null,
    90,
    run?.id,
    words.length,
  );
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

  return (
    <WiredThread
      starters={REPLIES.map((reply) => reply.prompt)}
      placeholder="Or name a model and ask"
      hint="Ask one of the models by name. Its mark heads the reply."
      prompt={run?.reply.prompt ?? null}
      running={running}
      onSend={(prompt) =>
        setRun({
          id: (run?.id ?? 0) + 1,
          reply: replyFor(prompt),
          stoppedAt: null,
        })
      }
      onStop={() =>
        setRun((current) => current && { ...current, stoppedAt: ticks })
      }
    >
      {run && (
        <>
          {run.reply.model && (
            <div className="flex items-center gap-2 text-sm font-medium">
              <run.reply.model.Logo
                className={running ? "size-4 animate-pulse" : "size-4"}
              />
              {run.reply.model.name}
            </div>
          )}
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
