"use client";

import { ImageGeneration } from "@/components/assistant-ui/elements/image-generation";
import { useStoryPhases } from "@/components/demo/hooks/use-demo";

const PHASES = [3600, 4000] as const;

export function ImageGenerationLive() {
  const { phase, replay } = useStoryPhases(PHASES);
  return (
    <ImageGeneration
      prompt="A calm mountain lake at dawn"
      generating={phase === 0}
      onRegenerate={replay}
    />
  );
}

const noop = () => {};

const PROMPT = "A calm mountain lake at dawn";

export function ImageGenerationGenerating() {
  return <ImageGeneration prompt={PROMPT} generating onRegenerate={noop} />;
}

export function ImageGenerationDone() {
  return (
    <ImageGeneration prompt={PROMPT} generating={false} onRegenerate={noop} />
  );
}

export function ImageGenerationReadOnly() {
  return <ImageGeneration prompt={PROMPT} generating={false} />;
}

export function ImageGenerationLongPrompt() {
  return (
    <ImageGeneration
      prompt="A calm mountain lake at dawn, mist over the water, pine forest on the far shore, soft pink and violet light, wide angle, 35mm film grain"
      generating={false}
      onRegenerate={noop}
    />
  );
}
