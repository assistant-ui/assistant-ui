"use client";

import type { ToolCallMessagePartComponent } from "@assistant-ui/react";
import { useState } from "react";
import type { DiffLine } from "@/components/assistant-ui/elements/code-diff";
import {
  ElicitationForm,
  type ElicitationField,
} from "@/components/assistant-ui/elements/elicitation-form";
import {
  PermissionGrant,
  type GrantScope,
} from "@/components/assistant-ui/elements/permission-grant";
import {
  ReviewableDiff,
  type DiffHunk,
  type HunkDecision,
} from "@/components/assistant-ui/elements/reviewable-diff";
import { isRunning, Loader } from "./shared";

type ReviewResult = { kept: string[]; discarded: string[] };

export const ReviewChanges: ToolCallMessagePartComponent<
  {
    filename?: string;
    hunks?: { range?: string; lines?: Partial<DiffLine>[] }[];
  },
  ReviewResult
> = ({ args, result, status, addResult }) => {
  const [decisions, setDecisions] = useState<Record<string, HunkDecision>>({});
  const answering = status.type === "requires-action" && !result;
  const hunks: DiffHunk[] = (args.hunks ?? []).map((hunk, index) => {
    const id = `h${index}`;
    const range = hunk.range ?? "";
    const decision: HunkDecision = result
      ? result.kept.includes(range)
        ? "kept"
        : "discarded"
      : (decisions[id] ?? "pending");
    return {
      id,
      range,
      decision,
      lines: (hunk.lines ?? []).flatMap((line): DiffLine[] =>
        line.kind && line.text !== undefined
          ? [{ kind: line.kind, text: line.text }]
          : [],
      ),
    };
  });
  if (!args.filename) return <Loader label="Preparing the change" />;
  const decide = (decision: HunkDecision) => (id: string) =>
    setDecisions((current) => ({ ...current, [id]: decision }));
  return (
    <ReviewableDiff
      filename={args.filename}
      hunks={hunks}
      {...(answering
        ? {
            onKeep: decide("kept"),
            onDiscard: decide("discarded"),
            onApply: () =>
              addResult({
                kept: hunks
                  .filter((hunk) => hunk.decision === "kept")
                  .map((hunk) => hunk.range),
                discarded: hunks
                  .filter((hunk) => hunk.decision === "discarded")
                  .map((hunk) => hunk.range),
              }),
          }
        : {})}
    />
  );
};

type FieldArgs = {
  name?: string;
  label?: string;
  kind?: ElicitationField["kind"];
  options?: string[];
  value?: string;
  required?: boolean;
};

type InputResult =
  | { action: "accept"; values: Record<string, string> }
  | { action: "decline" };

export const RequestInput: ToolCallMessagePartComponent<
  { server?: string; message?: string; fields?: FieldArgs[] },
  InputResult
> = ({ args, result, status, addResult }) => {
  const [edits, setEdits] = useState<Record<string, string>>({});
  if (isRunning(status) && !result) return <Loader label="Preparing a form" />;
  const answered = result?.action === "accept" ? result.values : undefined;
  const fields: ElicitationField[] = (args.fields ?? []).flatMap((field) => {
    if (!field.name || !field.label || !field.kind) return [];
    const fallback =
      field.kind === "toggle"
        ? "false"
        : field.kind === "choice"
          ? (field.options?.[0] ?? "")
          : "";
    return [
      {
        name: field.name,
        label: field.label,
        kind: field.kind,
        value:
          answered?.[field.name] ??
          edits[field.name] ??
          field.value ??
          fallback,
        ...(field.options ? { options: field.options } : {}),
        ...(field.required !== undefined ? { required: field.required } : {}),
      },
    ];
  });
  const answering = status.type === "requires-action" && !result;
  return (
    <ElicitationForm
      server={args.server ?? ""}
      message={args.message ?? ""}
      fields={fields}
      state={
        !result
          ? "request"
          : result.action === "accept"
            ? "accepted"
            : "declined"
      }
      {...(answering
        ? {
            onFieldChange: (name: string, value: string) =>
              setEdits((current) => ({ ...current, [name]: value })),
            onAccept: () =>
              addResult({
                action: "accept",
                values: Object.fromEntries(
                  fields.map((field) => [field.name, field.value]),
                ),
              }),
            onDecline: () => addResult({ action: "decline" }),
          }
        : {})}
    />
  );
};

export const RequestPermission: ToolCallMessagePartComponent<
  { capability?: string; requester?: string; reach?: string[] },
  { scope: GrantScope }
> = ({ args, result, status, addResult }) => {
  const answering = status.type === "requires-action" && !result;
  return (
    <PermissionGrant
      capability={args.capability ?? ""}
      requester={args.requester ?? ""}
      reach={args.reach ?? []}
      scope={result?.scope ?? "pending"}
      {...(answering
        ? { onGrant: (scope: GrantScope) => addResult({ scope }) }
        : {})}
    />
  );
};
