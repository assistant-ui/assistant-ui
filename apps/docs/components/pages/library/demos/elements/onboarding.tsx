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
export function OnboardingLive() {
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
const noop = () => {};
const STATE_STEPS: readonly OnboardingStep[] = [
  {
    title: "Ask about your own code",
    body: "It reads the repo you point it at, so questions can be specific rather than general.",
    example: "Why does the composer re-render on every keystroke?",
  },
  {
    title: "Let it do the work",
    body: "It can edit files and run your test command, and it shows you the diff before anything lands.",
    example: "Fix the failing converter test and add a regression case.",
  },
  {
    title: "Keep it honest",
    body: "Every tool call is visible, and anything with side effects waits for you to approve it.",
    example: "Run the full suite and summarize what broke.",
  },
];
export function OnboardingMiddleStep() {
  return (
    <Onboarding steps={STATE_STEPS} index={1} onNext={noop} onSkip={noop} />
  );
}

export function OnboardingLastStep() {
  return (
    <Onboarding steps={STATE_STEPS} index={2} onNext={noop} onSkip={noop} />
  );
}

export function OnboardingSingleStep() {
  return (
    <Onboarding
      steps={STATE_STEPS.slice(0, 1)}
      index={0}
      onNext={noop}
      onSkip={noop}
    />
  );
}

export function OnboardingLongStep() {
  return (
    <Onboarding
      steps={[
        {
          title: "Connect your tools before your first question",
          body: "Add the MCP servers your team already uses, such as Linear, GitHub and your internal docs search, so answers can cite real tickets and pull requests instead of guessing. You can change these later in settings, and nothing is called until you approve the first request.",
          example:
            "Find the Linear ticket for the draft restore bug, link the PR that fixed it, and tell me whether the regression test covers remote threads.",
        },
        ...STATE_STEPS.slice(1),
      ]}
      index={0}
      onNext={noop}
      onSkip={noop}
    />
  );
}
