"use client";

import { useState } from "react";
import {
  ContextDisplayContext,
  useContextDisplay,
  useContextDisplayState,
} from "@/components/assistant-ui/utils/context-display-state";
import type { TokenUsage } from "@/components/assistant-ui/utils/context-usage";
import { ContextDisplay } from "@/components/assistant-ui/elements/context-display";
import {
  field,
  fieldInteractive,
  mono,
  paper,
} from "@/components/assistant-ui/elements/surfaces";
import { cn } from "@/lib/utils";

const WINDOW = 200_000;
const TURN = 18_400;

type Feed = {
  threadId: string;
  threadCount: number;
  reported: number;
  usage: TokenUsage | undefined;
};

const usageAt = (total: number): TokenUsage => ({
  totalTokens: total,
  inputTokens: Math.round(total * 0.88),
  outputTokens: total - Math.round(total * 0.88),
});

const count = (tokens: number | undefined) =>
  tokens === undefined ? "undefined" : tokens.toLocaleString("en-US");

function HeldState() {
  const { totalTokens, percent, modelContextWindow, usage } =
    useContextDisplay();
  return (
    <>
      <dt className={cn(mono, "text-muted-foreground")}>totalTokens</dt>
      <dd className={cn(mono, "text-end")}>{count(totalTokens)}</dd>
      <dt className={cn(mono, "text-muted-foreground")}>percent</dt>
      <dd className={cn(mono, "text-end")}>{percent.toFixed(1)}</dd>
      <dt className={cn(mono, "text-muted-foreground")}>modelContextWindow</dt>
      <dd className={cn(mono, "text-end")}>{count(modelContextWindow)}</dd>
      <dt className={cn(mono, "text-muted-foreground")}>usage.totalTokens</dt>
      <dd className={cn(mono, "text-end")}>{count(usage?.totalTokens)}</dd>
    </>
  );
}

function StateReadout({ feed }: { feed: Feed }) {
  const { contextValue, hasUsage } = useContextDisplayState(
    feed.usage,
    feed.threadId,
    WINDOW,
  );
  return (
    <dl
      className={cn(
        field,
        "grid grid-cols-[minmax(0,1fr)_auto] gap-x-4 gap-y-1.5 rounded-xl p-3",
      )}
    >
      <dt className={cn(mono, "text-muted-foreground")}>hasUsage</dt>
      <dd className={cn(mono, "text-end")}>{String(hasUsage)}</dd>
      <ContextDisplayContext.Provider value={contextValue}>
        <HeldState />
      </ContextDisplayContext.Provider>
    </dl>
  );
}

export function ElementsContextDisplayStateDemo() {
  const [feed, setFeed] = useState<Feed>({
    threadId: "thread-1",
    threadCount: 1,
    reported: 41_200,
    usage: usageAt(41_200),
  });
  const [last, setLast] = useState("Loaded thread 1 with 41,200 tokens.");

  const sendTurn = () => {
    setFeed((prev) => {
      const reported = Math.min(WINDOW, prev.reported + TURN);
      return { ...prev, reported, usage: usageAt(reported) };
    });
    setLast("A turn finished and reported its total.");
  };

  const streamWithoutTotal = () => {
    setFeed((prev) => ({
      ...prev,
      usage: { outputTokens: 640 },
    }));
    setLast("A streaming update arrived with no total.");
  };

  const switchThread = () => {
    setFeed((prev) => ({
      threadId: `thread-${prev.threadCount + 1}`,
      threadCount: prev.threadCount + 1,
      reported: 0,
      usage: undefined,
    }));
    setLast("Switched to a new thread with no usage yet.");
  };

  return (
    <div className="flex w-full max-w-xl flex-col gap-4">
      <div className={cn(paper, "flex flex-col gap-3 rounded-[20px] p-4")}>
        <div className="flex items-center justify-between gap-3">
          <span className="text-[13.5px] font-medium">
            Thread {feed.threadCount}
          </span>
          <div className="flex min-h-5 items-center">
            <ContextDisplay.Bar
              modelContextWindow={WINDOW}
              usage={feed.usage}
              resetKey={feed.threadId}
            />
          </div>
        </div>
        <p role="status" className="text-muted-foreground text-xs">
          {last}
        </p>
      </div>

      <div
        role="group"
        aria-label="Usage updates"
        className="flex flex-wrap gap-1.5"
      >
        {[
          { label: "Finish a turn", run: sendTurn },
          { label: "Stream without a total", run: streamWithoutTotal },
          { label: "Switch thread", run: switchThread },
        ].map((action) => (
          <button
            key={action.label}
            type="button"
            onClick={action.run}
            className={cn(
              fieldInteractive,
              "focus-visible:ring-foreground/20 rounded-lg px-2.5 py-1 text-xs outline-none focus-visible:ring-1",
            )}
          >
            {action.label}
          </button>
        ))}
      </div>

      <div className="grid gap-3 sm:grid-cols-2">
        <div className="flex flex-col gap-1.5">
          <span className="text-muted-foreground text-xs">Passed in</span>
          <dl
            className={cn(
              field,
              "grid grid-cols-[minmax(0,1fr)_auto] gap-x-4 gap-y-1.5 rounded-xl p-3",
            )}
          >
            <dt className={cn(mono, "text-muted-foreground")}>resetKey</dt>
            <dd className={cn(mono, "text-end")}>
              &quot;{feed.threadId}&quot;
            </dd>
            <dt className={cn(mono, "text-muted-foreground")}>
              usage.totalTokens
            </dt>
            <dd className={cn(mono, "text-end")}>
              {feed.usage ? count(feed.usage.totalTokens) : "no usage"}
            </dd>
          </dl>
        </div>
        <div className="flex flex-col gap-1.5">
          <span className="text-muted-foreground text-xs">Held</span>
          <StateReadout feed={feed} />
        </div>
      </div>
    </div>
  );
}
