"use client";

import { useEffect, useState } from "react";
import { Trash2Icon } from "lucide-react";
import {
  ApprovalCard,
  type ApprovalState,
} from "@/components/assistant-ui/elements/approval-card";

type Look = { variant?: "command" | "destructive" };

const noop = () => {};

const COMMAND = {
  command: "pnpm vitest run --changed",
  title: "Run command",
  subtitle: "The agent wants to run a shell command",
};

const DESTRUCTIVE = {
  variant: "destructive",
  icon: <Trash2Icon className="size-4" />,
  title: "Delete 12 archived conversations",
  subtitle: "This action cannot be undone",
  description:
    "The selected conversations and their generated files will be permanently removed.",
  details: [
    { label: "Conversations", value: "12 archived" },
    { label: "Generated files", value: "38 files" },
  ],
  allowOnceLabel: "Delete conversations",
  denyLabel: "Keep conversations",
} as const;

export function ApprovalCardLive({ variant = "command" }: Look) {
  const [state, setState] = useState<ApprovalState>("request");

  useEffect(() => {
    if (state === "request") return;
    const delay = state === "running" ? 1800 : state === "done" ? 2400 : 1600;
    const id = setTimeout(() => {
      setState(state === "running" ? "done" : "request");
    }, delay);
    return () => clearTimeout(id);
  }, [state]);

  if (variant === "destructive") {
    return (
      <ApprovalCard
        {...DESTRUCTIVE}
        state={state}
        onAllowOnce={() => setState("running")}
        onDeny={() => setState("denied")}
      />
    );
  }
  return (
    <ApprovalCard
      {...COMMAND}
      state={state}
      onAllowOnce={() => setState("running")}
      onAlwaysAllow={() => setState("running")}
      onDeny={() => setState("denied")}
    />
  );
}

function Card({
  variant,
  state,
}: {
  variant: Look["variant"] | undefined;
  state: ApprovalState;
}) {
  if (variant === "destructive") {
    return (
      <ApprovalCard
        {...DESTRUCTIVE}
        state={state}
        onAllowOnce={noop}
        onDeny={noop}
      />
    );
  }
  return (
    <ApprovalCard
      {...COMMAND}
      state={state}
      onAllowOnce={noop}
      onAlwaysAllow={noop}
      onDeny={noop}
    />
  );
}

export function ApprovalCardRunning({ variant }: Look) {
  return <Card variant={variant} state="running" />;
}

export function ApprovalCardDone({ variant }: Look) {
  return <Card variant={variant} state="done" />;
}

export function ApprovalCardDenied({ variant }: Look) {
  return <Card variant={variant} state="denied" />;
}

export function ApprovalCardLongCommand() {
  return (
    <ApprovalCard
      {...COMMAND}
      state="request"
      command="docker run --rm -v $(pwd):/workspace -w /workspace -e NODE_OPTIONS=--max-old-space-size=8192 node:22 pnpm turbo build --filter=@assistant-ui/react... --concurrency=4"
      onAllowOnce={noop}
      onAlwaysAllow={noop}
      onDeny={noop}
    />
  );
}
