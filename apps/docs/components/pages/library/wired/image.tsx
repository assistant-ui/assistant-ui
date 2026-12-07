"use client";

import { useState } from "react";
import { Image } from "@/components/assistant-ui/elements/image";
import { WiredThread, useTicks, useWiredStatus } from "./wired-thread";

const RUN_TENTHS = 28;

type Picture = {
  prompt: string;
  filename: string;
  /** Null when the provider refuses to make it. */
  image: string | null;
  reply: string;
};

const PICTURES: readonly Picture[] = [
  {
    prompt: "Make a mountain wallpaper",
    filename: "mountain-wallpaper.jpg",
    image:
      "https://images.unsplash.com/photo-1506905925346-21bda4d32df4?w=800&q=80",
    reply: "Here it is. Click the image to see it full size.",
  },
  {
    prompt: "Show a lake at dusk",
    filename: "lake-at-dusk.jpg",
    image:
      "https://images.unsplash.com/photo-1501785888041-af3ef285b470?w=800&q=80",
    reply: "A lake with the last light on the ridge behind it.",
  },
  {
    prompt: "Draw a famous cartoon mouse",
    filename: "cartoon-mouse.png",
    image: null,
    reply: "That character is trademarked. Describe your own mouse instead.",
  },
];

const pictureFor = (prompt: string): Picture =>
  PICTURES.find((picture) => picture.prompt === prompt) ?? {
    ...PICTURES[0]!,
    prompt,
    reply: "Here is a first take. Say what to change and I will redo it.",
  };

const STATUS = {
  idle: ["Waiting", "Nothing has been asked for yet."],
  generating: ["Generating", "A spinner holds the image's place."],
  done: ["Done", "The image is ready; click it to zoom."],
  blocked: ["Blocked", "The provider refused, so the image says why instead."],
  stopped: ["Stopped", "Generation was stopped before the image was ready."],
} as const;

/** Ask for a picture and watch the image part go from generating to shown, or blocked. */
export function WiredImage() {
  const [run, setRun] = useState<{
    id: number;
    picture: Picture;
    stopped: boolean;
  } | null>(null);
  const tick = useTicks(run !== null && !run.stopped, 100, run?.id, RUN_TENTHS);
  const running = run !== null && !run.stopped && tick < RUN_TENTHS;
  const phase = !run
    ? "idle"
    : run.stopped
      ? "stopped"
      : running
        ? "generating"
        : run.picture.image === null
          ? "blocked"
          : "done";
  const [label, note] = STATUS[phase];
  useWiredStatus(label, note);

  return (
    <WiredThread
      starters={PICTURES.map((picture) => picture.prompt)}
      placeholder="Or describe a picture"
      hint="Ask for a picture and the image holds its place until it is made."
      prompt={run?.picture.prompt ?? null}
      running={running}
      onSend={(prompt) =>
        setRun({
          id: (run?.id ?? 0) + 1,
          picture: pictureFor(prompt),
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
            Stopped before the image was ready.
          </p>
        ) : (
          <>
            <Image
              type="image"
              image={run.picture.image ?? ""}
              filename={run.picture.filename}
              status={
                phase === "generating"
                  ? { type: "running" }
                  : phase === "blocked"
                    ? { type: "incomplete", reason: "content-filter" }
                    : { type: "complete" }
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
