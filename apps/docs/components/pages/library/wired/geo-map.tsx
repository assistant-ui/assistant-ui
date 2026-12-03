"use client";

import { useState } from "react";
import {
  GeoMap,
  type GeoMapPlace,
  type GeoMapRoute,
} from "@/components/assistant-ui/elements/geo-map";
import { WiredThread, useTicks, useWiredStatus } from "./wired-thread";

const PLACE_MS = 700;

/** A question answered with real places, in the order they are visited. */
type Outing = {
  prompt: string;
  places: readonly GeoMapPlace[];
  /** The walk joining the places, drawn once all of them are found. */
  route: GeoMapRoute;
  reply: string;
};

const CAMPUS: Outing = {
  prompt: "Plan a short walk across campus",
  places: [
    {
      id: "library",
      lat: 1.2966,
      lng: 103.7764,
      label: "Central Library",
      description: "A calm place to begin.",
    },
    {
      id: "museum",
      lat: 1.2974,
      lng: 103.776,
      label: "University Museum",
      description: "Five minutes across the lawn.",
    },
    {
      id: "garden",
      lat: 1.2955,
      lng: 103.7783,
      label: "Botanic Garden gate",
      description: "The route finishes here.",
    },
  ],
  route: {
    id: "campus",
    label: "Campus walk",
    points: [
      [1.2966, 103.7764],
      [1.2974, 103.776],
      [1.2955, 103.7783],
    ],
  },
  reply: "About 15 minutes at an easy pace.",
};

const OUTINGS: readonly Outing[] = [
  CAMPUS,
  {
    prompt: "Viewpoints to see in Lisbon",
    places: [
      {
        id: "monte",
        lat: 38.7193,
        lng: -9.1327,
        label: "Senhora do Monte",
        description: "The highest of the three.",
      },
      {
        id: "graca",
        lat: 38.7163,
        lng: -9.131,
        label: "Miradouro da Graça",
        description: "Under the pines, with a café.",
      },
      {
        id: "luzia",
        lat: 38.7117,
        lng: -9.1301,
        label: "Santa Luzia",
        description: "Tiles and the river below.",
      },
    ],
    route: {
      id: "viewpoints",
      label: "Downhill walk",
      points: [
        [38.7193, -9.1327],
        [38.7163, -9.131],
        [38.7117, -9.1301],
      ],
    },
    reply: "Start at the top and walk downhill; it takes about 25 minutes.",
  },
];

const outingFor = (prompt: string): Outing =>
  OUTINGS.find((outing) => outing.prompt === prompt) ?? {
    ...CAMPUS,
    prompt,
    reply: "I could not place that, so here is the campus walk instead.",
  };

const STATUS = {
  idle: ["Waiting", "No place has been asked about yet."],
  finding: ["Finding", "Places are pinned on the map as each one is found."],
  done: ["Done", "Every place is pinned and the walk joins them; pick a pin."],
  stopped: ["Stopped", "The search was stopped with some places missing."],
} as const;

/** Ask for places to visit and get them pinned on a real map with the walk between them. */
export function WiredGeoMap() {
  const [run, setRun] = useState<{
    id: number;
    outing: Outing;
    stoppedAt: number | null;
    selectedId: string;
  } | null>(null);
  const ticks = useTicks(
    run !== null && run.stoppedAt === null,
    PLACE_MS,
    run?.id,
  );
  const total = run?.outing.places.length ?? 0;
  const shown = Math.min((run?.stoppedAt ?? ticks) + 1, total);
  const running = run !== null && run.stoppedAt === null && ticks < total - 1;
  const phase = !run
    ? "idle"
    : run.stoppedAt !== null
      ? "stopped"
      : running
        ? "finding"
        : "done";
  const [label, note] = STATUS[phase];
  useWiredStatus(label, note);

  return (
    <WiredThread
      starters={OUTINGS.map((outing) => outing.prompt)}
      placeholder="Or ask for other places"
      hint="Ask for a walk or places worth seeing."
      prompt={run?.outing.prompt ?? null}
      running={running}
      onSend={(prompt) => {
        const outing = outingFor(prompt);
        setRun({
          id: (run?.id ?? 0) + 1,
          outing,
          stoppedAt: null,
          selectedId: outing.places[0]?.id ?? "",
        });
      }}
      onStop={() =>
        setRun((current) => current && { ...current, stoppedAt: ticks })
      }
    >
      {run && (
        <>
          <GeoMap
            places={run.outing.places.slice(0, shown)}
            routes={phase === "done" ? [run.outing.route] : []}
            selectedId={run.selectedId}
            onSelect={(id) =>
              setRun((current) => current && { ...current, selectedId: id })
            }
            height={170}
            className="w-full"
          />
          {!running && (
            <p className="fade-in animate-in text-sm leading-relaxed duration-500">
              {phase === "stopped"
                ? "Stopped before every place was found."
                : run.outing.reply}
            </p>
          )}
        </>
      )}
    </WiredThread>
  );
}
