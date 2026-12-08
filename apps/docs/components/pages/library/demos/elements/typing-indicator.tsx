"use client";

import { TypingIndicator } from "@/components/assistant-ui/elements/typing-indicator";

type Look = { variant?: "bubble" | "bare" };

export function TypingIndicatorLive({ variant = "bubble" }: Look) {
  return <TypingIndicator variant={variant} />;
}
