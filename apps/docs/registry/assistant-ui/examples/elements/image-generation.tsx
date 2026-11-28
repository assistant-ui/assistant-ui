"use client";

import { ImageGeneration } from "@/registry/assistant-ui/elements/image-generation";
import { useStoryPhases } from "@/registry/assistant-ui/examples/lib/use-demo";

const PHASES = [3600, 4000] as const;

export function ImageGenerationDemo() {
  const { phase, replay } = useStoryPhases(PHASES);
  return (
    <ImageGeneration
      prompt="A calm mountain lake at dawn"
      generating={phase === 0}
      onRegenerate={replay}
    />
  );
}
