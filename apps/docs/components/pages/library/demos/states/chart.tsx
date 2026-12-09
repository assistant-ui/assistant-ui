"use client";

import {
  Chart,
  type ChartVariant,
} from "@/components/assistant-ui/elements/chart";
import type { LibraryStates } from "../states";
import { DEFAULT_STATE } from "./pick";

const POINTS = [
  18, 22, 19, 31, 28, 42, 38, 51, 47, 63, 58, 71, 69, 84, 92,
] as const;

const LATENCY = [
  0.8, 0.82, 0.79, 0.85, 0.9, 0.88, 0.97, 1.02, 1.0, 1.08, 1.15, 1.12, 1.21,
  1.26, 1.34,
] as const;

const shape = (variant: string | undefined): ChartVariant =>
  variant === "line" || variant === "bars" ? variant : "area";

export const states: LibraryStates = [
  DEFAULT_STATE,
  {
    key: "streaming",
    label: "Streaming",
    note: "Only the first six points of the series have arrived.",
    Component: ({ variant }) => (
      <Chart
        label="Runs this week"
        value="42"
        delta="+12%"
        points={POINTS}
        visibleCount={6}
        variant={shape(variant)}
      />
    ),
  },
  {
    key: "bad-trend",
    label: "Bad trend",
    note: "Latency went up, which is bad news, so the change reads red.",
    Component: ({ variant }) => (
      <Chart
        label="p95 latency"
        value="1.34s"
        delta="+68%"
        points={LATENCY}
        visibleCount={LATENCY.length}
        variant={shape(variant)}
        upIsGood={false}
      />
    ),
  },
  {
    key: "empty",
    label: "Empty",
    note: "No data has arrived, so only the label, value and baseline show.",
    Component: ({ variant }) => (
      <Chart
        label="Runs today"
        value="0"
        points={[]}
        visibleCount={0}
        variant={shape(variant)}
      />
    ),
  },
];
