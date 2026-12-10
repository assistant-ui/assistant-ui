"use client";

import { useState } from "react";
import {
  ReviewableDiff,
  type DiffHunk,
  type HunkDecision,
} from "@/components/assistant-ui/elements/reviewable-diff";
import { WiredThread, useTicks, useWiredStatus } from "./wired-thread";

const DRAFT_TENTHS = 16;

type Proposal = {
  prompt: string;
  filename: string;
  hunks: readonly DiffHunk[];
};

const PROPOSALS: readonly Proposal[] = [
  {
    prompt: "Keep drafts per thread",
    filename: "composer.tsx",
    hunks: [
      {
        id: "h1",
        range: "@@ -12,6 +12,7",
        decision: "pending",
        lines: [
          { kind: "context", text: "  const composer = useComposer();" },
          {
            kind: "removed",
            text: '  const [draft, setDraft] = useState("");',
          },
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
    ],
  },
  {
    prompt: "Tighten the retry policy",
    filename: "fetch-with-retry.ts",
    hunks: [
      {
        id: "h1",
        range: "@@ -4,3 +4,3",
        decision: "pending",
        lines: [
          { kind: "removed", text: "const MAX_ATTEMPTS = 5;" },
          { kind: "added", text: "const MAX_ATTEMPTS = 3;" },
        ],
      },
      {
        id: "h2",
        range: "@@ -18,4 +18,5",
        decision: "pending",
        lines: [
          { kind: "context", text: "  if (response.ok) return response;" },
          {
            kind: "added",
            text: "  if (response.status < 500) throw new HttpError(response);",
          },
          { kind: "context", text: "  await sleep(backoff(attempt));" },
        ],
      },
    ],
  },
];

const proposalFor = (prompt: string): Proposal =>
  PROPOSALS.find((proposal) => proposal.prompt === prompt) ?? {
    prompt,
    filename: "TODO.md",
    hunks: [
      {
        id: "h1",
        range: "@@ -1,2 +1,3",
        decision: "pending",
        lines: [
          { kind: "context", text: "## Next" },
          { kind: "added", text: `- ${prompt}` },
        ],
      },
    ],
  };

const STATUS = {
  idle: ["Waiting", "No change has been asked for yet."],
  drafting: [
    "Drafting",
    "The change is being written before it is offered for review.",
  ],
  review: [
    "In review",
    "Keep or discard each hunk. Apply waits until all are decided.",
  ],
  ready: [
    "Reviewed",
    "Every hunk is decided, so the kept ones can be applied.",
  ],
  applied: ["Applied", "Only the kept hunks were written to the file."],
  stopped: ["Stopped", "The change was stopped before it was offered."],
} as const;

/** Ask for a change, then keep or discard each hunk before it is applied. */
export function WiredReviewableDiff() {
  const [run, setRun] = useState<{
    id: number;
    proposal: Proposal;
    decisions: Record<string, HunkDecision>;
    applied: boolean;
    stopped: boolean;
  } | null>(null);
  const tick = useTicks(
    run !== null && !run.stopped,
    100,
    run?.id,
    DRAFT_TENTHS,
  );
  const drafting = run !== null && !run.stopped && tick < DRAFT_TENTHS;
  const hunks =
    run?.proposal.hunks.map((hunk) => ({
      ...hunk,
      decision: run.decisions[hunk.id] ?? "pending",
    })) ?? [];
  const kept = hunks.filter((hunk) => hunk.decision === "kept").length;
  const phase = !run
    ? "idle"
    : run.stopped
      ? "stopped"
      : drafting
        ? "drafting"
        : run.applied
          ? "applied"
          : hunks.some((hunk) => hunk.decision === "pending")
            ? "review"
            : "ready";
  const [label, note] = STATUS[phase];
  useWiredStatus(label, note);

  const decide = (id: string, decision: HunkDecision) =>
    setRun(
      (current) =>
        current && {
          ...current,
          decisions: { ...current.decisions, [id]: decision },
        },
    );

  return (
    <WiredThread
      starters={PROPOSALS.map((proposal) => proposal.prompt)}
      placeholder="Or ask for another change"
      hint="Ask for a change and review it hunk by hunk before it lands."
      prompt={run?.proposal.prompt ?? null}
      running={drafting}
      onSend={(prompt) =>
        setRun({
          id: (run?.id ?? 0) + 1,
          proposal: proposalFor(prompt),
          decisions: {},
          applied: false,
          stopped: false,
        })
      }
      onStop={() =>
        setRun((current) => current && { ...current, stopped: true })
      }
    >
      {run &&
        (phase === "drafting" ? (
          <p className="text-muted-foreground text-sm">
            Drafting a change to {run.proposal.filename}
          </p>
        ) : phase === "stopped" ? (
          <p className="text-muted-foreground text-sm">
            Stopped before the change was ready.
          </p>
        ) : (
          <>
            <p className="fade-in animate-in text-sm leading-relaxed duration-500">
              Here is the change to {run.proposal.filename}. Keep what you want.
            </p>
            <ReviewableDiff
              filename={run.proposal.filename}
              hunks={hunks}
              {...(run.applied
                ? {}
                : {
                    onKeep: (id: string) => decide(id, "kept"),
                    onDiscard: (id: string) => decide(id, "discarded"),
                    onApply: () =>
                      setRun(
                        (current) => current && { ...current, applied: true },
                      ),
                  })}
              className="w-full"
            />
            {run.applied && (
              <p className="fade-in animate-in text-sm leading-relaxed duration-500">
                {kept === 0
                  ? "Nothing was kept, so the file is unchanged."
                  : `Applied ${kept} of ${hunks.length} ${hunks.length === 1 ? "hunk" : "hunks"} to ${run.proposal.filename}.`}
              </p>
            )}
          </>
        ))}
    </WiredThread>
  );
}
