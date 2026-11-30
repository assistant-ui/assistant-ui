"use client";

import {
  useAuiState,
  type ToolCallMessagePartComponent,
} from "@assistant-ui/react";
import { useState, type ComponentType, type PropsWithChildren } from "react";
import { ToolCall } from "@/components/assistant-ui/elements/tool-call";
import {
  ToolGroup,
  type GroupedTool,
} from "@/components/assistant-ui/elements/tool-group";

function errorText(result: unknown) {
  if (typeof result === "string") return result;
  if (result && typeof result === "object" && "error" in result) {
    const { error } = result as { error: unknown };
    if (typeof error === "string") return error;
  }
  return "The tool did not finish.";
}

const TARGET_KEYS = [
  "command",
  "path",
  "filename",
  "url",
  "query",
  "goal",
  "task",
  "capability",
  "server",
];

/** The one argument that says what a call acted on, for a one-line summary. */
function targetOf(args: unknown) {
  if (!args || typeof args !== "object") return "";
  const record = args as Record<string, unknown>;
  for (const key of TARGET_KEYS) {
    const value = record[key];
    if (typeof value === "string" && value) return value;
  }
  const first = Object.values(record).find(
    (value) => typeof value === "string",
  );
  return typeof first === "string" ? first : "";
}

function stringify(value: unknown) {
  if (value === undefined) return "";
  if (typeof value === "string") return value;
  return JSON.stringify(value, null, 1);
}

export const ToolFallbackUI: ToolCallMessagePartComponent = ({
  toolName,
  args,
  argsText,
  result,
  isError,
  status,
}) => {
  const [open, setOpen] = useState(false);
  const running =
    status.type === "running" || status.type === "requires-action";
  return (
    <ToolCall
      label={isError ? "Failed" : "Used"}
      activeLabel={status.type === "requires-action" ? "Waiting on" : "Using"}
      query={toolName}
      request={argsText || stringify(args)}
      result={
        isError
          ? errorText(result)
          : running
            ? ""
            : stringify(result) || "No output"
      }
      running={running}
      failed={isError === true}
      open={open}
      onOpenChange={setOpen}
    />
  );
};

type ToolPart = {
  type: string;
  toolCallId?: string;
  toolName?: string;
  args?: unknown;
  result?: unknown;
  isError?: boolean;
  status?: { type: string };
  timing?: { startedAt: number; completedAt?: number };
};

function grouped(part: ToolPart, index: number): GroupedTool {
  const settled = part.result !== undefined;
  const state = part.isError ? "failed" : settled ? "done" : "running";
  const { startedAt, completedAt } = part.timing ?? {};
  return {
    id: part.toolCallId ?? String(index),
    name: part.toolName ?? "tool",
    target: targetOf(part.args),
    state,
    ...(startedAt !== undefined && completedAt !== undefined
      ? { durationMs: completedAt - startedAt }
      : {}),
  };
}

const MIN_GROUP = 3;

export const ToolGroupUI: ComponentType<
  PropsWithChildren<{ startIndex: number; endIndex: number }>
> = ({ startIndex, endIndex, children }) => {
  const parts = useAuiState((s) => s.message.parts) as readonly ToolPart[];
  const [open, setOpen] = useState(false);
  const tools = parts
    .slice(startIndex, endIndex + 1)
    .filter((part) => part.type === "tool-call")
    .map(grouped);
  if (tools.length < MIN_GROUP) return <>{children}</>;
  const running = tools.find((tool) => tool.state === "running");
  const label = running
    ? `${running.name}${running.target ? ` ${running.target}` : ""}`
    : `Ran ${tools.length} tools`;
  return (
    <div className="flex w-full flex-col gap-3">
      <ToolGroup
        label={label}
        tools={tools}
        open={open}
        onOpenChange={setOpen}
      />
      {children}
    </div>
  );
};
