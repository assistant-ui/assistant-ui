"use client";

import { useState } from "react";
import { QuotaBanner } from "@/components/assistant-ui/elements/quota-banner";
import { WiredThread, useTicks, useWiredStatus } from "./wired-thread";

const TICK_MS = 100;
const RUN_TICKS = 16;
const FREE_LIMIT = 50;
const PRO_LIMIT = 500;

type Image = { prompt: string; reply: string };

const IMAGES: readonly Image[] = [
  {
    prompt: "Sketch a fox logo",
    reply: "Here is the fox: two strokes in rust on cream.",
  },
  {
    prompt: "Draw a cat in a spacesuit",
    reply: "Here is the cat, floating past a small blue planet.",
  },
  {
    prompt: "Render the hero image",
    reply:
      "Here is the hero image at 2400 by 1200, with room for the headline.",
  },
];

const imageFor = (prompt: string): Image =>
  IMAGES.find((image) => image.prompt === prompt) ?? {
    prompt,
    reply: "Here is the image.",
  };

const STATUS = {
  idle: ["Waiting", "Each image uses one of the 50 in the free plan."],
  running: ["Making", "The image is being made."],
  done: [
    "Done",
    "The banner counts the image you just made against the quota.",
  ],
  out: [
    "Out",
    "With none left, requests are turned away until the quota resets.",
  ],
  stopped: ["Stopped", "Stopped, though the image still counted."],
  upgraded: [
    "Upgraded",
    "The new plan raises the limit, and the banner follows.",
  ],
} as const;

/** Ask for images until the quota runs low, then run out or upgrade. */
export function WiredQuotaBanner() {
  const [used, setUsed] = useState(46);
  const [limit, setLimit] = useState(FREE_LIMIT);
  const [run, setRun] = useState<{
    id: number;
    image: Image;
    refused: boolean;
    stopped: boolean;
    upgraded: boolean;
  } | null>(null);
  const ticks = useTicks(
    run !== null && !run.refused && !run.stopped,
    TICK_MS,
    run?.id,
    RUN_TICKS,
  );
  const running =
    run !== null && !run.refused && !run.stopped && ticks < RUN_TICKS;
  const phase = !run
    ? "idle"
    : run.upgraded
      ? "upgraded"
      : run.refused
        ? "out"
        : run.stopped
          ? "stopped"
          : running
            ? "running"
            : "done";
  const [label, note] = STATUS[phase];
  useWiredStatus(label, note);

  return (
    <WiredThread
      starters={IMAGES.map((image) => image.prompt)}
      placeholder="Or describe another image"
      hint="Ask for images. You have 4 left in the free plan."
      prompt={run?.image.prompt ?? null}
      running={running}
      onSend={(prompt) => {
        const refused = used >= limit;
        if (!refused) setUsed(used + 1);
        setRun({
          id: (run?.id ?? 0) + 1,
          image: imageFor(prompt),
          refused,
          stopped: false,
          upgraded: false,
        });
      }}
      onStop={() =>
        setRun((current) => current && { ...current, stopped: true })
      }
      aboveComposer={
        run &&
        !running && (
          <QuotaBanner
            used={used}
            limit={limit}
            unit="images"
            resetsIn="6h 12m"
            upgradeLabel={limit === PRO_LIMIT ? "Manage plan" : "Upgrade"}
            onUpgrade={() => {
              if (limit === PRO_LIMIT) return;
              setLimit(PRO_LIMIT);
              setRun((current) => current && { ...current, upgraded: true });
            }}
          />
        )
      }
    >
      {run && (
        <>
          <p className="text-sm leading-relaxed">
            {run.refused
              ? "You are out of images for today, so I can't make this one."
              : run.stopped
                ? "Stopped. The image still counts against your quota."
                : running
                  ? "Making the image."
                  : run.image.reply}
          </p>
          {run.upgraded && (
            <p className="fade-in animate-in text-sm leading-relaxed duration-500">
              You are on Pro now, with 500 images a day.
            </p>
          )}
        </>
      )}
    </WiredThread>
  );
}
