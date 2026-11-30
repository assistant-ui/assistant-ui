import {
  createUIMessageStream,
  getToolName,
  isToolUIPart,
  type UIMessage,
  type UIMessageStreamWriter,
} from "ai";
import type { Effort } from "../models";
import type { Scenario, ScriptStep } from "../tools/types";
import { CORE_SCENARIOS, continueSteps, fallbackSteps } from "./core";

/*
 * The scripted model. The chat route answers with it when no model key is
 * set. It writes the same stream a real model would (thinking, tool calls,
 * text), so every part of the app can be tried.
 */

const ALL: readonly Scenario[] = CORE_SCENARIOS;

export function textOf(message: UIMessage | undefined) {
  return (message?.parts ?? [])
    .map((part) => (part.type === "text" ? part.text : ""))
    .join("\n")
    .replace(/<attachment[\s\S]*?<\/attachment>/g, "")
    .trim();
}

/** Text files sent with a message: their names and the lines inside. */
function attachedText(message: UIMessage | undefined) {
  const files: { name: string; lines: string[] }[] = [];
  for (const part of message?.parts ?? []) {
    if (part.type !== "text") continue;
    for (const [, name = "", body = ""] of part.text.matchAll(
      /<attachment name=([^>]+)>([\s\S]*?)<\/attachment>/g,
    ))
      files.push({
        name: name.replace(/^"|"$/g, ""),
        lines: body
          .split("\n")
          .map((line) => line.trim())
          .filter(Boolean),
      });
  }
  return files;
}

/** Without a model, a reply to an attached file walks through what it says. */
function fileSteps(files: ReturnType<typeof attachedText>): Plan {
  const [first] = files;
  const lines = first?.lines ?? [];
  return {
    steps: [
      {
        kind: "think",
        title: `Reading ${files.map((file) => file.name).join(", ")}`,
        body: `${lines.length} ${lines.length === 1 ? "line" : "lines"} of text to go through.`,
      },
      {
        kind: "say",
        text: `Here's what ${first?.name ?? "the file"} says, point by point:

${lines
  .slice(0, 8)
  .map((line) => `• ${line.length > 140 ? `${line.slice(0, 139)}…` : line}`)
  .join(
    "\n",
  )}${lines.length > 8 ? `\n\nThat's the first 8 of ${lines.length} lines.` : ""}`,
      },
    ],
    followUps: ["Turn this into a table", "What stands out?"],
  };
}

/** A tool the person made, as the runtime sends it: a description and a JSON Schema. */
type MadeTool = {
  description?: string;
  parameters?: {
    properties?: Record<string, { type?: string; examples?: unknown[] }>;
  };
};

/** The tool the person made that a message calls for: by `/its_name`, or by naming it. */
function madeToolFor(text: string, tools: Record<string, unknown>) {
  const lower = text.trim().toLowerCase();
  const command = /^\/([\w-]+)/.exec(lower)?.[1];
  if (command && Object.hasOwn(tools, command)) return command;
  return Object.keys(tools).find((name) => lower.includes(name));
}

/** Plausible arguments for a call: each input's example, or a stand-in of its type. */
function sampleArgs(tool: MadeTool) {
  return Object.fromEntries(
    Object.entries(tool.parameters?.properties ?? {}).map(([name, input]) => [
      name,
      input.examples?.[0] ??
        (input.type === "number"
          ? 3
          : input.type === "boolean"
            ? true
            : name.replace(/_/g, " ")),
    ]),
  );
}

function madeToolSteps(name: string, tool: MadeTool): readonly ScriptStep[] {
  return [
    {
      kind: "think",
      title: "Picking a tool",
      body: `This is a job for ${name}${tool.description ? `: ${tool.description}` : "."}`,
    },
    // No output: the browser runs the tool, or the person answers it, and the run resumes.
    { kind: "tool", tool: name, input: sampleArgs(tool) },
  ];
}

const brief = (value: unknown) => {
  const text =
    typeof value === "string" ? value : JSON.stringify(value, null, 1);
  return text.length > 600 ? `${text.slice(0, 600)}…` : text;
};

