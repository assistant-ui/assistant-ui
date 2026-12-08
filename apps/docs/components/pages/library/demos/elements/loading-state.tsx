"use client";

import { useEffect, useState } from "react";
import {
  GenerationLoader,
  type GenerationLoaderVariant,
} from "@/components/assistant-ui/elements/loading-state";

type Look = { variant?: GenerationLoaderVariant };

function useTick() {
  const [tick, setTick] = useState(0);
  useEffect(() => {
    const id = setInterval(() => setTick((t) => t + 1), 100);
    return () => clearInterval(id);
  }, []);
  return tick;
}

export function LoadingState({ variant = "dots" }: Look) {
  const tick = useTick();
  return <GenerationLoader label="Generating" tick={tick} variant={variant} />;
}

export function LoadingStateLongLabel({ variant = "squares" }: Look) {
  return (
    <GenerationLoader
      label="Rendering 4 product shots from your brief"
      tick={9}
      variant={variant}
    />
  );
}
