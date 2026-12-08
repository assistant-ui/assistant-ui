"use client";

import { useEffect, useState, type ReactNode } from "react";
import {
  RecommendationCard,
  type RecommendationState,
} from "@/components/assistant-ui/elements/recommendation-card";

const noop = () => {};

function Code({ children }: { children: ReactNode }) {
  return (
    <span className="bg-foreground/[0.06] text-foreground/70 rounded-md px-1.5 py-0.5 font-mono text-[11px]">
      {children}
    </span>
  );
}

const BODY = (
  <>
    Threads lose their draft on switch. Wiring <Code>runtime.drafts</Code> fixes
    it with <Code>3 lines</Code> and no migration.
  </>
);

const BASE = {
  question: "Enable draft autosave?",
  confidenceLabel: "high confidence",
  acceptedLabel: "Enabled for every thread",
};

export function RecommendationCardLive() {
  const [state, setState] = useState<RecommendationState>("idle");

  useEffect(() => {
    if (state !== "accepted") return;
    const id = setTimeout(() => setState("idle"), 2600);
    return () => clearTimeout(id);
  }, [state]);

  return (
    <RecommendationCard
      {...BASE}
      state={state}
      onAccept={() => setState("accepted")}
    >
      {BODY}
    </RecommendationCard>
  );
}

export function RecommendationCardPending() {
  return (
    <RecommendationCard
      {...BASE}
      state="idle"
      onAccept={noop}
      onAlternatives={noop}
    >
      {BODY}
    </RecommendationCard>
  );
}

export function RecommendationCardAccepted() {
  return (
    <RecommendationCard
      {...BASE}
      state="accepted"
      onAccept={noop}
      onAlternatives={noop}
    >
      {BODY}
    </RecommendationCard>
  );
}

export function RecommendationCardLongRationale() {
  return (
    <RecommendationCard
      state="idle"
      question="Move the thread list from local storage to the remote adapter before the 0.12 release?"
      confidenceLabel="medium confidence"
      acceptedLabel="Scheduled for the 0.12 release"
      onAccept={noop}
      onAlternatives={noop}
    >
      Users on more than one device see different thread lists today. The remote
      adapter already handles renames and archive, so the switch is a config
      change in <Code>runtime.ts</Code> plus a one-time backfill of existing
      threads. Rollback is a flag flip, but threads created while remote is on
      will not appear in local storage afterward.
    </RecommendationCard>
  );
}