/** What the scripted model says once a tool the person made has answered. */
function madeToolAnswer(name: string, output: unknown): readonly ScriptStep[] {
  const result = (output ?? {}) as Record<string, unknown>;
  if ("declined" in result)
    return [{ kind: "say", text: `No problem, I'll leave ${name} out of it.` }];
  if (typeof result["answer"] === "string")
    return [
      {
        kind: "say",
        text: `Thanks. You said “${result["answer"]}”, so I'll go from there.`,
      },
    ];
  if (typeof result["reply"] === "string")
    return [{ kind: "say", text: `${name} says: ${result["reply"]}` }];
  if ("status" in result)
    return [
      {
        kind: "say",
        text: `${name} answered with status ${String(result["status"])}:\n\n${brief(result["body"])}`,
      },
    ];
  return [{ kind: "say", text: `${name} finished: ${brief(output)}` }];
}

export function findScenario(text: string): Scenario | undefined {
  const typed = text.trim();
  const lower = typed.toLowerCase();
  const command = /^\/([\w-]+)/.exec(lower)?.[1];
  if (command) {
    const byCommand = ALL.find((scenario) => scenario.command === command);
    if (byCommand) return byCommand;
  }
  return (
    ALL.find((scenario) => scenario.prompt.toLowerCase() === lower) ??
    ALL.find((scenario) => scenario.match?.test(typed)) ??
    ALL.find((scenario) => lower.includes(scenario.title.toLowerCase()))
  );
}

interface Plan {
  steps: readonly ScriptStep[];
  followUps: readonly string[];
}

function plan(messages: UIMessage[], madeTools: Record<string, unknown>): Plan {
  const last = messages.at(-1);
  const userIndex = messages.findLastIndex((m) => m.role === "user");
  const request = textOf(messages[userIndex]);
  const scenario = findScenario(request);

  // The person answered a tool in its UI, and the run picks up from there.
  if (last?.role === "assistant") {
    const answered = last.parts.filter(isToolUIPart).at(-1);
    const answeredName = answered ? getToolName(answered) : "";
    if (answered && Object.hasOwn(madeTools, answeredName)) {
      if (answered.state === "output-error")
        return {
          steps: [
            {
              kind: "say",
              text: `${answeredName} didn't work: ${answered.errorText}`,
            },
          ],
          followUps: [],
        };
      if (answered.state === "output-available")
        return {
          steps: madeToolAnswer(answeredName, answered.output),
          followUps: [],
        };
    }
    if (answered && answered.state === "output-available") {
      const steps = scenario?.answer?.(getToolName(answered), answered.output);
      return {
        steps: steps ?? [{ kind: "say", text: "Done." }],
        followUps: scenario?.followUps ?? [],
      };
    }
  }

  if (/^continue\b/i.test(request)) {
    const stopped = textOf(
      messages.slice(0, userIndex).findLast((m) => m.role === "assistant"),
    );
    return { steps: continueSteps(stopped, ALL), followUps: [] };
  }

  const made = madeToolFor(request, madeTools);
  if (made) {
    return {
      steps: madeToolSteps(made, madeTools[made] as MadeTool),
      followUps: [],
    };
  }

  if (scenario) {
    return { steps: scenario.steps, followUps: scenario.followUps ?? [] };
  }
  const files = attachedText(messages[userIndex]);
  if (files.length > 0) return fileSteps(files);
  return fallbackSteps(request, Object.keys(madeTools));
}

const PACE: Record<Effort, number> = { low: 14, medium: 24, high: 36 };

export interface ScriptedOptions {
  model: string;
  /** Whether the model thinks before it answers. */
  reasoning: boolean;
  effort: Effort;
  signal: AbortSignal;
  /** The tools the person made, as the runtime sent them. */
  customTools: Record<string, unknown>;
}

