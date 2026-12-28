"use client";

import { useState } from "react";
import { ImageGeneration } from "@/components/assistant-ui/elements/image-generation";
import { WiredThread, useTicks, useWiredStatus } from "./wired-thread";

const RUN_TENTHS = 36;

type Picture = {
  prompt: string;
  /** The prompt the model was sent, shown under the image once it is done. */
  brief: string;
  reply: string;
};

const PICTURES: readonly Picture[] = [
  {
    prompt: "Draw a mountain lake at dawn",
    brief: "A calm mountain lake at dawn",
    reply: "Here is the lake at first light, square at 1024 pixels.",
  },
  {
    prompt: "Make a soft cover for my playlist",
    brief: "Soft dusk gradient, playlist cover",
    reply: "A dusk gradient that reads well at thumbnail size.",
  },
  {
    prompt: "Paint a quiet desert evening",
    brief: "Quiet desert evening, warm haze",
    reply: "The desert in warm evening haze. Regenerate it for another take.",
  },
];

const pictureFor = (prompt: string): Picture =>
  PICTURES.find((picture) => picture.prompt === prompt) ?? {
    prompt,
    brief: prompt,
    reply: "Here is a first take. Regenerate it for another.",
  };

const STATUS = {
  idle: ["Waiting", "No image has been asked for yet."],
  running: ["Generating", "The frame holds its place while the image is made."],
  done: ["Done", "A gradient stands in for the image. Regenerate reruns it."],
  stopped: ["Stopped", "The image was stopped before it was made."],
} as const;

/** Describe a picture, watch it resolve in its frame, and regenerate it. */
export function WiredImageGeneration() {
  const [run, setRun] = useState<{
    id: number;
    picture: Picture;
    /** Bumped by the regenerate button. */
    takes: number;
    stopped: boolean;
  } | null>(null);
  const tick = useTicks(
    run !== null && !run.stopped,
    100,
    `${run?.id}:${run?.takes}`,
    RUN_TENTHS,
  );
  const running = run !== null && !run.stopped && tick < RUN_TENTHS;
  const phase = !run
    ? "idle"
    : run.stopped
      ? "stopped"
      : running
        ? "running"
        : "done";
  const [label, note] = STATUS[phase];
  useWiredStatus(label, note);

  return (
    <WiredThread
      starters={PICTURES.map((picture) => picture.prompt)}
      placeholder="Or describe another picture"
      hint="Describe a picture and it is drawn in place."
      prompt={run?.picture.prompt ?? null}
      running={running}
      onSend={(prompt) =>
        setRun({
          id: (run?.id ?? 0) + 1,
          picture: pictureFor(prompt),
          takes: 0,
          stopped: false,
        })
      }
      onStop={() =>
        setRun((current) => current && { ...current, stopped: true })
      }
    >
      {run &&
        (phase === "stopped" ? (
          <p className="text-muted-foreground text-sm">
            Stopped before the image was made.
          </p>
        ) : (
          <>
            <ImageGeneration
              prompt={run.picture.brief}
              generating={running}
              onRegenerate={() =>
                setRun(
                  (current) =>
                    current && { ...current, takes: current.takes + 1 },
                )
              }
            />
            {!running && (
              <p className="fade-in animate-in text-sm leading-relaxed duration-500">
                {run.picture.reply}
              </p>
            )}
          </>
        ))}
    </WiredThread>
  );
}
