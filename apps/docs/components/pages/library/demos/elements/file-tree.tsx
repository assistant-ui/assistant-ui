"use client";

import {
  FileTree,
  type FileTreeNode,
} from "@/components/assistant-ui/elements/file-tree";
import { useStoryPhases } from "@/components/demo/hooks/use-demo";

const NODES: readonly FileTreeNode[] = [
  { path: "packages", name: "packages/core/src", depth: 0, kind: "folder" },
  {
    path: "converter",
    name: "convertMessages.ts",
    depth: 1,
    kind: "file",
    additions: 24,
    deletions: 6,
  },
  {
    path: "converter-test",
    name: "convertMessages.test.ts",
    depth: 1,
    kind: "file",
    additions: 41,
  },
  { path: "ui", name: "packages/ui/src", depth: 0, kind: "folder" },
  {
    path: "composer",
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
];

const sum = (key: "additions" | "deletions") =>
  NODES.reduce((total, node) => total + (node[key] ?? 0), 0);

const PHASES = [420, 420, 420, 420, 420, 0] as const;

export function FileTreeLive() {
  const { phase } = useStoryPhases(PHASES);
  return (
    <FileTree
      nodes={NODES}
      visibleCount={Math.min(phase + 1, NODES.length)}
      totalAdditions={78}
      totalDeletions={9}
    />
  );
}

export function FileTreeStreaming() {
  return (
    <FileTree
      nodes={NODES}
      visibleCount={3}
      totalAdditions={sum("additions")}
      totalDeletions={sum("deletions")}
    />
  );
}

export function FileTreeEmpty() {
  return (
    <FileTree
      nodes={[]}
      visibleCount={0}
      totalAdditions={0}
      totalDeletions={0}
    />
  );
}

export function FileTreeDeletionsOnly() {
  return (
    <FileTree
      nodes={[
        {
          path: "legacy",
          name: "packages/react/src/legacy",
          depth: 0,
          kind: "folder",
        },
        {
          path: "legacy-draft",
          name: "useLegacyDraft.ts",
          depth: 1,
          kind: "file",
          deletions: 42,
        },
        {
          path: "legacy-thread",
          name: "LegacyThread.tsx",
          depth: 1,
          kind: "file",
          deletions: 118,
        },
        {
          path: "legacy-index",
          name: "index.ts",
          depth: 1,
          kind: "file",
          deletions: 4,
        },
      ]}
      visibleCount={4}
      totalAdditions={0}
      totalDeletions={164}
    />
  );
}

export function FileTreeDeepTree() {
  return (
    <FileTree
      nodes={[
        { path: "a", name: "packages", depth: 0, kind: "folder" },
        { path: "b", name: "react", depth: 1, kind: "folder" },
        { path: "c", name: "src/runtimes", depth: 2, kind: "folder" },
        { path: "d", name: "remote-thread-list", depth: 3, kind: "folder" },
        {
          path: "e",
          name: "RemoteThreadListThreadListRuntimeCore.tsx",
          depth: 4,
          kind: "file",
          additions: 128,
          deletions: 61,
        },
        {
          path: "f",
          name: "RemoteThreadListHookInstanceManager.tsx",
          depth: 4,
          kind: "file",
          additions: 12,
          deletions: 40,
        },
        {
          path: "g",
          name: "remote-thread-list.integration.test.ts",
          depth: 4,
          kind: "file",
          additions: 1204,
        },
        {
          path: "h",
          name: "pnpm-lock.yaml",
          depth: 0,
          kind: "file",
          additions: 3418,
          deletions: 2977,
        },
      ]}
      visibleCount={8}
      totalAdditions={4762}
      totalDeletions={3078}
    />
  );
}