export function scriptedReply(
  messages: UIMessage[],
  { model, reasoning: thinks, effort, signal, customTools }: ScriptedOptions,
) {
  const { steps, followUps } = plan(messages, customTools);
  const inputTokens = Math.round(
    messages.reduce((sum, message) => sum + textOf(message).length, 0) / 4 +
      600,
  );

  return createUIMessageStream({
    execute: async ({ writer }) => {
      const sleep = (ms: number) =>
        new Promise<void>((done) => {
          if (signal.aborted) return done();
          const timer = setTimeout(done, ms);
          signal.addEventListener("abort", () => {
            clearTimeout(timer);
            done();
          });
        });
      let output = 0;
      let reasoning = 0;
      let paused = false;

      writer.write({ type: "start", messageMetadata: { model } });
      writer.write({ type: "start-step" });
      await sleep(thinks ? 350 : 700);

      const thoughts = steps.filter((step) => step.kind === "think");
      if (thinks && thoughts.length > 0) {
        const id = crypto.randomUUID();
        writer.write({ type: "reasoning-start", id });
        const text = thoughts
          .map((step) => `**${step.title}**\n\n${step.body}`)
          .join("\n\n");
        reasoning = Math.round(text.length / 4);
        await stream(text, PACE[effort], sleep, signal, (delta) =>
          writer.write({ type: "reasoning-delta", id, delta }),
        );
        writer.write({ type: "reasoning-end", id });
      }

      for (const step of steps) {
        if (signal.aborted) return;
        if (step.kind === "think") continue;
        if (step.kind === "say") {
          const id = crypto.randomUUID();
          writer.write({ type: "text-start", id });
          output += Math.round(step.text.length / 4);
          await stream(step.text, 26, sleep, signal, (delta) =>
            writer.write({ type: "text-delta", id, delta }),
          );
          writer.write({ type: "text-end", id });
          continue;
        }
        paused = await callTool(writer, step, sleep, signal);
        output += Math.round(JSON.stringify(step.input).length / 4);
        if (paused) break;
      }

      if (signal.aborted) return;
      if (followUps.length > 0 && !paused)
        writer.write({ type: "data-followups", data: followUps });
      writer.write({ type: "finish-step" });
      writer.write({
        type: "finish",
        messageMetadata: {
          model,
          usage: { inputTokens, outputTokens: output + reasoning, reasoning },
        },
      });
    },
  });
}

/** Writes a tool call. Returns true when the person has to answer it first. */
async function callTool(
  writer: UIMessageStreamWriter,
  step: Extract<ScriptStep, { kind: "tool" }>,
  sleep: (ms: number) => Promise<void>,
  signal: AbortSignal,
) {
  const toolCallId = `call_${crypto.randomUUID().slice(0, 12)}`;
  writer.write({ type: "tool-input-start", toolCallId, toolName: step.tool });
  const json = JSON.stringify(step.input);
  const chunk = Math.max(24, Math.ceil(json.length / 12));
  for (let at = 0; at < json.length && !signal.aborted; at += chunk) {
    writer.write({
      type: "tool-input-delta",
      toolCallId,
      inputTextDelta: json.slice(at, at + chunk),
    });
    await sleep(40);
  }
  writer.write({
    type: "tool-input-available",
    toolCallId,
    toolName: step.tool,
    input: step.input,
  });
  if (step.output === undefined && step.error === undefined) return true;
  await sleep(step.runMs ?? 900);
  if (signal.aborted) return true;
  if (step.error !== undefined) {
    writer.write({
      type: "tool-output-error",
      toolCallId,
      errorText: step.error,
    });
  } else {
    writer.write({
      type: "tool-output-available",
      toolCallId,
      output: step.output,
    });
  }
  writer.write({ type: "finish-step" });
  writer.write({ type: "start-step" });
  return false;
}

async function stream(
  text: string,
  pace: number,
  sleep: (ms: number) => Promise<void>,
  signal: AbortSignal,
  write: (delta: string) => void,
) {
  for (const delta of text.match(/\s*\S+/g) ?? []) {
    if (signal.aborted) return;
    write(delta);
    await sleep(pace);
  }
}
