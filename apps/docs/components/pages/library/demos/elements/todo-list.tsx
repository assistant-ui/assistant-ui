"use client";

import {
  TodoList,
  type TodoItem,
} from "@/components/assistant-ui/elements/todo-list";
import { useStoryPhases } from "@/components/demo/hooks/use-demo";

const REVISIONS: readonly (readonly TodoItem[])[] = [
  [
    {
      id: "read",
      text: "Read the failing test",
      description: "Trace the converter's current behavior.",
      status: "active",
    },
    { id: "fix", text: "Fix the converter", status: "pending" },
    { id: "scope", text: "Rewrite the fixture", status: "cancelled" },
    { id: "verify", text: "Re-run the suite", status: "pending" },
  ],
  [
    {
      id: "read",
      text: "Read the failing test",
      description: "Trace the converter's current behavior.",
      status: "done",
    },
    { id: "fix", text: "Fix the converter", status: "active" },
    { id: "scope", text: "Rewrite the fixture", status: "cancelled" },
    { id: "verify", text: "Re-run the suite", status: "pending" },
  ],
  [
    {
      id: "read",
      text: "Read the failing test",
      description: "Trace the converter's current behavior.",
      status: "done",
    },
    { id: "fix", text: "Fix the converter", status: "done" },
    { id: "scope", text: "Rewrite the fixture", status: "cancelled" },
    { id: "guard", text: "Add a guard for empty parts", status: "active" },
    { id: "verify", text: "Re-run the suite", status: "pending" },
  ],
  [
    {
      id: "read",
      text: "Read the failing test",
      description: "Trace the converter's current behavior.",
      status: "done",
    },
    { id: "fix", text: "Fix the converter", status: "done" },
    { id: "scope", text: "Rewrite the fixture", status: "cancelled" },
    { id: "guard", text: "Add a guard for empty parts", status: "done" },
    { id: "verify", text: "Re-run the suite", status: "done" },
  ],
];

const PHASES = [2000, 2200, 2400, 0] as const;

const PENDING: readonly TodoItem[] = [
  { id: "read", text: "Read the failing test", status: "pending" },
  { id: "fix", text: "Fix the converter", status: "pending" },
  { id: "verify", text: "Re-run the suite", status: "pending" },
];

export function TodoListLive() {
  const { phase } = useStoryPhases(PHASES);
  const items = REVISIONS[Math.min(phase, REVISIONS.length - 1)]!;

  return <TodoList items={items} revision={Math.min(phase, 3) + 1} />;
}

export function TodoListEmpty() {
  return <TodoList items={[]} />;
}

export function TodoListNotStarted() {
  return <TodoList items={PENDING} revision={1} />;
}

export function TodoListFolded() {
  return (
    <TodoList
      title="Release 0.12"
      revision={6}
      maxVisible={3}
      items={[
        { id: "1", text: "Freeze the main branch", status: "done" },
        { id: "2", text: "Generate the changelog", status: "done" },
        { id: "3", text: "Bump package versions", status: "done" },
        { id: "4", text: "Run the full test matrix", status: "done" },
        {
          id: "5",
          text: "Publish to npm",
          description: "17 packages, in dependency order.",
          status: "active",
        },
        { id: "6", text: "Tag the release on GitHub", status: "pending" },
        {
          id: "7",
          text: "Update the docs version switcher",
          status: "pending",
        },
        { id: "8", text: "Post the release notes", status: "pending" },
      ]}
    />
  );
}

export function TodoListFailed() {
  return (
    <TodoList
      revision={3}
      items={[
        { id: "read", text: "Read the failing test", status: "done" },
        {
          id: "fix",
          text: "Fix the converter",
          status: "failed",
          reason:
            "Type error in converter.ts:42, ToolCallPart has no field args.",
        },
        {
          id: "types",
          text: "Update the part types",
          description: "Rename args to input across the message parts.",
          status: "active",
        },
        { id: "verify", text: "Re-run the suite", status: "pending" },
      ]}
    />
  );
}

export function TodoListDone() {
  return (
    <TodoList
      revision={4}
      description="Converter fix for empty tool results."
      items={[
        { id: "read", text: "Read the failing test", status: "done" },
        { id: "fix", text: "Fix the converter", status: "done" },
        { id: "guard", text: "Add a guard for empty parts", status: "done" },
        { id: "verify", text: "Re-run the suite", status: "done" },
      ]}
    />
  );
}

export function TodoListLongItems() {
  return (
    <TodoList
      title="Migrate the thread list"
      description="Move every workspace from the local store to the remote adapter without losing drafts."
      items={[
        {
          id: "a",
          text: "Inventory every call site that reads from the local thread list store, including tests",
          status: "done",
        },
        {
          id: "b",
          text: "Implement the remote adapter with optimistic renames, archive, and unarchive",
          description:
            "Mirror the local adapter's API so call sites keep working, then swap the store behind a feature flag.",
          status: "active",
        },
        {
          id: "c",
          text: "Backfill existing threads and verify counts per workspace match",
          status: "pending",
        },
      ]}
    />
  );
}
