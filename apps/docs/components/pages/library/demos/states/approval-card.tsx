"use client";

import { Trash2Icon } from "lucide-react";
import {
  ApprovalCard,
  type ApprovalState,
} from "@/components/assistant-ui/elements/approval-card";
import type { LibraryStates } from "../states";
import { DEFAULT_STATE } from "./pick";

const noop = () => {};

function Card({
  variant,
  state,
}: {
  variant: string | undefined;
  state: ApprovalState;
}) {
  if (variant === "destructive")
    return (
      <ApprovalCard
        state={state}
        variant="destructive"
        icon={<Trash2Icon className="size-4" />}
        title="Delete 12 archived conversations"
        subtitle="This action cannot be undone"
        description="The selected conversations and their generated files will be permanently removed."
        details={[
          { label: "Conversations", value: "12 archived" },
          { label: "Generated files", value: "38 files" },
        ]}
        allowOnceLabel="Delete conversations"
        denyLabel="Keep conversations"
        onAllowOnce={noop}
        onDeny={noop}
      />
    );
  return (
    <ApprovalCard
      state={state}
      command="pnpm vitest run --changed"
      title="Run command"
      subtitle="The agent wants to run a shell command"
      onAllowOnce={noop}
      onAlwaysAllow={noop}
      onDeny={noop}
    />
  );
}

export const states: LibraryStates = [
  DEFAULT_STATE,
  {
    key: "running",
    label: "Running",
    note: "The action was approved and is still running.",
    Component: ({ variant }) => <Card variant={variant} state="running" />,
  },
  {
    key: "success",
    label: "Done",
    note: "The approved action finished.",
    Component: ({ variant }) => <Card variant={variant} state="done" />,
  },
  {
    key: "denied",
    label: "Denied",
    note: "The user refused, so nothing ran.",
    Component: ({ variant }) => <Card variant={variant} state="denied" />,
  },
];
