"use client";

import { useState } from "react";
import {
  CommandPalette,
  type PaletteCommand,
} from "@/components/assistant-ui/elements/command-palette";
import { WiredThread, useTicks, useWiredStatus } from "./wired-thread";

const RUN_TENTHS = 10;

const COMMANDS: readonly PaletteCommand[] = [
  { id: "new", label: "New thread", group: "Thread", keys: ["⌘", "N"] },
  { id: "search", label: "Search threads", group: "Thread", keys: ["⌘", "K"] },
  {
    id: "share",
    label: "Share conversation",
    group: "Thread",
    keys: ["⌘", "S"],
  },
  { id: "model", label: "Switch model", group: "Session", keys: ["⌘", "M"] },
  { id: "stop", label: "Stop the run", group: "Session", keys: ["esc"] },
];

const RESULTS: Record<string, string> = {
  new: "Started a new thread. This one is saved as “Palette questions”.",
  search: "Search is open. 48 threads, newest first.",
  share: "Link copied. Anyone with it can read this thread but not reply.",
  model: "Switched to Haiku 4.5 for the rest of this thread.",
  stop: "Nothing was running, so there was nothing to stop.",
};

const STARTERS = [
  { prompt: "How do I share this?", query: "share" },
  { prompt: "What commands are there?", query: "" },
] as const;

const STATUS = {
  idle: ["Waiting", "No command has been asked about yet."],
  choosing: [
    "Choosing",
    "Type to filter, arrow to a command, and press Enter or click to run it.",
  ],
  running: ["Running", "The chosen command is running."],
  done: ["Done", "The command ran and said what it did."],
  stopped: ["Stopped", "The command was stopped before it finished."],
} as const;

/** Ask how to do something, and run the command the palette offers. */
export function WiredCommandPalette() {
  const [run, setRun] = useState<{
    id: number;
    prompt: string;
    query: string;
    activeId: string;
    ran: PaletteCommand | null;
    stopped: boolean;
  } | null>(null);
  const ran = run?.ran ?? null;
  const ticks = useTicks(
    ran !== null && !run?.stopped,
    100,
    `${run?.id}-${ran?.id}`,
  );
  const running = ran !== null && !run?.stopped && ticks < RUN_TENTHS;
  const phase = !run
    ? "idle"
    : run.stopped
      ? "stopped"
      : !ran
        ? "choosing"
        : running
          ? "running"
          : "done";
  const [label, note] = STATUS[phase];
  useWiredStatus(label, note);
  const update = (patch: Partial<NonNullable<typeof run>>) =>
    setRun((current) => current && { ...current, ...patch });

  return (
    <WiredThread
      starters={STARTERS.map((starter) => starter.prompt)}
      placeholder="Or name a command"
      hint="Ask how to do something and the palette offers the command."
      prompt={run?.prompt ?? null}
      running={running}
      onSend={(prompt) => {
        const query =
          STARTERS.find((starter) => starter.prompt === prompt)?.query ??
          prompt;
        setRun({
          id: (run?.id ?? 0) + 1,
          prompt,
          query,
          activeId:
            COMMANDS.find((command) =>
              command.label.toLowerCase().includes(query.toLowerCase()),
            )?.id ?? "",
          ran: null,
          stopped: false,
        });
      }}
      onStop={() => update({ stopped: true })}
    >
      {run &&
        (phase === "choosing" ? (
          <CommandPalette
            commands={COMMANDS}
            query={run.query}
            activeId={run.activeId}
            onQueryChange={(query) => update({ query })}
            onActiveChange={(activeId) => update({ activeId })}
            onRun={(id) =>
              update({
                ran: COMMANDS.find((command) => command.id === id) ?? null,
              })
            }
            className="fade-in slide-in-from-bottom-1 animate-in w-full duration-500"
          />
        ) : phase === "running" ? (
          <p className="text-muted-foreground text-sm">Running {ran?.label}</p>
        ) : phase === "stopped" ? (
          <p className="text-muted-foreground text-sm">
            Stopped before it finished.
          </p>
        ) : (
          <p className="fade-in animate-in text-sm leading-relaxed duration-500">
            {ran && RESULTS[ran.id]}
          </p>
        ))}
    </WiredThread>
  );
}
