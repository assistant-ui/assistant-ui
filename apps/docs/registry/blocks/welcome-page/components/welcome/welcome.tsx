"use client";

import { useState } from "react";
import { Onboarding } from "@/components/assistant-ui/elements/onboarding";
import { PageHeader } from "@/registry/blocks/full-chat/components/chat/page-header";

const STEPS = [
  {
    title: "Ask anything",
    body: "Type a question, or press / to see everything this assistant can do.",
    example: "Explain how a heat pump works, in plain words.",
  },
  {
    title: "Let it show you",
    body: "Charts, tables, maps, plans and code appear right in the chat when they say it better than words.",
    example: "/chart",
  },
  {
    title: "Stay in control",
    body: "Approve actions before they run, edit any message to try another way, and page through versions.",
    example: "Edit a sent message",
  },
] as const;

/** The tour, one step at a time; finishing or skipping it calls `onStart` and goes back to the first step. */
export function Welcome({ onStart }: { onStart?: () => void }) {
  const [step, setStep] = useState(0);
  const start = () => {
    setStep(0);
    onStart?.();
  };
  return (
    <div className="flex flex-1 flex-col gap-8">
      <PageHeader
        title="Welcome"
        description="A short tour of what the assistant can do."
      />
      <div className="my-auto flex justify-center py-10">
        <Onboarding
          steps={STEPS}
          index={step}
          onNext={() => (step + 1 < STEPS.length ? setStep(step + 1) : start())}
          onSkip={start}
        />
      </div>
    </div>
  );
}
