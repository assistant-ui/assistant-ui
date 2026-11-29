"use client";

import { useAui, useAuiState } from "@assistant-ui/react";
import { Popover } from "@base-ui/react/popover";
import { BellIcon } from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import {
  BackgroundInbox,
  type BackgroundRun,
} from "@/components/assistant-ui/elements/background-inbox";
import { floating, mono } from "@/components/assistant-ui/elements/surfaces";
import { TooltipIconButton } from "@/components/assistant-ui/elements/tooltip-icon-button";
import {
  backgroundJobs,
  collectBackgroundJob,
  type BackgroundJob,
} from "../../lib/background";
import { createStore, useStore } from "../../lib/store";
import { cn } from "@/lib/utils";
import { showChat } from "./overlays";

/** A collected job whose chat is still opening; switching chats finishes a moment later. */
const delivering = createStore<BackgroundJob | null>(null);

function useDeliver() {
  const aui = useAui();
  return useCallback(
    (job: BackgroundJob) => {
      aui.thread().append({
        role: "assistant",
        content: [
          { type: "text", text: `${job.title}: done.\n\n${job.summary}` },
        ],
        startRun: false,
      });
      collectBackgroundJob(job.id);
    },
    [aui],
  );
}

/** Puts a collected job's result into its chat once that chat is open. Mounted for the app's whole life. */
export function BackgroundDelivery() {
  const job = useStore(delivering);
  const mainId = useAuiState((s) => s.threads.mainThreadId);
  const loading = useAuiState((s) => s.thread.isLoading);
  const deliver = useDeliver();

  useEffect(() => {
    if (!job || job.threadId !== mainId || loading) return;
    delivering.set(null);
    deliver(job);
  }, [job, mainId, loading, deliver]);

  return null;
}

/** The bell: work handed off to run in the background, collected back into its chat from here. */
export function ActivityButton({ onPicked }: { onPicked: () => void }) {
  const aui = useAui();
  const jobs = useStore(backgroundJobs);
  const ids = useAuiState((s) => s.threads.threadIds);
  const mainId = useAuiState((s) => s.threads.mainThreadId);
  const deliver = useDeliver();
  const [open, setOpen] = useState(false);
  const waiting = jobs.filter((job) => !job.collected);

  return (
    <Popover.Root open={open} onOpenChange={setOpen}>
      <Popover.Trigger
        render={
          <TooltipIconButton
            tooltip="Activity"
            aria-label={
              waiting.length > 0
                ? `Activity, ${waiting.length} in the background`
                : "Activity"
            }
            className="relative"
          />
        }
      >
        <BellIcon />
        {waiting.length > 0 && (
          <span
            aria-hidden
            className="bg-foreground/70 absolute end-0.5 top-0.5 size-1.5 rounded-full"
          />
        )}
      </Popover.Trigger>
      <Popover.Portal>
        <Popover.Positioner
          side="bottom"
          align="end"
          sideOffset={6}
          className="z-50 outline-none"
        >
          <Popover.Popup
            className={cn(
              floating,
              "flex w-80 max-w-[calc(100vw-2rem)] origin-(--transform-origin) flex-col gap-2 rounded-2xl p-2 outline-none",
              "transition-[opacity,scale] duration-200 ease-[cubic-bezier(0.23,1,0.32,1)] data-ending-style:scale-[0.97] data-ending-style:opacity-0 data-starting-style:scale-[0.97] data-starting-style:opacity-0 motion-reduce:transition-none",
            )}
          >
            <Popover.Title
              className={cn(
                mono,
                "text-muted-foreground px-2 pt-1 font-normal",
              )}
            >
              activity
            </Popover.Title>
            {waiting.length === 0 ? (
              <p className="text-muted-foreground px-2 pb-2 text-[13px]">
                Nothing is running in the background.
              </p>
            ) : (
              <Runs
                jobs={waiting}
                onCollect={(job) => {
                  setOpen(false);
                  showChat();
                  onPicked();
                  if (job.threadId === mainId || !ids.includes(job.threadId)) {
                    deliver(job);
                    return;
                  }
                  delivering.set(job);
                  aui.threads().switchToThread(job.threadId);
                }}
              />
            )}
          </Popover.Popup>
        </Popover.Positioner>
      </Popover.Portal>
    </Popover.Root>
  );
}

const elapsed = (ms: number) => {
  const seconds = Math.max(0, Math.round(ms / 1000));
  return seconds < 60
    ? `${seconds}s`
    : `${Math.floor(seconds / 60)}m ${seconds % 60}s`;
};

function toRun(job: BackgroundJob, now: number): BackgroundRun {
  const ran = now - job.startedAt;
  if (job.failed)
    return {
      id: job.id,
      title: job.title,
      state: "failed",
      elapsed: elapsed(ran),
    };
  if (ran < job.durationMs)
    return {
      id: job.id,
      title: job.title,
      state: "running",
      elapsed: elapsed(ran),
    };
  return {
    id: job.id,
    title: job.title,
    state: "ready",
    elapsed: elapsed(job.durationMs),
    summary: job.summary,
  };
}

/** The jobs with their running clocks; mounted only while the popover shows them. */
function Runs({
  jobs,
  onCollect,
}: {
  jobs: readonly BackgroundJob[];
  onCollect: (job: BackgroundJob) => void;
}) {
  const [now, setNow] = useState(() => Date.now());
  const running = jobs.some((job) => now - job.startedAt < job.durationMs);

  useEffect(() => {
    if (!running) return;
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, [running]);

  return (
    <BackgroundInbox
      className="max-w-none"
      runs={jobs.map((job) => toRun(job, now))}
      onCollect={(id) => {
        const job = jobs.find((entry) => entry.id === id);
        if (job && now - job.startedAt >= job.durationMs) onCollect(job);
      }}
    />
  );
}
