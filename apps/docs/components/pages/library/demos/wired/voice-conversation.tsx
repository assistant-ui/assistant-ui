"use client";

import { useState } from "react";
import {
  VoiceConversation,
  type VoiceMode,
  type VoiceTurn,
} from "@/components/assistant-ui/elements/voice-conversation";
import { WiredThread, useTicks, useWiredStatus } from "./wired-thread";

/** Where each mode ends, in tenths of a second from the start of the call. */
const CONNECTED = 10;
const HEARD = 30;
const THOUGHT = 42;
const SPOKEN = 74;

/** A question asked out loud, and the answer spoken back. */
type Call = { prompt: string; question: string; answer: string };

const CALLS: readonly Call[] = [
  {
    prompt: "Ask about the deploy by voice",
    question: "What broke in the last deploy?",
    answer:
      "The converter dropped empty parts. I pushed a guard and the deploy is green.",
  },
  {
    prompt: "Ask about the calendar by voice",
    question: "What's left on my calendar today?",
    answer: "Two things: design review at 3 and a call with Mara at 4:30.",
  },
];

const callFor = (prompt: string): Call =>
  CALLS.find((call) => call.prompt === prompt) ?? {
    prompt,
    question: prompt,
    answer: "Heard you. Here is the short answer, spoken back.",
  };

const STATUS = {
  idle: ["Waiting", "No voice chat has been started yet."],
  connecting: ["Connecting", "The mic is opening."],
  listening: ["Listening", "The orb follows your voice while you speak."],
  thinking: [
    "Thinking",
    "You stopped talking, so the answer is being worked out.",
  ],
  speaking: [
    "Speaking",
    "The reply plays out loud. Tap the orb to interrupt it.",
  ],
  interrupted: [
    "Interrupted",
    "You cut the reply off, so it is listening again.",
  ],
  waiting: [
    "Your turn",
    "The reply finished and it is listening for you again.",
  ],
  ended: ["Ended", "The call ended and the transcript stays in the thread."],
} as const;

/** Start a voice chat, ask out loud, and hear the answer, interrupting it if you like. */
export function WiredVoiceConversation() {
  const [run, setRun] = useState<{
    id: number;
    call: Call;
    muted: boolean;
    /** The tick the reply was cut off at, or null. */
    interruptedAt: number | null;
    ended: boolean;
  } | null>(null);
  const ticks = useTicks(run !== null && !run.ended, 100, run?.id);
  const at = run?.interruptedAt ?? ticks;
  const mode: VoiceMode =
    at < CONNECTED
      ? "connecting"
      : at < HEARD
        ? "listening"
        : at < THOUGHT
          ? "thinking"
          : at < SPOKEN && run?.interruptedAt === null
            ? "speaking"
            : "listening";
  const answer = run?.call.answer.split(" ") ?? [];
  const said = Math.round(
    (answer.length * Math.min(at - THOUGHT, SPOKEN - THOUGHT)) /
      (SPOKEN - THOUGHT),
  );
  const transcript: VoiceTurn[] = run
    ? [
        ...(at >= HEARD
          ? [{ id: "you", role: "user" as const, text: run.call.question }]
          : []),
        ...(said > 0
          ? [
              {
                id: "ai",
                role: "assistant" as const,
                text: answer.slice(0, said).join(" "),
              },
            ]
          : []),
      ]
    : [];
  const phase = !run
    ? "idle"
    : run.ended
      ? "ended"
      : run.interruptedAt !== null && at >= THOUGHT
        ? "interrupted"
        : at >= SPOKEN
          ? "waiting"
          : mode;
  const [label, note] = STATUS[phase];
  useWiredStatus(label, note);
  const update = (patch: Partial<NonNullable<typeof run>>) =>
    setRun((current) => current && { ...current, ...patch });
  const live = mode === "listening" || mode === "speaking";

  return (
    <WiredThread
      starters={CALLS.map((call) => call.prompt)}
      placeholder="Or type what you would say"
      hint="Start a voice chat and ask your question out loud."
      prompt={run?.call.prompt ?? null}
      running={run !== null && !run.ended}
      onSend={(prompt) =>
        setRun({
          id: (run?.id ?? 0) + 1,
          call: callFor(prompt),
          muted: false,
          interruptedAt: null,
          ended: false,
        })
      }
      onStop={() => update({ ended: true })}
    >
      {run && (
        <>
          <VoiceConversation
            mode={mode}
            amplitude={
              live && !run.ended
                ? 0.35 + Math.abs(Math.sin(ticks * 0.7)) * 0.6
                : 0.15
            }
            transcript={transcript}
            muted={run.muted}
            onToggleMute={() => update({ muted: !run.muted })}
            onInterrupt={() => update({ interruptedAt: ticks })}
            onEnd={() => update({ ended: true })}
            className="fade-in slide-in-from-bottom-1 animate-in w-full duration-500"
          />
          {run.ended && (
            <p className="text-muted-foreground text-sm">Call ended.</p>
          )}
        </>
      )}
    </WiredThread>
  );
}
