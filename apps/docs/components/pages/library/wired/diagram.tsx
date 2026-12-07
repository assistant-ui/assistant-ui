"use client";

import { useState } from "react";
import { Diagram } from "@/components/assistant-ui/elements/diagram";
import { WiredThread, useTicks, useWiredStatus } from "./wired-thread";

const BOX_MS = 450;
const BOX_W = 80;
const BOX_H = 32;

/** A system the assistant draws, box by box. */
type Sketch = {
  prompt: string;
  title: string;
  boxes: readonly { label: string; x: number; y: number }[];
  /** Links between boxes, by index; a link shows once both ends are drawn. */
  links: readonly (readonly [number, number])[];
  reply: string;
};

const SKETCHES: readonly Sketch[] = [
  {
    prompt: "Draw how a message flows",
    title: "message flow",
    boxes: [
      { label: "composer", x: 8, y: 10 },
      { label: "runtime", x: 108, y: 10 },
      { label: "adapter", x: 208, y: 10 },
      { label: "provider", x: 158, y: 74 },
    ],
    links: [
      [0, 1],
      [1, 2],
      [2, 3],
    ],
    reply:
      "The runtime owns state; the adapter is the only part that talks to the provider.",
  },
  {
    prompt: "Sketch our deploy pipeline",
    title: "deploy pipeline",
    boxes: [
      { label: "push", x: 8, y: 42 },
      { label: "build", x: 108, y: 10 },
      { label: "test", x: 108, y: 74 },
      { label: "deploy", x: 208, y: 42 },
    ],
    links: [
      [0, 1],
      [0, 2],
      [1, 3],
      [2, 3],
    ],
    reply: "Build and test run side by side; deploy waits for both.",
  },
];

const sketchFor = (prompt: string): Sketch =>
  SKETCHES.find((sketch) => sketch.prompt === prompt) ?? {
    prompt,
    title: "sketch",
    boxes: [
      { label: "input", x: 8, y: 42 },
      { label: "process", x: 108, y: 42 },
      { label: "output", x: 208, y: 42 },
    ],
    links: [
      [0, 1],
      [1, 2],
    ],
    reply: "A first sketch. Name the parts and I will redraw it.",
  };

const STATUS = {
  idle: ["Waiting", "Nothing has been drawn yet."],
  drawing: ["Drawing", "Boxes are placed one at a time, linked as they land."],
  done: ["Done", "The diagram is drawn; zoom in or reset the view."],
  stopped: ["Stopped", "Drawing was stopped with part of the diagram missing."],
} as const;

/** Ask for a diagram, watch it get drawn, and zoom around it. */
export function WiredDiagram() {
  const [run, setRun] = useState<{
    id: number;
    sketch: Sketch;
    stoppedAt: number | null;
  } | null>(null);
  const [zoom, setZoom] = useState(1);
  const total = run?.sketch.boxes.length ?? 0;
  const ticks = useTicks(
    run !== null && run.stoppedAt === null,
    BOX_MS,
    run?.id,
    total - 1,
  );
  const drawn = Math.min((run?.stoppedAt ?? ticks) + 1, total);
  const running = run !== null && run.stoppedAt === null && ticks < total - 1;
  const phase = !run
    ? "idle"
    : run.stoppedAt !== null
      ? "stopped"
      : running
        ? "drawing"
        : "done";
  const [label, note] = STATUS[phase];
  useWiredStatus(label, note);

  const center = (i: number) => {
    const box = run?.sketch.boxes[i];
    return box
      ? { x: box.x + BOX_W / 2, y: box.y + BOX_H / 2 }
      : { x: 0, y: 0 };
  };

  return (
    <WiredThread
      starters={SKETCHES.map((sketch) => sketch.prompt)}
      placeholder="Or describe a system"
      hint="Ask for a diagram of how something fits together."
      prompt={run?.sketch.prompt ?? null}
      running={running}
      onSend={(prompt) => {
        setZoom(1);
        setRun({
          id: (run?.id ?? 0) + 1,
          sketch: sketchFor(prompt),
          stoppedAt: null,
        });
      }}
      onStop={() =>
        setRun((current) => current && { ...current, stoppedAt: ticks })
      }
    >
      {run && (
        <>
          <Diagram
            title={run.sketch.title}
            zoom={zoom}
            onZoomIn={() => setZoom((z) => Math.min(1.6, z + 0.2))}
            onZoomOut={() => setZoom((z) => Math.max(0.6, z - 0.2))}
            onReset={() => setZoom(1)}
            onExpand={() => setZoom(1.6)}
          >
            <svg viewBox="0 0 292 116" className="h-[116px] w-[292px]">
              {run.sketch.links
                .filter(([from, to]) => from < drawn && to < drawn)
                .map(([from, to]) => (
                  <line
                    key={`${from}-${to}`}
                    x1={center(from).x}
                    y1={center(from).y}
                    x2={center(to).x}
                    y2={center(to).y}
                    className="stroke-foreground/25"
                    strokeWidth="1.5"
                  />
                ))}
              {run.sketch.boxes.slice(0, drawn).map((box) => (
                <g key={box.label} className="fade-in animate-in duration-300">
                  <rect
                    x={box.x}
                    y={box.y}
                    width={BOX_W}
                    height={BOX_H}
                    rx="8"
                    className="fill-background"
                  />
                  <rect
                    x={box.x}
                    y={box.y}
                    width={BOX_W}
                    height={BOX_H}
                    rx="8"
                    className="fill-foreground/[0.05] stroke-foreground/15"
                    strokeWidth="1"
                  />
                  <text
                    x={box.x + BOX_W / 2}
                    y={box.y + 20}
                    textAnchor="middle"
                    className="fill-foreground/70 font-mono text-[10px]"
                  >
                    {box.label}
                  </text>
                </g>
              ))}
            </svg>
          </Diagram>
          {!running && (
            <p className="fade-in animate-in text-sm leading-relaxed duration-500">
              {phase === "stopped"
                ? "Stopped before the diagram was finished."
                : run.sketch.reply}
            </p>
          )}
        </>
      )}
    </WiredThread>
  );
}
