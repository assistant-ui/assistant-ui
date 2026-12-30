"use client";

import { useState } from "react";
import {
  TodoList,
  type TodoItem,
  type TodoStatus,
} from "@/components/assistant-ui/elements/todo-list";
import { WiredThread, useTicks, useWiredStatus } from "./wired-thread";

const TICK_MS = 1100;

type Todo = { id: string; text: string; description?: string; reason?: string };

type Job = {
  prompt: string;
  title: string;
  todos: readonly Todo[];
  /** The todo that fails, with its `reason`. */
  fails?: string;
  reply: string;
};

const JOBS: readonly Job[] = [
  {
    prompt: "Ship the settings page",
    title: "Settings page",
    todos: [
      { id: "design", text: "Read the design", description: "Figma, 3 frames" },
      { id: "form", text: "Build the form" },
      { id: "save", text: "Save changes through the API" },
      { id: "tests", text: "Add tests" },
      { id: "docs", text: "Update the docs" },
    ],
    reply: "The settings page is done, with tests and a docs entry.",
  },
  {
    prompt: "Clean up the repo",
    title: "Repo cleanup",
    todos: [
      { id: "dead", text: "Remove dead code" },
      {
        id: "branches",
        text: "Delete stale branches",
        reason: "2 branches still have open pull requests.",
      },
      { id: "readme", text: "Update the README" },
      { id: "deps", text: "Bump dependencies" },
    ],
    fails: "branches",
    reply:
      "Mostly clean. I left 2 branches alone because their pull requests are still open.",
  },
  {
    prompt: "Get ready for the release",
    title: "Release 2.4",
    todos: [
      { id: "changelog", text: "Write the changelog" },
      { id: "version", text: "Bump the version" },
      { id: "tag", text: "Tag the release" },
    ],
    reply: "2.4 is tagged. The changelog lists 11 changes.",
  },
];

const jobFor = (prompt: string): Job =>
  JOBS.find((job) => job.prompt === prompt) ?? {
    prompt,
    title: "Todos",
    todos: [
      { id: "read", text: "Read the request" },
      { id: "do", text: "Do the work" },
      { id: "check", text: "Check the result" },
    ],
    reply: "All done.",
  };

const STATUS = {
  idle: ["Waiting", "No todos yet."],
  running: ["Working", "The agent ticks off each todo as it goes."],
  done: ["Done", "Every todo is done, or says why it is not."],
  stopped: ["Stopped", "What was left is crossed out as cancelled."],
} as const;

/** Give the agent a job and watch it work down its todo list. */
export function WiredTodoList() {
  const [run, setRun] = useState<{
    id: number;
    job: Job;
    stoppedAt: number | null;
  } | null>(null);
  const ticks = useTicks(
    run !== null && run.stoppedAt === null,
    TICK_MS,
    run?.id,
    run?.job.todos.length ?? 0,
  );
  const total = run?.job.todos.length ?? 0;
  const at = run?.stoppedAt ?? ticks;
  const stopped = run !== null && run.stoppedAt !== null;
  const running = run !== null && !stopped && ticks < total;
  const phase = !run
    ? "idle"
    : stopped
      ? "stopped"
      : running
        ? "running"
        : "done";
  const [label, note] = STATUS[phase];
  useWiredStatus(label, note);

  const statusOf = (todo: Todo, index: number): TodoStatus =>
    index < at
      ? todo.id === run?.job.fails
        ? "failed"
        : "done"
      : stopped
        ? "cancelled"
        : index === at
          ? "active"
          : "pending";
  const items: TodoItem[] = (run?.job.todos ?? []).map((todo, index) => ({
    ...todo,
    status: statusOf(todo, index),
  }));
  const done = items.filter((item) => item.status === "done").length;

  return (
    <WiredThread
      starters={JOBS.map((job) => job.prompt)}
      placeholder="Or give it another job"
      hint="Give the agent a job and it writes a todo list to work from."
      prompt={run?.job.prompt ?? null}
      running={running}
      onSend={(prompt) =>
        setRun({ id: (run?.id ?? 0) + 1, job: jobFor(prompt), stoppedAt: null })
      }
      onStop={() =>
        setRun((current) => current && { ...current, stoppedAt: ticks })
      }
    >
      {run && (
        <>
          <TodoList key={run.id} title={run.job.title} items={items} />
          {!running && (
            <p className="fade-in animate-in text-sm leading-relaxed duration-500">
              {stopped
                ? `Stopped with ${done} of ${total} done.`
                : run.job.reply}
            </p>
          )}
        </>
      )}
    </WiredThread>
  );
}
