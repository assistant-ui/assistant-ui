"use client";

import { useState } from "react";
import {
  AgentCard,
  type AgentSkill,
} from "@/components/assistant-ui/elements/agent-card";

const SKILLS: readonly AgentSkill[] = [
  { name: "triage", description: "Read an issue and label it" },
];

export function AgentCardDemo() {
  const [connected, setConnected] = useState(false);

  return (
    <AgentCard
      name="Maintainer"
      description="Works the issue queue from report to merged fix."
      provider="assistant-ui"
      version="1.4.0"
      model="opus"
      endpoint="https://agents.example.com/a2a"
      skills={SKILLS}
      connected={connected}
      onConnect={() => setConnected(true)}
    />
  );
}
