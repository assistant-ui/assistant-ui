"use client";

import { useEffect, useState } from "react";
import { ReadAloud } from "@/components/assistant-ui/elements/read-aloud";

const noop = () => {};

const WORDS =
  "The converter dropped parts with no text, so the guard now keeps them and the suite passes again.".split(
    " ",
  );
const RATES = [1, 1.25, 1.5, 2] as const;

const LONG_WORDS =
  "The deploy failed because the message converter dropped parts that had no text. Tool results with an empty output were removed before the renderer saw them, so the thread showed a blank bubble and the snapshot tests failed. I added a guard that keeps empty parts, covered the tool result case in a new test, and the full suite passes again on main. The fix is in the latest canary, and the stable release goes out tomorrow morning.".split(
    " ",
  );

const CONTROLS = { words: WORDS, onToggle: noop, onRateChange: noop };

export function ReadAloudLive() {
  const [spokenIndex, setSpokenIndex] = useState(0);
  const [playing, setPlaying] = useState(true);
  const [rateIndex, setRateIndex] = useState(0);
  const rate = RATES[rateIndex] ?? 1;

  useEffect(() => {
    if (!playing) return;
    const id = setInterval(() => {
      setSpokenIndex((current) => (current >= WORDS.length ? 0 : current + 1));
    }, 260 / rate);
    return () => clearInterval(id);
  }, [playing, rate]);

  const totalSeconds = Math.round((WORDS.length * 260) / rate / 1000);
  const elapsedSeconds = Math.round((spokenIndex * 260) / rate / 1000);

  return (
    <ReadAloud
      words={WORDS}
      spokenIndex={spokenIndex}
      playing={playing}
      rate={rate}
      elapsed={`0:${String(elapsedSeconds).padStart(2, "0")}`}
      duration={`0:${String(totalSeconds).padStart(2, "0")}`}
      onToggle={() => setPlaying((current) => !current)}
      onRateChange={() => setRateIndex((i) => (i + 1) % RATES.length)}
    />
  );
}

export function ReadAloudNotStarted() {
  return (
    <ReadAloud
      {...CONTROLS}
      spokenIndex={0}
      playing={false}
      rate={1}
      elapsed="0:00"
      duration="0:05"
    />
  );
}

export function ReadAloudPlaying() {
  return (
    <ReadAloud
      {...CONTROLS}
      spokenIndex={9}
      playing
      rate={1}
      elapsed="0:02"
      duration="0:05"
    />
  );
}

export function ReadAloudPaused() {
  return (
    <ReadAloud
      {...CONTROLS}
      spokenIndex={12}
      playing={false}
      rate={1}
      elapsed="0:03"
      duration="0:05"
    />
  );
}

export function ReadAloudDoubleSpeed() {
  return (
    <ReadAloud
      {...CONTROLS}
      spokenIndex={6}
      playing
      rate={2}
      elapsed="0:01"
      duration="0:02"
    />
  );
}

export function ReadAloudFinished() {
  return (
    <ReadAloud
      {...CONTROLS}
      spokenIndex={WORDS.length}
      playing={false}
      rate={1}
      elapsed="0:05"
      duration="0:05"
    />
  );
}

export function ReadAloudLongAnswer() {
  return (
    <ReadAloud
      {...CONTROLS}
      words={LONG_WORDS}
      spokenIndex={31}
      playing
      rate={1.25}
      elapsed="0:07"
      duration="0:16"
    />
  );
}
