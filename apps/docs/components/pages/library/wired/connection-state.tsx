"use client";

import { useState } from "react";
import {
  ConnectionState,
  type ConnectionPhase,
} from "@/components/assistant-ui/elements/connection-state";
import { WiredThread, useTicks, useWiredStatus } from "./wired-thread";

const WORD_MS = 120;
const RECONNECT_TICKS = 14;
const RESUMED_TICKS = 10;
const CAUGHT_UP = 8;

/** A reply whose stream may drop partway, and how the connection comes back. */
type Reply = {
  prompt: string;
  text: string;
  /** The word the stream drops at, or null when it never drops. */
  dropAt: number | null;
  /** Whether it reconnects by itself or waits for the reader. */
  auto: boolean;
};

const REPLIES: readonly Reply[] = [
  {
    prompt: "Draft the release notes",
    text: "Release 0.12 adds draft restore across thread switches, fixes a double send when Enter is held, and drops the legacy thread list. Run the codemod before upgrading if you import from the legacy path.",
    dropAt: 14,
    auto: true,
  },
  {
    prompt: "Summarize the incident",
    text: "The queue worker ran out of memory at 02:14 after a batch of 9,000 webhooks arrived at once. It restarted twice, replayed the backlog, and was healthy by 02:31. No events were lost.",
    dropAt: 11,
    auto: false,
  },
];

const replyFor = (prompt: string): Reply =>
  REPLIES.find((reply) => reply.prompt === prompt) ?? {
    prompt,
    text: "Here is a short answer that streamed in one go, with no drop along the way.",
    dropAt: null,
    auto: true,
  };

const STATUS = {
  idle: ["Waiting", "Nothing is streaming yet."],
  streaming: ["Streaming", "The reply is arriving and the connection is fine."],
  dropped: [
    "Dropped",
    "The connection dropped. The run kept going on the server, so nothing is lost.",
  ],
  reconnecting: [
    "Reconnecting",
    "Trying the stream again and counting attempts.",
  ],
  resumed: [
    "Resumed",
    "The stream picked up where it left off, with the words the server wrote meanwhile.",
  ],
  done: ["Done", "The reply finished and the notice cleared."],
  stopped: ["Stopped", "The reply was stopped by the reader."],
} as const;

/** Ask for a long reply and watch the connection drop, come back and catch up. */
export function WiredConnectionState() {
  const [run, setRun] = useState<{
    id: number;
    reply: Reply;
    /** The tick the reader pressed Reconnect at, or null before. */
    retriedAt: number | null;
    stopped: boolean;
  } | null>(null);
  const words = run?.reply.text.split(" ") ?? [];
  const dropAt = run?.reply.dropAt ?? null;
  const outageFrom = run?.reply.auto ? dropAt : (run?.retriedAt ?? null);
  const lastTick =
    dropAt === null
      ? words.length
      : outageFrom === null
        ? dropAt
        : outageFrom +
          Math.max(
            RECONNECT_TICKS + RESUMED_TICKS,
            words.length - dropAt - CAUGHT_UP + RECONNECT_TICKS,
          );
  const ticks = useTicks(
    run !== null && !run.stopped,
    WORD_MS,
    run?.id,
    lastTick,
  );
  const since = ticks - (outageFrom ?? 0);
  const connection: ConnectionPhase =
    dropAt === null || ticks < dropAt
      ? "online"
      : outageFrom === null
        ? "dropped"
        : since < RECONNECT_TICKS
          ? "reconnecting"
          : since < RECONNECT_TICKS + RESUMED_TICKS
            ? "resumed"
            : "online";
  const shown =
    dropAt === null || ticks < dropAt
      ? ticks
      : outageFrom === null || since < RECONNECT_TICKS
        ? dropAt
        : dropAt + CAUGHT_UP + since - RECONNECT_TICKS;
  const running = run !== null && !run.stopped && shown < words.length;
  const phase = !run
    ? "idle"
    : run.stopped
      ? "stopped"
      : connection !== "online"
        ? connection
        : running
          ? "streaming"
          : "done";
  const [label, note] = STATUS[phase];
  useWiredStatus(label, note);

  return (
    <WiredThread
      starters={REPLIES.map((reply) => reply.prompt)}
      placeholder="Or ask for something else"
      hint="Ask for a long reply and its connection drops partway through."
      prompt={run?.reply.prompt ?? null}
      running={running}
      onSend={(prompt) =>
        setRun({
          id: (run?.id ?? 0) + 1,
          reply: replyFor(prompt),
          retriedAt: null,
          stopped: false,
        })
      }
      onStop={() =>
        setRun((current) => current && { ...current, stopped: true })
      }
      aboveComposer={
        run &&
        !run.stopped && (
          <ConnectionState
            phase={connection}
            attempt={since < RECONNECT_TICKS / 2 ? 1 : 2}
            resumedTokens={11}
            onRetry={() =>
              setRun((current) => current && { ...current, retriedAt: ticks })
            }
          />
        )
      }
    >
      {run && (
        <>
          <p className="text-sm leading-relaxed">
            {words.slice(0, shown).join(" ")}
          </p>
          {run.stopped && (
            <p className="text-muted-foreground text-sm">
              Stopped before it finished.
            </p>
          )}
        </>
      )}
    </WiredThread>
  );
}
