"use client";

import { useState } from "react";
import {
  Onboarding,
  type OnboardingStep,
} from "@/components/assistant-ui/elements/onboarding";

const STEPS: readonly OnboardingStep[] = [
  {
    title: "Ask about your own code",
    body: "It reads the repo you point it at, so questions can be specific.",
    example: "Why does the composer re-render?",
  },
  {
    title: "Let it do the work",
    body: "It edits files and runs your tests, and shows the diff before anything lands.",
    example: "Fix the failing converter test.",
  },
  {
    title: "Keep it honest",
    body: "Every tool call is visible, and side effects wait for your approval.",
    example: "Run the suite and say what broke.",
  },
];

export function OnboardingDemo() {
  const [index, setIndex] = useState(0);

  return (
    <Onboarding
      steps={STEPS}
      index={index}
      onNext={() => setIndex((current) => (current + 1) % STEPS.length)}
      onSkip={() => setIndex(0)}
    />
  );
}
