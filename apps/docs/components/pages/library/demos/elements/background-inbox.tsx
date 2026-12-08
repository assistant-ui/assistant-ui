"use client";

import {
  BackgroundInbox,
  type BackgroundRun,
} from "@/components/assistant-ui/elements/background-inbox";
import { useStoryPhases } from "@/components/demo/hooks/use-demo";

const noop = () => {};

const RUNS: readonly BackgroundRun[] = [
  {
    id: "1",
    title: "Audit the adapters for parity gaps",
    state: "ready",
    elapsed: "4m",
    summary: "6 gaps found",
  },
  {
    id: "2",
    title: "Regenerate the API reference",
    state: "running",
    elapsed: "1m",
  },
  {
    id: "3",
    title: "Bump dependencies",
    state: "failed",
    elapsed: "2m",
    summary: "lockfile conflict",
  },
];

const RUNNING: readonly BackgroundRun[] = [
  {
    id: "1",
    title: "Audit the adapters for parity gaps",
    state: "running",
    elapsed: "4m",
  },
  {
    id: "2",
    title: "Regenerate the API reference",
    state: "running",
    elapsed: "1m",
  },
];

const PHASES = [2200, 0] as const;

export function BackgroundInboxLive() {
  const { phase } = useStoryPhases(PHASES);

  const runs =
    phase === 0
      ? RUNS
      : RUNS.map((run) =>
          run.state === "running"
            ? {
                ...run,
                state: "ready" as const,
                elapsed: "3m",
                summary: "142 pages written",
              }
            : run,
        );

  return <BackgroundInbox runs={runs} onCollect={noop} />;
}

export function BackgroundInboxEmpty() {
  return <BackgroundInbox runs={[]} onCollect={noop} />;
}

export function BackgroundInboxInFlight() {
  return <BackgroundInbox runs={RUNNING} onCollect={noop} />;
}

export function BackgroundInboxAllReady() {
  return (
    <BackgroundInbox
      onCollect={noop}
      runs={[
        {
          id: "1",
          title: "Audit the adapters for parity gaps",
          state: "ready",
          elapsed: "6m",
          summary: "6 gaps found",
        },
        {
          id: "2",
          title: "Regenerate the API reference",
          state: "ready",
          elapsed: "3m",
          summary: "142 pages written",
        },
      ]}
    />
  );
}

export function BackgroundInboxFailed() {
  return (
    <BackgroundInbox
      onCollect={noop}
      runs={[
        {
          id: "3",
          title: "Bump dependencies",
          state: "failed",
          elapsed: "2m",
          summary: "lockfile conflict",
        },
        {
          id: "2",
          title: "Regenerate the API reference",
          state: "running",
          elapsed: "1m",
        },
      ]}
    />
  );
}

export function BackgroundInboxReadOnly() {
  return (
    <BackgroundInbox
      runs={[
        {
          id: "1",
          title: "Audit the adapters for parity gaps",
          state: "ready",
          elapsed: "4m",
          summary: "6 gaps found",
        },
        ...RUNNING.slice(1),
      ]}
    />
  );
}

export function BackgroundInboxLongTitles() {
  return (
    <BackgroundInbox
      onCollect={noop}
      runs={[
        {
          id: "1",
          title:
            "Audit every runtime adapter for missing thread list methods and document the gaps",
          state: "ready",
          elapsed: "1h 12m",
          summary:
            "14 gaps across LangGraph, AI SDK, and the external store adapter",
        },
        {
          id: "2",
          title:
            "Port the composer tests from Jest to Vitest across all packages",
          state: "running",
          elapsed: "38m",
        },
      ]}
    />
  );
}
