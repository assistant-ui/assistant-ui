"use client";

import { useState } from "react";
import { paper } from "@/components/assistant-ui/elements/surfaces";
import { MobileComposer } from "@/components/assistant-ui/elements/mobile-composer";
import { cn } from "@/lib/utils";
import { useTicks, useWiredStatus } from "./wired-thread";

const WORD_MS = 90;

/** A quick action the composer offers above the keyboard, and what it answers. */
type Action = { prompt: string; reply: string };

const ACTIONS: readonly Action[] = [
  {
    prompt: "Summarize",
    reply:
      "The thread settles on one fix: key drafts by thread id. Two tests cover it and the PR is ready for review.",
  },
  {
    prompt: "Explain code",
    reply:
      "useComposerDraft reads the draft for the current thread and writes it back on every keystroke, debounced by 300 ms.",
  },
  {
    prompt: "Write tests",
    reply:
      "Added three tests: restore after a switch, clear after a send, and keep attachments per thread. All pass.",
  },
  {
    prompt: "Find a bug",
    reply:
      "Found one: the draft is cleared before the send succeeds, so a failed send loses the text. Clear it on success instead.",
  },
];

const actionFor = (prompt: string): Action =>
  ACTIONS.find((action) => action.prompt === prompt) ?? {
    prompt,
    reply: "Got it. Here is a short answer that fits on a phone screen.",
  };

const STATUS = {
  idle: [
    "Waiting",
    "Quick actions sit above the field until the keyboard opens.",
  ],
  typing: [
    "Typing",
    "The keyboard is up, so the actions step aside for the field.",
  ],
  running: [
    "Replying",
    "The send button turns into stop while the reply streams.",
  ],
  done: ["Done", "The keyboard closed and the quick actions are back."],
  stopped: ["Stopped", "The reply was stopped partway through."],
} as const;

/** Tap a quick action or type on the phone composer, and get the reply above it. */
export function WiredMobileComposer() {
  const [value, setValue] = useState("");
  const [keyboardOpen, setKeyboardOpen] = useState(false);
  const [run, setRun] = useState<{
    id: number;
    action: Action;
    stopped: boolean;
  } | null>(null);
  const ticks = useTicks(
    run !== null && !run.stopped,
    WORD_MS,
    run?.id,
    run?.action.reply.split(" ").length ?? 0,
  );
  const words = run?.action.reply.split(" ") ?? [];
  const running = run !== null && !run.stopped && ticks < words.length;
  const phase = keyboardOpen
    ? "typing"
    : !run
      ? "idle"
      : run.stopped
        ? "stopped"
        : running
          ? "running"
          : "done";
  const [label, note] = STATUS[phase];
  useWiredStatus(label, note);
  const send = (prompt: string) => {
    if (!prompt) return;
    setValue("");
    setKeyboardOpen(false);
    setRun({
      id: (run?.id ?? 0) + 1,
      action: actionFor(prompt),
      stopped: false,
    });
  };

  return (
    <div className="flex h-full w-full max-w-sm flex-col justify-end gap-5">
      {run ? (
        <div className="flex min-h-0 flex-col gap-4 overflow-y-auto px-3">
          <p
            className={cn(
              paper,
              "max-w-[85%] self-end rounded-2xl px-3.5 py-2 text-sm break-words",
            )}
          >
            {run.action.prompt}
          </p>
          <p className="text-sm leading-relaxed">
            {words.slice(0, Math.min(ticks, words.length)).join(" ")}
            {run.stopped && (
              <span className="text-muted-foreground"> (stopped)</span>
            )}
          </p>
        </div>
      ) : (
        <p className="text-muted-foreground px-3 text-center text-sm text-pretty">
          Tap a quick action, or tap the field to type.
        </p>
      )}
      <MobileComposer
        value={value}
        keyboardOpen={keyboardOpen}
        running={running}
        actions={ACTIONS.map((action) => action.prompt)}
        onAction={send}
        onValueChange={setValue}
        onFocus={() => setKeyboardOpen(true)}
        onSend={() => send(value.trim())}
        onStop={() =>
          setRun((current) => current && { ...current, stopped: true })
        }
      />
    </div>
  );
}
