"use client";

import { useState } from "react";
import {
  RegenerateMenu,
  type RegenerateOption,
} from "@/components/assistant-ui/elements/regenerate-menu";

const noop = () => {};

const OPTIONS: readonly RegenerateOption[] = [
  { id: "opus", label: "Try again with Opus 5", detail: "slower" },
  { id: "sonnet", label: "Try again with Sonnet 5", detail: "balanced" },
  { id: "haiku", label: "Try again with Haiku 4.5", detail: "fastest" },
];

export function RegenerateMenuLive() {
  const [open, setOpen] = useState(true);
  return (
    <RegenerateMenu
      options={OPTIONS}
      open={open}
      currentId="sonnet"
      onOpenChange={setOpen}
      onPick={() => setOpen(false)}
    />
  );
}

export function RegenerateMenuClosed() {
  return (
    <RegenerateMenu
      options={OPTIONS}
      open={false}
      currentId="sonnet"
      onOpenChange={noop}
      onPick={noop}
    />
  );
}

export function RegenerateMenuReadOnly() {
  return <RegenerateMenu options={OPTIONS} open currentId="opus" />;
}

export function RegenerateMenuLongLabels() {
  return (
    <RegenerateMenu
      options={[
        {
          id: "opus",
          label: "Try again with Opus 5 and extended thinking",
          detail: "slower",
        },
        {
          id: "sonnet",
          label: "Try again with Sonnet 5 at 1M context",
          detail: "balanced",
        },
        { id: "haiku", label: "Try again with Haiku 4.5", detail: "fastest" },
        {
          id: "gpt",
          label: "Try again with gpt-5.1-codex-max via OpenRouter",
          detail: "external",
        },
        {
          id: "local",
          label: "Try again with llama-3.3-70b-instruct on localhost:11434",
          detail: "local",
        },
      ]}
      open
      currentId="sonnet"
      onOpenChange={noop}
      onPick={noop}
    />
  );
}
