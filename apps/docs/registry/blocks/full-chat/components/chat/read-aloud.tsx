"use client";

import { useAui } from "@assistant-ui/react";
import { useEffect, useMemo, useRef, useState } from "react";
import { ReadAloud } from "@/components/assistant-ui/elements/read-aloud";

const RATES = [1, 1.25, 1.5, 2];
/** Average speaking pace at 1×, for the length shown before playback. */
const WORDS_PER_SECOND = 2.6;

const clock = (seconds: number) =>
  `${Math.floor(seconds / 60)}:${String(Math.floor(seconds % 60)).padStart(2, "0")}`;

/** Where each word begins in the text, for following the voice along. */
function wordStarts(text: string, words: readonly string[]) {
  const starts: number[] = [];
  let at = 0;
  for (const word of words) {
    const index = text.indexOf(word, at);
    starts.push(index);
    at = index + word.length;
  }
  return starts;
}

/** Reads the reply with the browser's voice, following along word by word. */
export function ReplyReadAloud({ onEnd }: { onEnd: () => void }) {
  const aui = useAui();
  const [text] = useState(() =>
    aui.message().getCopyText().replace(/[`*#]/g, ""),
  );
  const words = useMemo(() => text.split(/\s+/).filter(Boolean), [text]);
  const starts = useMemo(() => wordStarts(text, words), [text, words]);
  const [playing, setPlaying] = useState(false);
  const [spoken, setSpoken] = useState(-1);
  const [rate, setRate] = useState(1);
  const [elapsed, setElapsed] = useState(0);
  const from = useRef(0);

  const speak = (wordIndex: number, speed: number) => {
    const synth = window.speechSynthesis;
    synth.cancel();
    const offset = starts[wordIndex] ?? 0;
    const utterance = new SpeechSynthesisUtterance(text.slice(offset));
    utterance.rate = speed;
    from.current = offset;
    utterance.onboundary = (event) => {
      if (event.name !== "word") return;
      const char = from.current + event.charIndex;
      let index = 0;
      while (index + 1 < starts.length && starts[index + 1]! <= char) index++;
      setSpoken(index);
    };
    utterance.onend = () => {
      setPlaying(false);
      setSpoken(words.length - 1);
    };
    synth.speak(utterance);
    setPlaying(true);
  };

  useEffect(() => {
    if (!("speechSynthesis" in window)) return;
    const timer = setTimeout(() => speak(0, 1), 0);
    return () => {
      clearTimeout(timer);
      window.speechSynthesis.cancel();
    };
    // Starts once, when the player opens.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (!playing) return;
    const timer = setInterval(() => setElapsed((value) => value + 0.25), 250);
    return () => clearInterval(timer);
  }, [playing]);

  const duration = words.length / (WORDS_PER_SECOND * rate);

  return (
    <ReadAloud
      className="max-w-none"
      words={words}
      spokenIndex={spoken}
      playing={playing}
      rate={rate}
      elapsed={clock(Math.min(elapsed, duration))}
      duration={clock(duration)}
      onToggle={() => {
        const synth = window.speechSynthesis;
        if (playing) {
          synth.pause();
          setPlaying(false);
        } else if (synth.paused) {
          synth.resume();
          setPlaying(true);
        } else if (spoken >= words.length - 1) {
          setElapsed(0);
          speak(0, rate);
        } else {
          speak(Math.max(0, spoken), rate);
        }
      }}
      onRateChange={() => {
        const next = RATES[(RATES.indexOf(rate) + 1) % RATES.length]!;
        setRate(next);
        if (playing) speak(Math.max(0, spoken), next);
      }}
      onKeyDown={(event) => {
        if (event.key === "Escape") onEnd();
      }}
    />
  );
}
