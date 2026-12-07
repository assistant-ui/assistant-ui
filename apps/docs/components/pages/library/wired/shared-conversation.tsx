"use client";

import { useState } from "react";
import {
  SharedConversation,
  type SharedTurn,
} from "@/components/assistant-ui/elements/shared-conversation";
import { WiredThread, useTicks, useWiredStatus } from "./wired-thread";

const OPEN_TENTHS = 10;
const REPLY_TENTHS = 16;

/** A conversation someone else shared by link, and what continuing it answers. */
type Link = {
  prompt: string;
  title: string;
  sharedBy: string;
  sharedAt: string;
  turns: readonly SharedTurn[];
  reply: string;
};

const LINKS: readonly Link[] = [
  {
    prompt: "Open harry's shared link",
    title: "Draft restore across threads",
    sharedBy: "harry",
    sharedAt: "2 days ago",
    turns: [
      {
        id: "1",
        role: "user",
        text: "Why did the draft survive the thread switch?",
      },
      {
        id: "2",
        role: "assistant",
        text: "The composer read a slot keyed by the old thread. Clearing it on switch fixes it at the source.",
      },
    ],
    reply:
      "Picking up from harry's chat: the fix is one line in useComposerDraft. Want a test that switches threads twice?",
  },
  {
    prompt: "Open the shared migration plan",
    title: "Postgres 17 migration",
    sharedBy: "mara",
    sharedAt: "this morning",
    turns: [
      { id: "1", role: "user", text: "Can we upgrade without downtime?" },
      {
        id: "2",
        role: "assistant",
        text: "Yes, with logical replication to a new cluster and a 30 second cutover at the end.",
      },
    ],
    reply:
      "Continuing mara's plan: the replica needs about 2 hours to catch up on 180 GB, so the cutover can be Thursday night.",
  },
];

const linkFor = (prompt: string): Link =>
  LINKS.find((link) => link.prompt === prompt) ?? {
    prompt,
    title: prompt,
    sharedBy: "ana",
    sharedAt: "just now",
    turns: [{ id: "1", role: "user", text: prompt }],
    reply: "Continued here. The shared copy stays as it was.",
  };

const STATUS = {
  idle: ["Waiting", "No shared link has been opened yet."],
  opening: ["Opening", "The shared conversation is loading."],
  shared: [
    "Read only",
    "The shared conversation can be read here but not added to.",
  ],
  continuing: ["Continuing", "The conversation was copied into your own chat."],
  done: ["Continued", "Your copy goes on. The shared one is unchanged."],
  stopped: ["Stopped", "The reply was stopped before it finished."],
} as const;

/** Open a shared conversation, read it, and continue it in your own chat. */
export function WiredSharedConversation() {
  const [run, setRun] = useState<{
    id: number;
    link: Link;
    continued: boolean;
    stopped: boolean;
  } | null>(null);
  const ticks = useTicks(
    run !== null && !run.stopped,
    100,
    `${run?.id}-${run?.continued}`,
    run?.continued ? REPLY_TENTHS : OPEN_TENTHS,
  );
  const running =
    run !== null &&
    !run.stopped &&
    ticks < (run.continued ? REPLY_TENTHS : OPEN_TENTHS);
  const phase = !run
    ? "idle"
    : run.stopped
      ? "stopped"
      : run.continued
        ? running
          ? "continuing"
          : "done"
        : running
          ? "opening"
          : "shared";
  const [label, note] = STATUS[phase];
  useWiredStatus(label, note);

  return (
    <WiredThread
      starters={LINKS.map((link) => link.prompt)}
      placeholder="Or paste a shared link"
      hint="Open a conversation someone shared with you."
      prompt={
        run?.continued
          ? `Continue “${run.link.title}”`
          : (run?.link.prompt ?? null)
      }
      running={running}
      onSend={(prompt) =>
        setRun({
          id: (run?.id ?? 0) + 1,
          link: linkFor(prompt),
          continued: false,
          stopped: false,
        })
      }
      onStop={() =>
        setRun((current) => current && { ...current, stopped: true })
      }
    >
      {run &&
        (phase === "opening" ? (
          <p className="text-muted-foreground text-sm">Opening the link</p>
        ) : phase === "shared" ? (
          <SharedConversation
            title={run.link.title}
            sharedBy={run.link.sharedBy}
            sharedAt={run.link.sharedAt}
            turns={run.link.turns}
            onContinue={() =>
              setRun((current) => current && { ...current, continued: true })
            }
            className="fade-in slide-in-from-bottom-1 animate-in duration-500"
          />
        ) : phase === "continuing" ? (
          <p className="text-muted-foreground text-sm">
            Copying {run.link.turns.length} messages into your chat
          </p>
        ) : phase === "stopped" ? (
          <p className="text-muted-foreground text-sm">
            Stopped before it finished.
          </p>
        ) : (
          <p className="fade-in animate-in text-sm leading-relaxed duration-500">
            {run.link.reply}
          </p>
        ))}
    </WiredThread>
  );
}
