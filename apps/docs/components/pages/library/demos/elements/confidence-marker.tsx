"use client";

import { useState } from "react";
import {
  ConfidenceMarker,
  type ConfidenceClaim,
} from "@/components/assistant-ui/elements/confidence-marker";

const noop = () => {};

const CLAIMS: readonly ConfidenceClaim[] = [
  {
    id: "1",
    text: "The composer owns its draft from 0.14 onward.",
    confidence: "grounded",
    basis: "migration-0.14.md",
  },
  {
    id: "2",
    text: "Most apps will not need the hydrate effect anymore.",
    confidence: "inferred",
    basis: "from the changed API",
  },
  {
    id: "3",
    text: "Removing it should cut a render on every thread switch.",
    confidence: "uncertain",
    basis: "not measured",
  },
];

export function ConfidenceMarkerLive() {
  const [hoveredId, setHoveredId] = useState("");
  return (
    <ConfidenceMarker
      claims={CLAIMS}
      hoveredId={hoveredId}
      onHover={setHoveredId}
    />
  );
}

export function ConfidenceMarkerSourced() {
  return <ConfidenceMarker claims={CLAIMS} hoveredId="1" onHover={noop} />;
}

export function ConfidenceMarkerInferred() {
  return <ConfidenceMarker claims={CLAIMS} hoveredId="2" onHover={noop} />;
}

export function ConfidenceMarkerGuess() {
  return <ConfidenceMarker claims={CLAIMS} hoveredId="3" onHover={noop} />;
}

export function ConfidenceMarkerAllSourced() {
  return (
    <ConfidenceMarker
      claims={[
        CLAIMS[0]!,
        {
          id: "2",
          text: "The hydrate effect was removed in the same release.",
          confidence: "grounded",
          basis: "CHANGELOG.md",
        },
      ]}
      hoveredId=""
      onHover={noop}
    />
  );
}
