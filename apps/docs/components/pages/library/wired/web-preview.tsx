"use client";

import { useState } from "react";
import { WebPreview } from "@/components/assistant-ui/elements/web-preview";
import { WiredThread, useTicks, useWiredStatus } from "./wired-thread";

const LOAD_TENTHS = 16;

/** A page the assistant builds and previews in the reply. */
type Page = {
  prompt: string;
  origin: string;
  heading: string;
  body: string;
  bars: readonly number[];
  reply: string;
};

const PAGES: readonly Page[] = [
  {
    prompt: "Make a quarterly summary page",
    origin: "q3-summary.preview.app",
    heading: "Quarterly summary",
    body: "Revenue rose 14% on Q2. Churn held at 2.1%.",
    bars: [62, 38, 84, 51],
    reply: "The page is up. Reload it after you edit the numbers.",
  },
  {
    prompt: "Build a status page for the API",
    origin: "status.preview.app",
    heading: "All systems normal",
    body: "API, dashboard and webhooks are up. Last incident 12 days ago.",
    bars: [90, 92, 88, 91, 93, 90],
    reply: "The status page reads uptime for the last six days.",
  },
];

const pageFor = (prompt: string): Page =>
  PAGES.find((page) => page.prompt === prompt) ?? {
    prompt,
    origin: "draft.preview.app",
    heading: prompt,
    body: "A first draft. Tell me what to change.",
    bars: [40, 60, 50],
    reply: "Here is a first draft of the page.",
  };

const STATUS = {
  idle: ["Waiting", "No page has been built yet."],
  loading: ["Loading", "The chrome is up while the page inside it loads."],
  ready: ["Ready", "The page shows inside the URL bar and its controls."],
  stopped: ["Stopped", "The build was stopped before the page loaded."],
} as const;

/** Ask for a page, watch the preview load, and reload it. */
export function WiredWebPreview() {
  const [run, setRun] = useState<{
    id: number;
    page: Page;
    stopped: boolean;
  } | null>(null);
  const tick = useTicks(
    run !== null && !run.stopped,
    100,
    run?.id,
    LOAD_TENTHS,
  );
  const running = run !== null && !run.stopped && tick < LOAD_TENTHS;
  const phase = !run
    ? "idle"
    : run.stopped
      ? "stopped"
      : running
        ? "loading"
        : "ready";
  const [label, note] = STATUS[phase];
  useWiredStatus(label, note);

  return (
    <WiredThread
      starters={PAGES.map((page) => page.prompt)}
      placeholder="Or describe a page"
      hint="Ask for a page and it is previewed in the reply."
      prompt={run?.page.prompt ?? null}
      running={running}
      onSend={(prompt) =>
        setRun({
          id: (run?.id ?? 0) + 1,
          page: pageFor(prompt),
          stopped: false,
        })
      }
      onStop={() =>
        setRun((current) => current && { ...current, stopped: true })
      }
    >
      {run &&
        (phase === "stopped" ? (
          <p className="text-muted-foreground text-sm">
            Stopped before the page loaded.
          </p>
        ) : (
          <>
            <WebPreview
              origin={run.page.origin}
              loading={running}
              onReload={() =>
                setRun(
                  (current) =>
                    current && {
                      ...current,
                      id: current.id + 1,
                      stopped: false,
                    },
                )
              }
            >
              <div className="flex flex-col gap-3 p-5">
                <span className="text-[15px] font-medium tracking-tight">
                  {run.page.heading}
                </span>
                <span className="text-foreground/55 text-xs leading-relaxed">
                  {run.page.body}
                </span>
                <div className="flex items-end gap-1.5">
                  {run.page.bars.map((height, i) => (
                    <span
                      key={i}
                      className="w-6 rounded-t bg-blue-500/70 dark:bg-blue-400/70"
                      style={{ height: `${height * 0.4}px` }}
                    />
                  ))}
                </div>
              </div>
            </WebPreview>
            {!running && (
              <p className="fade-in animate-in text-sm leading-relaxed duration-500">
                {run.page.reply}
              </p>
            )}
          </>
        ))}
    </WiredThread>
  );
}
