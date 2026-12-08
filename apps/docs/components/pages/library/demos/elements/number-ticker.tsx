"use client";

import { NumberTicker } from "@/components/assistant-ui/elements/number-ticker";
import { useStoryPhases } from "@/components/demo/hooks/use-demo";

const VALUES = [12847, 14211, 15108, 17318, 17776] as const;

const PHASES = [900, 900, 900, 900, 0] as const;

export function NumberTickerLive() {
  const { phase } = useStoryPhases(PHASES);

  return (
    <NumberTicker value={VALUES[phase] ?? VALUES[0]} label="tokens generated" />
  );
}

export function NumberTickerZero() {
  return <NumberTicker value={0} label="tokens generated" />;
}

export function NumberTickerLargeValue() {
  return <NumberTicker value={1_284_903_117} label="tokens this month" />;
}

export function NumberTickerNegative() {
  return <NumberTicker value={-1240} label="credits remaining" />;
}

export function NumberTickerDecimal() {
  return <NumberTicker value={42.75} label="dollars spent" />;
}
