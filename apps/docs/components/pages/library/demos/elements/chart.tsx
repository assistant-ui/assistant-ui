"use client";

import {
  Chart,
  type ChartVariant,
} from "@/components/assistant-ui/elements/chart";
import { useStoryPhases } from "@/components/demo/hooks/use-demo";

type Look = { variant?: ChartVariant };

const POINTS = [
  18, 22, 19, 31, 28, 42, 38, 51, 47, 63, 58, 71, 69, 84, 92,
] as const;

const LATENCY = [
  0.8, 0.82, 0.79, 0.85, 0.9, 0.88, 0.97, 1.02, 1.0, 1.08, 1.15, 1.12, 1.21,
  1.26, 1.34,
] as const;

const PHASES = [
  180, 180, 180, 180, 180, 180, 180, 180, 180, 180, 180, 180, 180, 180, 0,
] as const;

const LIVE = {
  area: { label: "Runs this week", value: "92", delta: "+34%" },
  line: { label: "p95 latency", value: "1.2s", delta: "−18%" },
  bars: { label: "Tokens per run", value: "4.1k", delta: "+9%" },
} as const satisfies Record<ChartVariant, object>;

export function ChartLive({ variant = "area" }: Look) {
  const { phase } = useStoryPhases(PHASES);
  return (
    <Chart
      {...LIVE[variant]}
      points={POINTS}
      visibleCount={Math.min(phase + 1, POINTS.length)}
      variant={variant}
    />
  );
}

export function ChartStreaming({ variant = "area" }: Look) {
  return (
    <Chart
      label="Runs this week"
      value="42"
      delta="+12%"
      points={POINTS}
      visibleCount={6}
      variant={variant}
    />
  );
}

export function ChartSinglePoint({ variant = "area" }: Look) {
  return (
    <Chart
      label="Runs today"
      value="18"
      points={[18]}
      visibleCount={1}
      variant={variant}
    />
  );
}

export function ChartBadTrend({ variant = "area" }: Look) {
  return (
    <Chart
      label="p95 latency"
      value="1.34s"
      delta="+68%"
      points={LATENCY}
      visibleCount={LATENCY.length}
      variant={variant}
      upIsGood={false}
    />
  );
}

export function ChartFlat({ variant = "area" }: Look) {
  return (
    <Chart
      label="Active seats"
      value="24"
      delta="0%"
      points={[24, 24, 24, 24, 24, 24, 24, 24]}
      visibleCount={8}
      variant={variant}
    />
  );
}

export function ChartEmpty({ variant = "area" }: Look) {
  return (
    <Chart
      label="Runs today"
      value="0"
      points={[]}
      visibleCount={0}
      variant={variant}
    />
  );
}

export function ChartAllZero({ variant = "area" }: Look) {
  return (
    <Chart
      label="Failed runs"
      value="0"
      delta="0%"
      points={[0, 0, 0, 0, 0, 0, 0]}
      visibleCount={7}
      variant={variant}
    />
  );
}
