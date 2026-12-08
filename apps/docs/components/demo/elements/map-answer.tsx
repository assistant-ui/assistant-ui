"use client";

import { useState } from "react";
import {
  MapAnswer,
  type MapPin,
} from "@/components/assistant-ui/elements/map-answer";

const PINS: readonly MapPin[] = [
  { id: "a", label: "Ferry Building", detail: "start", x: 24, y: 66 },
  { id: "b", label: "Yerba Buena Gardens", detail: "14 min", x: 72, y: 30 },
];

export function MapAnswerDemo() {
  const [activeId, setActiveId] = useState("b");

  return (
    <MapAnswer pins={PINS} activeId={activeId} route onSelect={setActiveId} />
  );
}
