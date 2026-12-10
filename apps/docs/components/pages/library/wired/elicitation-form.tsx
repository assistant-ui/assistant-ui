"use client";

import { useState } from "react";
import {
  ElicitationForm,
  type ElicitationField,
  type ElicitationState,
} from "@/components/assistant-ui/elements/elicitation-form";
import { WiredThread, useTicks, useWiredStatus } from "./wired-thread";

const CALL_TENTHS = 14;

type Request = {
  prompt: string;
  server: string;
  message: string;
  fields: readonly ElicitationField[];
  reply: (fields: readonly ElicitationField[]) => string;
};

const valueOf = (fields: readonly ElicitationField[], name: string) =>
  fields.find((item) => item.name === name)?.value ?? "";

const REQUESTS: readonly Request[] = [
  {
    prompt: "Publish the release notes",
    server: "github-mcp",
    message:
      "Confirm where the release notes should be published before the tool runs.",
    fields: [
      {
        name: "repo",
        label: "Repository",
        value: "assistant-ui/assistant-ui",
        kind: "text",
        required: true,
      },
      {
        name: "visibility",
        label: "Visibility",
        value: "Private",
        kind: "choice",
        options: ["Public", "Private"],
      },
      {
        name: "notify",
        label: "Notify watchers",
        value: "true",
        kind: "toggle",
      },
    ],
    reply: (fields) =>
      `Published to ${valueOf(fields, "repo")} as a ${valueOf(fields, "visibility").toLowerCase()} release.`,
  },
  {
    prompt: "File a bug for the scroll jump",
    server: "linear",
    message: "Linear needs a title and a priority to create the issue.",
    fields: [
      {
        name: "title",
        label: "Title",
        value: "Thread jumps to top on new message",
        kind: "text",
        required: true,
      },
      {
        name: "priority",
        label: "Priority",
        value: "High",
        kind: "choice",
        options: ["Low", "Medium", "High"],
      },
    ],
    reply: (fields) =>
      `Filed ENG-482 “${valueOf(fields, "title")}” at ${valueOf(fields, "priority").toLowerCase()} priority.`,
  },
];

const requestFor = (prompt: string): Request =>
  REQUESTS.find((request) => request.prompt === prompt) ?? {
    prompt,
    server: "notes-mcp",
    message: "Name the note before it is saved.",
    fields: [
      {
        name: "title",
        label: "Title",
        value: "",
        kind: "text",
        required: true,
      },
    ],
    reply: (fields) => `Saved the note “${valueOf(fields, "title")}”.`,
  };

const STATUS = {
  idle: ["Waiting", "Nothing has been asked for yet."],
  calling: ["Calling", "The tool is starting up on its server."],
  request: [
    "Needs input",
    "The server asked for details. The tool waits for an answer.",
  ],
  accepted: ["Sent", "The answers went to the server and the tool finished."],
  declined: ["Declined", "The request was declined, so the tool did not run."],
  stopped: [
    "Stopped",
    "The call was stopped before the server asked anything.",
  ],
} as const;

/** Ask for something a tool server needs details for, then fill in its form or decline it. */
export function WiredElicitationForm() {
  const [run, setRun] = useState<{
    id: number;
    request: Request;
    fields: readonly ElicitationField[];
    state: ElicitationState;
    stopped: boolean;
  } | null>(null);
  const tick = useTicks(
    run !== null && !run.stopped,
    100,
    run?.id,
    CALL_TENTHS,
  );
  const calling = run !== null && !run.stopped && tick < CALL_TENTHS;
  const phase = !run
    ? "idle"
    : run.stopped
      ? "stopped"
      : calling
        ? "calling"
        : run.state;
  const [label, note] = STATUS[phase];
  useWiredStatus(label, note);

  return (
    <WiredThread
      starters={REQUESTS.map((request) => request.prompt)}
      placeholder="Or ask to save a note"
      hint="Ask for something a tool server needs details for."
      prompt={run?.request.prompt ?? null}
      running={calling}
      onSend={(prompt) => {
        const request = requestFor(prompt);
        setRun({
          id: (run?.id ?? 0) + 1,
          request,
          fields: request.fields,
          state: "request",
          stopped: false,
        });
      }}
      onStop={() =>
        setRun((current) => current && { ...current, stopped: true })
      }
    >
      {run &&
        (phase === "calling" ? (
          <p className="text-muted-foreground text-sm">
            Calling {run.request.server}
          </p>
        ) : phase === "stopped" ? (
          <p className="text-muted-foreground text-sm">
            Stopped before the tool ran.
          </p>
        ) : (
          <>
            <ElicitationForm
              server={run.request.server}
              message={run.request.message}
              fields={run.fields}
              state={run.state}
              onFieldChange={(name, value) =>
                setRun(
                  (current) =>
                    current && {
                      ...current,
                      fields: current.fields.map((item) =>
                        item.name === name ? { ...item, value } : item,
                      ),
                    },
                )
              }
              onAccept={() =>
                setRun(
                  (current) => current && { ...current, state: "accepted" },
                )
              }
              onDecline={() =>
                setRun(
                  (current) => current && { ...current, state: "declined" },
                )
              }
            />
            {run.state !== "request" && (
              <p className="fade-in animate-in text-sm leading-relaxed duration-500">
                {run.state === "accepted"
                  ? run.request.reply(run.fields)
                  : "Declined, so nothing was sent."}
              </p>
            )}
          </>
        ))}
    </WiredThread>
  );
}
