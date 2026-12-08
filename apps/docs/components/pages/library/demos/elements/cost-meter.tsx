"use client";

import {
  CostMeter,
  type CostLine,
} from "@/components/assistant-ui/elements/cost-meter";

const LINES: readonly CostLine[] = [
  {
    model: "Opus 5",
    inputTokens: 48_200,
    outputTokens: 12_400,
    cost: "$1.66",
    share: 0.62,
  },
  {
    model: "Sonnet 5",
    inputTokens: 92_800,
    outputTokens: 21_100,
    cost: "$0.86",
    share: 0.29,
  },
  {
    model: "Haiku 4.5",
    inputTokens: 140_000,
    outputTokens: 8_900,
    cost: "$0.24",
    share: 0.09,
  },
];

const MANY_MODELS: readonly CostLine[] = [
  {
    model: "Opus 5 (1M context, extended thinking)",
    inputTokens: 812_400,
    outputTokens: 96_300,
    cost: "$19.40",
    share: 0.71,
  },
  {
    model: "Sonnet 5",
    inputTokens: 1_204_000,
    outputTokens: 140_200,
    cost: "$5.72",
    share: 0.21,
  },
  {
    model: "Haiku 4.5",
    inputTokens: 2_480_000,
    outputTokens: 61_000,
    cost: "$1.52",
    share: 0.055,
  },
  {
    model: "text-embedding-3-large",
    inputTokens: 6_120_000,
    outputTokens: 0,
    cost: "$0.80",
    share: 0.025,
  },
];

export function CostMeterDefault() {
  return <CostMeter runCost="$2.76" sessionCost="$18.40" lines={LINES} />;
}

export function CostMeterEmpty() {
  return <CostMeter runCost="$0.00" sessionCost="$0.00" lines={[]} />;
}

export function CostMeterOneModel() {
  return (
    <CostMeter
      runCost="$0.42"
      sessionCost="$3.10"
      lines={[
        {
          model: "Sonnet 5",
          inputTokens: 61_400,
          outputTokens: 9_800,
          cost: "$0.42",
          share: 1,
        },
      ]}
    />
  );
}

export function CostMeterTinyShare() {
  return (
    <CostMeter
      runCost="$4.12"
      sessionCost="$27.85"
      lines={[
        {
          model: "Opus 5",
          inputTokens: 182_000,
          outputTokens: 31_200,
          cost: "$4.11",
          share: 0.9998,
        },
        {
          model: "Haiku 4.5",
          inputTokens: 900,
          outputTokens: 40,
          cost: "$0.001",
          share: 0.0002,
        },
      ]}
    />
  );
}

export function CostMeterManyModels() {
  return (
    <CostMeter runCost="$27.44" sessionCost="$1,284.06" lines={MANY_MODELS} />
  );
}
