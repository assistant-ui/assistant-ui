"use client";

import { useState } from "react";
import {
  AgentCard,
  type AgentSkill,
} from "@/components/assistant-ui/elements/agent-card";

const noop = () => {};

const SKILLS: readonly AgentSkill[] = [
  { name: "triage", description: "Read an issue and label it" },
  { name: "repro", description: "Build a minimal reproduction" },
  { name: "patch", description: "Open a PR with the fix" },
];

const BASE = {
  name: "Maintainer",
  description:
    "Works through the issue queue: reproduces the report, writes the fix, and opens the PR.",
  provider: "assistant-ui",
  version: "1.4.0",
  model: "opus",
  endpoint: "https://agents.example.com/a2a",
  skills: SKILLS,
  onConnect: noop,
};

export function AgentCardLive() {
  const [connected, setConnected] = useState(false);

  return (
    <AgentCard
      name="Maintainer"
      description="Works the issue queue from report to merged fix."
      provider="assistant-ui"
      version="1.4.0"
      model="opus"
      endpoint="https://agents.example.com/a2a"
      skills={SKILLS.slice(0, 1)}
      connected={connected}
      onConnect={() => setConnected(true)}
    />
  );
}

export function AgentCardConnected() {
  return <AgentCard {...BASE} connected />;
}

export function AgentCardNoSkills() {
  return (
    <AgentCard
      {...BASE}
      name="Notes"
      description="Answers questions about your meeting notes."
      version="0.1.0"
      model="haiku"
      endpoint="https://notes.example.com/a2a"
      skills={[]}
      connected={false}
    />
  );
}

export function AgentCardLongDetails() {
  return (
    <AgentCard
      {...BASE}
      name="Customer support escalation and refund handler"
      provider="Northwind Commerce Platform Engineering"
      version="12.0.0-beta.3"
      model="sonnet"
      endpoint="https://agents.northwind-commerce.example.com/v2/a2a/support-escalation"
      description="Takes over tickets the first-line agent could not resolve. It reads the full order history, checks refund eligibility against the current policy, and drafts a reply for a human to approve before anything is sent."
      skills={[
        {
          name: "refund-eligibility",
          description:
            "Check an order against the refund policy and explain the outcome",
        },
        {
          name: "order-history",
          description:
            "Summarize every order, return, and support ticket for a customer",
        },
        {
          name: "draft-reply",
          description: "Write a reply for a human to approve",
        },
        {
          name: "escalate",
          description: "Hand the ticket to the on-call support lead",
        },
      ]}
      connected={false}
    />
  );
}
