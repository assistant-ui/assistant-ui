"use client";

import { useState } from "react";
import {
  FileTree,
  type FileTreeNode,
} from "@/components/assistant-ui/elements/file-tree";
import { WiredThread, useTicks, useWiredStatus } from "./wired-thread";

const NODE_MS = 380;

type Summary = {
  prompt: string;
  nodes: readonly FileTreeNode[];
  reply: string;
};

const SUMMARIES: readonly Summary[] = [
  {
    prompt: "What changed on this branch?",
    nodes: [
      { path: "core", name: "packages/core/src", depth: 0, kind: "folder" },
      {
        path: "core/convert",
        name: "convertMessages.ts",
        depth: 1,
        kind: "file",
        additions: 24,
        deletions: 6,
      },
      {
        path: "core/convert-test",
        name: "convertMessages.test.ts",
        depth: 1,
        kind: "file",
        additions: 41,
      },
      { path: "ui", name: "packages/ui/src", depth: 0, kind: "folder" },
      {
        path: "ui/composer",
        name: "composer.tsx",
        depth: 1,
        kind: "file",
        additions: 8,
        deletions: 3,
      },
      {
        path: "changeset",
        name: ".changeset/tidy-pans-shave.md",
        depth: 0,
        kind: "file",
        additions: 5,
      },
    ],
    reply:
      "Mostly the message converter and its tests, plus a small composer fix and a changeset.",
  },
  {
    prompt: "What did the last commit touch?",
    nodes: [
      { path: "docs", name: "apps/docs/content", depth: 0, kind: "folder" },
      {
        path: "docs/drafts",
        name: "drafts.mdx",
        depth: 1,
        kind: "file",
        additions: 32,
        deletions: 12,
      },
      {
        path: "docs/meta",
        name: "meta.json",
        depth: 1,
        kind: "file",
        additions: 1,
      },
    ],
    reply:
      "Only docs: the drafts guide was rewritten and added to the sidebar.",
  },
  {
    prompt: "Show the files in my stash",
    nodes: [
      {
        path: "env",
        name: ".env.example",
        depth: 0,
        kind: "file",
        additions: 2,
      },
      { path: "server", name: "server", depth: 0, kind: "folder" },
      {
        path: "server/route",
        name: "route.ts",
        depth: 1,
        kind: "file",
        additions: 6,
        deletions: 9,
      },
    ],
    reply:
      "The stash holds an env example and a route change. Nothing is lost.",
  },
];

const summaryFor = (prompt: string): Summary =>
  SUMMARIES.find((summary) => summary.prompt === prompt) ?? {
    prompt,
    nodes: [
      {
        path: "readme",
        name: "README.md",
        depth: 0,
        kind: "file",
        additions: 3,
        deletions: 1,
      },
    ],
    reply: "Only the README matches that.",
  };

const total = (
  nodes: readonly FileTreeNode[],
  key: "additions" | "deletions",
) => nodes.reduce((sum, node) => sum + (node[key] ?? 0), 0);

const STATUS = {
  idle: ["Waiting", "Nothing has been asked yet."],
  running: ["Listing", "Each file joins the tree as the diff is read."],
  done: ["Done", "The tree shows every changed file with its line counts."],
  stopped: ["Stopped", "The listing was stopped, so the tree is partial."],
} as const;

/** Ask what changed and get the files back as a tree with their line counts. */
export function WiredFileTree() {
  const [run, setRun] = useState<{
    id: number;
    summary: Summary;
    stoppedAt: number | null;
  } | null>(null);
  const count = run?.summary.nodes.length ?? 0;
  const ticks = useTicks(
    run !== null && run.stoppedAt === null,
    NODE_MS,
    run?.id,
    count,
  );
  const stopped = run !== null && run.stoppedAt !== null;
  const running = run !== null && !stopped && ticks < count;
  const phase = !run
    ? "idle"
    : stopped
      ? "stopped"
      : running
        ? "running"
        : "done";
  const [label, note] = STATUS[phase];
  useWiredStatus(label, note);

  return (
    <WiredThread
      starters={SUMMARIES.map((summary) => summary.prompt)}
      placeholder="Or ask about another change"
      hint="Ask what changed and the files come back as a tree."
      prompt={run?.summary.prompt ?? null}
      running={running}
      onSend={(prompt) =>
        setRun({
          id: (run?.id ?? 0) + 1,
          summary: summaryFor(prompt),
          stoppedAt: null,
        })
      }
      onStop={() =>
        setRun((current) => current && { ...current, stoppedAt: ticks + 1 })
      }
    >
      {run && (
        <>
          <FileTree
            key={run.id}
            nodes={run.summary.nodes}
            visibleCount={Math.min(run.stoppedAt ?? ticks + 1, count)}
            totalAdditions={total(run.summary.nodes, "additions")}
            totalDeletions={total(run.summary.nodes, "deletions")}
            className="w-full"
          />
          {!running && (
            <p className="fade-in animate-in text-sm leading-relaxed duration-500">
              {stopped
                ? "Stopped before every file was listed."
                : run.summary.reply}
            </p>
          )}
        </>
      )}
    </WiredThread>
  );
}
