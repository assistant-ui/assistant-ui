"use client";

import { QuotaBanner } from "@/components/assistant-ui/elements/quota-banner";
import { useStoryPhases } from "@/components/demo/hooks/use-demo";

const noop = () => {};

const PHASES = [1400, 1400, 0] as const;
const USED = [32, 44, 47] as const;

const BASE = {
  limit: 50,
  unit: "messages",
  resetsIn: "3h 12m",
  upgradeLabel: "Upgrade",
};

export function QuotaBannerLive() {
  const { phase } = useStoryPhases(PHASES);

  return (
    <QuotaBanner
      {...BASE}
      used={USED[Math.min(phase, USED.length - 1)] ?? 47}
    />
  );
}

export function QuotaBannerPlentyLeft() {
  return <QuotaBanner {...BASE} used={12} onUpgrade={noop} />;
}

export function QuotaBannerNearlyOut() {
  return <QuotaBanner {...BASE} used={47} onUpgrade={noop} />;
}

export function QuotaBannerExhausted() {
  return <QuotaBanner {...BASE} used={50} resetsIn="58m" onUpgrade={noop} />;
}

export function QuotaBannerZeroLimit() {
  return <QuotaBanner {...BASE} used={0} limit={0} onUpgrade={noop} />;
}

export function QuotaBannerOverLimit() {
  return (
    <QuotaBanner
      used={1_240_000}
      limit={1_000_000}
      unit="tokens"
      resetsIn="6d 4h"
      upgradeLabel="Buy more tokens"
      onUpgrade={noop}
    />
  );
}
