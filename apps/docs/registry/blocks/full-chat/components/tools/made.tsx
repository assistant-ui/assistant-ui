"use client";

import type {
  ToolCallMessagePartComponent,
  Toolkit,
} from "@assistant-ui/react";
import { useMemo, useState } from "react";
import { ElicitationForm } from "@/components/assistant-ui/elements/elicitation-form";
import {
  fill,
  schemaOf,
  useCustomTools,
  type CustomTool,
} from "@/registry/blocks/tools-page/lib/custom-tools";
import { TOOL_UIS } from ".";
import { ToolFallbackUI } from "./tool-use/fallback";

/** A made tool never shadows a built-in one of the same name. */
const BUILT_IN: ReadonlySet<string> = new Set(Object.keys(TOOL_UIS));

const TOOL_ROUTE = "/view/blocks/full-chat/api/tool";

/** Runs a tool that answers on its own: fills in its reply, or posts to its URL. */
async function run(tool: CustomTool, args: Record<string, unknown>) {
  if (tool.kind === "reply") return { reply: fill(tool.reply, args) };
  const response = await fetch(TOOL_ROUTE, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ url: tool.url, input: args }),
  });
  const data = (await response.json().catch(() => ({}))) as {
    error?: string;
    status?: number;
    body?: unknown;
  };
  if (!response.ok)
    throw new Error(data.error ?? `The call failed (${response.status}).`);
  return { status: data.status, body: data.body };
}

type AskResult = { answer: string } | { declined: true };

/** An "ask you" tool: the question, filled in, with a field for the answer. */
const AskToolUI: ToolCallMessagePartComponent<
  Record<string, unknown>,
  AskResult
> = ({ toolName, args, result, status, addResult }) => {
  const tool = useCustomTools().find((entry) => entry.name === toolName);
  const [answer, setAnswer] = useState("");
  const answering = status.type === "requires-action" && !result;
  return (
    <ElicitationForm
      server={toolName}
      message={tool ? fill(tool.question, args) : ""}
      fields={[
        {
          name: "answer",
          label: "Your answer",
          kind: "text",
          required: true,
          value: result && "answer" in result ? result.answer : answer,
        },
      ]}
      state={!result ? "request" : "answer" in result ? "accepted" : "declined"}
      {...(answering
        ? {
            onFieldChange: (_name: string, value: string) => setAnswer(value),
            onAccept: () => addResult({ answer }),
            onDecline: () => addResult({ declined: true }),
          }
        : {})}
    />
  );
};

/** The tools the person made and turned on, as a toolkit the runtime registers and sends to the chat route. */
export function useMadeToolkit(): Toolkit {
  const tools = useCustomTools();
  return useMemo(
    () =>
      Object.fromEntries(
        tools
          .filter((tool) => tool.on && !BUILT_IN.has(tool.name))
          .map((tool) => [
            tool.name,
            tool.kind === "ask"
              ? {
                  type: "human" as const,
                  description: tool.description,
                  parameters: schemaOf(tool),
                  render: AskToolUI,
                }
              : {
                  type: "frontend" as const,
                  description: tool.description,
                  parameters: schemaOf(tool),
                  execute: (args: Record<string, unknown>) => run(tool, args),
                  render: ToolFallbackUI,
                },
          ]),
      ),
    [tools],
  );
}
