"use client";

import { useState } from "react";
import {
  ReviewableDiff,
  type DiffHunk,
  type HunkDecision,
} from "@/components/assistant-ui/elements/reviewable-diff";

const noop = () => {};

const LIVE_HUNKS: readonly DiffHunk[] = [
  {
    id: "h1",
    range: "@@ -12,1 +12,1",
    decision: "pending",
    lines: [
      { kind: "removed", text: '  const [draft, setDraft] = useState("");' },
      { kind: "added", text: "  const draft = useDraft(threadId);" },
    ],
  },
  {
    id: "h2",
    range: "@@ -31,0 +31,1",
    decision: "pending",
    lines: [{ kind: "added", text: "    if (!threadId) return;" }],
  },
];

const HUNKS: readonly DiffHunk[] = [
  {
    id: "h1",
    range: "@@ -12,6 +12,7",
    decision: "pending",
    lines: [
      { kind: "context", text: "  const composer = useComposer();" },
      { kind: "removed", text: '  const [draft, setDraft] = useState("");' },
      { kind: "added", text: "  const draft = useDraft(threadId);" },
    ],
  },
  {
    id: "h2",
    range: "@@ -31,4 +32,5",
    decision: "pending",
    lines: [
      { kind: "context", text: "  useEffect(() => {" },
      { kind: "added", text: "    if (!threadId) return;" },
      { kind: "context", text: "    hydrate(draft);" },
    ],
  },
  {
    id: "h3",
    range: "@@ -58,3 +60,3",
    decision: "pending",
    lines: [
      { kind: "removed", text: "  return <form onSubmit={send}>" },
      { kind: "added", text: "  return <form onSubmit={composer.send}>" },
    ],
  },
];

const withDecisions = (...decisions: HunkDecision[]) =>
  HUNKS.map((hunk, i) => ({ ...hunk, decision: decisions[i] ?? "pending" }));

const handlers = { onKeep: noop, onDiscard: noop, onApply: noop };

export function ReviewableDiffLive() {
  const [decisions, setDecisions] = useState<Record<string, HunkDecision>>({});
  const decide = (id: string, decision: HunkDecision) =>
    setDecisions((current) => ({ ...current, [id]: decision }));
  return (
    <ReviewableDiff
      filename="composer.tsx"
      hunks={LIVE_HUNKS.map((hunk) => ({
        ...hunk,
        decision: decisions[hunk.id] ?? "pending",
      }))}
      onKeep={(id) => decide(id, "kept")}
      onDiscard={(id) => decide(id, "discarded")}
      onApply={() => setDecisions({})}
    />
  );
}

export function ReviewableDiffInReview() {
  return (
    <ReviewableDiff
      filename="composer.tsx"
      hunks={withDecisions("kept", "discarded", "pending")}
      {...handlers}
    />
  );
}

export function ReviewableDiffReady() {
  return (
    <ReviewableDiff
      filename="composer.tsx"
      hunks={withDecisions("kept", "discarded", "kept")}
      {...handlers}
    />
  );
}

export function ReviewableDiffAllDiscarded() {
  return (
    <ReviewableDiff
      filename="composer.tsx"
      hunks={withDecisions("discarded", "discarded", "discarded")}
      {...handlers}
    />
  );
}

export function ReviewableDiffReadOnly() {
  return (
    <ReviewableDiff
      filename="composer.tsx"
      hunks={withDecisions("kept", "kept", "discarded")}
    />
  );
}

export function ReviewableDiffLongLines() {
  return (
    <ReviewableDiff
      filename="packages/react/src/runtimes/remote-thread-list/RemoteThreadListThreadListRuntimeCore.tsx"
      hunks={[
        {
          id: "l1",
          range: "@@ -204,9 +204,14",
          decision: "pending",
          lines: [
            {
              kind: "context",
              text: "  public async switchToThread(threadIdOrRemoteId: string): Promise<void> {",
            },
            {
              kind: "removed",
              text: "    const data = this._state.value.threadData[threadIdOrRemoteId];",
            },
            {
              kind: "added",
              text: "    const data = this._state.value.threadData[threadIdOrRemoteId] ?? this._resolveByRemoteId(threadIdOrRemoteId);",
            },
            {
              kind: "added",
              text: "    if (!data) throw new Error(`Thread ${threadIdOrRemoteId} is not in the list and could not be loaded from the adapter`);",
            },
          ],
        },
      ]}
      {...handlers}
    />
  );
}
