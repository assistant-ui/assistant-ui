"use client";

import { useState } from "react";
import {
  MapAnswer,
  type MapPin,
} from "@/components/assistant-ui/elements/map-answer";
import { WiredThread, useTicks, useWiredStatus } from "./wired-thread";

const PIN_MS = 500;

/** A question answered with places on a map. */
type Places = {
  prompt: string;
  pins: readonly MapPin[];
  /** Whether the pins are stops on one walk, drawn as a route. */
  route: boolean;
  reply: string;
};

const PLACES: readonly Places[] = [
  {
    prompt: "Plan a walk from the Ferry Building",
    pins: [
      { id: "a", label: "Ferry Building", detail: "start", x: 22, y: 68 },
      { id: "b", label: "Salesforce Park", detail: "8 min", x: 48, y: 44 },
      { id: "c", label: "Yerba Buena Gardens", detail: "14 min", x: 74, y: 26 },
    ],
    route: true,
    reply: "About 22 minutes on foot. Salesforce Park is up a short escalator.",
  },
  {
    prompt: "Coffee near Union Square",
    pins: [
      { id: "a", label: "Sightglass", detail: "0.3 mi", x: 30, y: 30 },
      {
        id: "b",
        label: "Blue Bottle Mint Plaza",
        detail: "0.4 mi",
        x: 62,
        y: 58,
      },
      { id: "c", label: "Saint Frank", detail: "0.9 mi", x: 82, y: 22 },
      { id: "d", label: "Réveille", detail: "1.1 mi", x: 18, y: 80 },
    ],
    route: false,
    reply: "Sightglass is closest. Pick a pin to see the others.",
  },
];

const placesFor = (prompt: string): Places =>
  PLACES.find((places) => places.prompt === prompt) ?? {
    prompt,
    pins: [
      { id: "a", label: "Closest match", detail: "0.2 mi", x: 40, y: 40 },
      { id: "b", label: "Next closest", detail: "0.6 mi", x: 70, y: 64 },
    ],
    route: false,
    reply: "Two places matched. Pick one for details.",
  };

const STATUS = {
  idle: ["Waiting", "No place has been asked about yet."],
  placing: ["Placing", "Pins drop on the map as each place is found."],
  done: ["Done", "Every place is pinned; pick a pin or a row to focus it."],
  stopped: ["Stopped", "The search was stopped with some places unpinned."],
} as const;

/** Ask where to go and get the places pinned, then pick one. */
export function WiredMapAnswer() {
  const [run, setRun] = useState<{
    id: number;
    places: Places;
    stoppedAt: number | null;
    activeId: string;
  } | null>(null);
  const ticks = useTicks(
    run !== null && run.stoppedAt === null,
    PIN_MS,
    run?.id,
    (run?.places.pins.length ?? 1) - 1,
  );
  const total = run?.places.pins.length ?? 0;
  const shown = Math.min((run?.stoppedAt ?? ticks) + 1, total);
  const running = run !== null && run.stoppedAt === null && ticks < total - 1;
  const phase = !run
    ? "idle"
    : run.stoppedAt !== null
      ? "stopped"
      : running
        ? "placing"
        : "done";
  const [label, note] = STATUS[phase];
  useWiredStatus(label, note);
  const pins = run?.places.pins.slice(0, shown) ?? [];

  return (
    <WiredThread
      starters={PLACES.map((places) => places.prompt)}
      placeholder="Or ask where something is"
      hint="Ask for a route or for places nearby."
      prompt={run?.places.prompt ?? null}
      running={running}
      onSend={(prompt) => {
        const places = placesFor(prompt);
        setRun({
          id: (run?.id ?? 0) + 1,
          places,
          stoppedAt: null,
          activeId: places.pins[0]?.id ?? "",
        });
      }}
      onStop={() =>
        setRun((current) => current && { ...current, stoppedAt: ticks })
      }
    >
      {run && (
        <>
          <MapAnswer
            pins={pins}
            activeId={running ? (pins.at(-1)?.id ?? "") : run.activeId}
            route={run.places.route}
            {...(running
              ? {}
              : {
                  onSelect: (id: string) =>
                    setRun(
                      (current) => current && { ...current, activeId: id },
                    ),
                })}
          />
          {!running && (
            <p className="fade-in animate-in text-sm leading-relaxed duration-500">
              {phase === "stopped"
                ? "Stopped before every place was found."
                : run.places.reply}
            </p>
          )}
        </>
      )}
    </WiredThread>
  );
}
