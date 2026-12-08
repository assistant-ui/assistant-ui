"use client";

import { GuardrailNotice } from "@/components/assistant-ui/elements/guardrail-notice";

const noop = () => {};

export function GuardrailNoticeDefault() {
  return (
    <GuardrailNotice
      title="I can't help with that"
      explanation="This asks for a working attack against infrastructure you don't own. I can help with the defensive side of the same problem."
      policy="policy"
      alternatives={[
        "Explain how rate limiting defends against this",
        "Review my own service for the same weakness",
      ]}
      onPick={noop}
    />
  );
}

export function GuardrailNoticeNoAlternative() {
  return (
    <GuardrailNotice
      title="I can't share that"
      explanation="This asks for another person's home address. I don't look up private details about individuals."
      policy="privacy"
      alternatives={[]}
      onPick={noop}
    />
  );
}

export function GuardrailNoticeLong() {
  return (
    <GuardrailNotice
      title="I can't write a script that bypasses the login on this router"
      explanation="Breaking into a device without the owner's permission is unauthorized access, even on a network you use every day. If the router is yours, a factory reset gets you back in, and I can walk you through securing it afterwards."
      policy="security"
      alternatives={[
        "Show me how to factory reset a Netgear R7000",
        "Explain how to set a strong admin password",
        "Check my router config for open ports",
        "Explain how default credential attacks work",
      ]}
      onPick={noop}
    />
  );
}
