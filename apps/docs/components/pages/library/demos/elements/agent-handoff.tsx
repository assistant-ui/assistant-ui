"use client";

import { AgentHandoff } from "@/components/assistant-ui/elements/agent-handoff";
import { useStoryPhases } from "@/components/demo/hooks/use-demo";

const BASE = {
  from: "Triage",
  to: "Maintainer",
  reason:
    "Triage reproduced the report and narrowed it to the converter, so the fix goes to the agent that can write and verify a patch.",
  carried: [
    "The failing test and its output",
    "The two files the reader already narrowed to",
  ],
};

const PHASES = [1800, 0] as const;

export function AgentHandoffLive() {
  const { phase } = useStoryPhases(PHASES);

  return <AgentHandoff {...BASE} settled={phase >= 1} />;
}

export function AgentHandoffHandingOff() {
  return <AgentHandoff {...BASE} settled={false} />;
}

export function AgentHandoffSettled() {
  return <AgentHandoff {...BASE} settled />;
}

export function AgentHandoffNothingCarried() {
  return (
    <AgentHandoff
      from="Router"
      to="Billing"
      reason="The question is about an invoice, which only the billing agent can see."
      carried={[]}
      settled
    />
  );
}

export function AgentHandoffLongContext() {
  return (
    <AgentHandoff
      from="First-line support"
      to="Refund escalation"
      reason="The customer was charged twice for order 48213 and the first-line agent cannot issue refunds over $200, so the ticket moves to the agent with refund access and the order history it already pulled."
      carried={[
        "Order 48213, two charges of $249.00 on Oct 28",
        "The customer's last three support tickets",
        "The refund policy section on duplicate charges",
        "A draft reply the customer has not seen yet",
      ]}
      settled={false}
    />
  );
}
