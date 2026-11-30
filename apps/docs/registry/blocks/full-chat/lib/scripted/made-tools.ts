import type { ScriptStep } from "../tools/types";

/* How the scripted model handles the tools the person made on the Tools page. */

/** A made tool as the runtime sends it: a description and a JSON Schema. */
type MadeTool = {
  description?: string;
  parameters?: {
    properties?: Record<string, { type?: string; examples?: unknown[] }>;
  };
};

/** The made tool a message calls for: by `/its_name`, or by naming it. */
export function madeToolFor(text: string, tools: Record<string, unknown>) {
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

export function madeToolSteps(name: string, tool: unknown): ScriptStep[] {
  const made = (tool ?? {}) as MadeTool;
  return [
    {
      kind: "think",
      title: "Picking a tool",
      body: `This is a job for ${name}${made.description ? `: ${made.description}` : "."}`,
    },
    // No output: the browser runs the tool, or the person answers it, and the run resumes.
    { kind: "tool", tool: name, input: sampleArgs(made) },
  ];
}

const brief = (value: unknown) => {
  const text =
    typeof value === "string" ? value : JSON.stringify(value, null, 1);
  return text.length > 600 ? `${text.slice(0, 600)}…` : text;
};

/** What the scripted model says once a made tool has answered. */
export function madeToolAnswer(name: string, output: unknown): ScriptStep[] {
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
