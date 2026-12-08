"use client";

import { useState } from "react";
import { ToolCall } from "@/components/assistant-ui/elements/tool-call";
import { useStoryPhases } from "@/components/demo/hooks/use-demo";

const noop = () => {};

const base = {
  label: "Searched the docs",
  activeLabel: "Searching the docs",
  query: "draft persistence",
  request: '{"query": "draft persistence"}',
  result: "3 matches, best hit /docs/runtime/drafts",
};

const PHASES = [2200, 1400, 3000, 0] as const;

export function ToolCallLive() {
  const { phase, running, takeOver } = useStoryPhases(PHASES);
  const [userOpen, setUserOpen] = useState<boolean | null>(null);
  const open = running ? phase === 2 : (userOpen ?? false);
  return (
    <ToolCall
      {...base}
      running={running && phase === 0}
      open={open}
      onOpenChange={(next) => {
        takeOver();
        setUserOpen(next);
      }}
    />
  );
}

export function ToolCallRunning() {
  return <ToolCall {...base} onOpenChange={noop} running open={false} />;
}

export function ToolCallExpanded() {
  return <ToolCall {...base} onOpenChange={noop} running={false} open />;
}

export function ToolCallFailed() {
  return (
    <ToolCall
      {...base}
      result="Error: search index unavailable"
      onOpenChange={noop}
      running={false}
      failed
      open
    />
  );
}

export function ToolCallLongInput() {
  const query =
    "how do I persist a composer draft across reloads when the thread is remote";
  return (
    <ToolCall
      {...base}
      query={query}
      request={JSON.stringify({
        query,
        limit: 10,
        sections: ["runtime", "guides", "api-reference"],
      })}
      result={[
        "10 matches",
        "/docs/runtime/drafts",
        "/docs/guides/persistence",
        "/docs/api-reference/primitives/composer",
        "/docs/runtime/remote-thread-list",
      ].join(", ")}
      onOpenChange={noop}
      running={false}
      open
    />
  );
}
