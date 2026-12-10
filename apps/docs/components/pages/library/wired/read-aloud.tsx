"use client";

import { useState } from "react";
import { ReadAloud } from "@/components/assistant-ui/elements/read-aloud";
import { WiredThread, useTicks, useWiredStatus } from "./wired-thread";

const WORD_MS = 260;
const RATES = [1, 1.25, 1.5, 2] as const;

/** An answer the reader wants to hear rather than read. */
type Answer = { prompt: string; text: string };

const ANSWERS: readonly Answer[] = [
  {
    prompt: "Read me the test summary",
    text: "The converter dropped parts with no text, so the guard now keeps them and the suite passes again.",
  },
  {
    prompt: "Read me today's standup",
    text: "Mara shipped the billing fix, Max is on the flaky upload test, and the release moves to Thursday.",
  },
];

const answerFor = (prompt: string): Answer =>
  ANSWERS.find((answer) => answer.prompt === prompt) ?? {
    prompt,
    text: `You asked: ${prompt}. Here is the answer, read aloud one word at a time.`,
  };

const clock = (ms: number) => {
  const seconds = Math.round(ms / 1000);
  return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")}`;
};

const STATUS = {
  idle: ["Waiting", "Nothing has been read aloud yet."],
  playing: ["Playing", "The word being spoken is highlighted as it goes."],
  paused: ["Paused", "Playback is paused on the word it reached."],
  done: ["Done", "The whole answer has been read. Play starts it over."],
} as const;

/** Ask for an answer read aloud and follow the spoken word, pausing or speeding it up. */
export function WiredReadAloud() {
  const [run, setRun] = useState<{
    id: number;
    answer: Answer;
    playing: boolean;
  } | null>(null);
  const [rateIndex, setRateIndex] = useState(0);
  const rate = RATES[rateIndex] ?? 1;
  const words = run?.answer.text.split(" ") ?? [];
  const ticks = useTicks(
    run?.playing ?? false,
    WORD_MS / rate,
    run?.id,
    words.length,
  );
  const spoken = Math.min(ticks, words.length);
  const done = run !== null && spoken >= words.length;
  const playing = run !== null && run.playing && !done;
  const phase = !run ? "idle" : done ? "done" : playing ? "playing" : "paused";
  const [label, note] = STATUS[phase];
  useWiredStatus(label, note);
  const toggle = () =>
    setRun(
      (current) =>
        current &&
        (done
          ? { ...current, id: current.id + 1, playing: true }
          : { ...current, playing: !current.playing }),
    );

  return (
    <WiredThread
      starters={ANSWERS.map((answer) => answer.prompt)}
      placeholder="Or ask for something to hear"
      hint="Ask for an answer to be read aloud."
      prompt={run?.answer.prompt ?? null}
      running={playing}
      onSend={(prompt) =>
        setRun({
          id: (run?.id ?? 0) + 1,
          answer: answerFor(prompt),
          playing: true,
        })
      }
      onStop={toggle}
    >
      {run && (
        <ReadAloud
          words={words}
          spokenIndex={spoken}
          playing={playing}
          rate={rate}
          elapsed={clock((spoken * WORD_MS) / rate)}
          duration={clock((words.length * WORD_MS) / rate)}
          onToggle={toggle}
          onRateChange={() => setRateIndex((i) => (i + 1) % RATES.length)}
          className="fade-in slide-in-from-bottom-1 animate-in duration-500"
        />
      )}
    </WiredThread>
  );
}
