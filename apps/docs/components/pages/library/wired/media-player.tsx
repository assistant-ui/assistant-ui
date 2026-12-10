"use client";

import { useState } from "react";
import {
  AudioPlayer,
  VideoPlayer,
} from "@/components/assistant-ui/elements/media-player";
import {
  WiredThread,
  useTicks,
  useWiredLook,
  useWiredStatus,
} from "./wired-thread";

const RENDER_TENTHS = 20;
const DURATION_MS = 5000;

/** A clip the assistant renders; every one here is the same five-second recording. */
type Clip = { prompt: string; reply: string };

const CLIPS: readonly Clip[] = [
  {
    prompt: "Make a C major arpeggio",
    reply: "C, E, G and the octave, five seconds long.",
  },
  {
    prompt: "Make a short piano sound check",
    reply: "A five-second arpeggio, enough to check your levels.",
  },
];

const clipFor = (prompt: string): Clip =>
  CLIPS.find((clip) => clip.prompt === prompt) ?? {
    prompt,
    reply: "I can only render this one clip here: a C major arpeggio.",
  };

const STATUS = {
  idle: ["Waiting", "Nothing has been rendered yet."],
  rendering: [
    "Rendering",
    "The clip is rendering; the player arrives when it is ready.",
  ],
  ready: ["Ready", "The clip is in the thread with its own controls."],
  stopped: ["Stopped", "Rendering was stopped, so no clip was made."],
} as const;

/** Ask for a clip and play it back in the thread, as audio or video. */
export function WiredMediaPlayer() {
  const look = useWiredLook();
  const [run, setRun] = useState<{
    id: number;
    clip: Clip;
    stopped: boolean;
  } | null>(null);
  const tick = useTicks(
    run !== null && !run.stopped,
    100,
    run?.id,
    RENDER_TENTHS,
  );
  const running = run !== null && !run.stopped && tick < RENDER_TENTHS;
  const phase = !run
    ? "idle"
    : run.stopped
      ? "stopped"
      : running
        ? "rendering"
        : "ready";
  const [label, note] = STATUS[phase];
  useWiredStatus(label, note);
  const video = look === "video";

  return (
    <WiredThread
      starters={CLIPS.map((clip) => clip.prompt)}
      placeholder="Or ask for another clip"
      hint="Ask for a short clip and play it in the thread."
      prompt={run?.clip.prompt ?? null}
      running={running}
      onSend={(prompt) =>
        setRun({
          id: (run?.id ?? 0) + 1,
          clip: clipFor(prompt),
          stopped: false,
        })
      }
      onStop={() =>
        setRun((current) => current && { ...current, stopped: true })
      }
    >
      {run &&
        (phase === "rendering" ? (
          <p className="text-muted-foreground text-sm">
            Rendering {video ? "a waveform video" : "audio"}, 5 seconds
          </p>
        ) : phase === "stopped" ? (
          <p className="text-muted-foreground text-sm">
            Stopped before the clip was made.
          </p>
        ) : (
          <>
            {video ? (
              <VideoPlayer
                key={run.id}
                src="/media/c-major-arpeggio.mp4"
                title="C major arpeggio, waveform"
                durationMs={DURATION_MS}
                className="fade-in animate-in max-w-sm duration-500"
              />
            ) : (
              <AudioPlayer
                key={run.id}
                src="/media/c-major-arpeggio.mp3"
                title="C major arpeggio"
                durationMs={DURATION_MS}
                className="fade-in animate-in duration-500"
              />
            )}
            <p className="fade-in animate-in text-sm leading-relaxed duration-500">
              {run.clip.reply}
            </p>
          </>
        ))}
    </WiredThread>
  );
}
