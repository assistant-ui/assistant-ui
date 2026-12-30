import type { Action, TrajectoryWithSteps } from "../types.ts";
import { BAKEOFF_NAMESPACE, type BakeoffCommand } from "../convert/bakeoff.ts";
import {
  argOf,
  deliveryOf,
  isSendMessage,
  isToolSearch,
  kindOf,
  loadedToolsOf,
  outputOf,
  recipientOf,
  skillNameOf,
  stateOf,
  str,
  todosOf,
} from "./action.ts";
import { foldOnto, type TreeContext } from "./context.ts";
import {
  trajectoryActionFailed,
  trajectoryCwd,
  trajectoryTime,
} from "./document.ts";
import { diffOf, filePathOf, hunksOf } from "./file-diff.ts";
import { languageOf as fileLanguageOf } from "./heredoc.ts";
import { labelOf } from "./label.ts";
import { codeOf, proseOf } from "./markdown.ts";
import type {
  CallNode,
  Input,
  ResultNode,
  Task,
  Terminal,
  ToolKind,
} from "./nodes.ts";
import { shellOf } from "./shell.ts";
import { isBackground, resultOf } from "./tasks.ts";

/** Whether a tool's output is a JSON object or array, which the generic view shows raw. */
function isJson(output: string): boolean {
  const text = output.trim();
  if (!/^[[{]/.test(text)) return false;
  try {
    const value: unknown = JSON.parse(text);
    return typeof value === "object" && value !== null;
  } catch {
    return false;
  }
}

function shellCommandOf(action: Action): string | undefined {
  return (
    action.canonical?.shell_command?.command ??
    (kindOf(action) === "shell"
      ? argOf(action, "command", "CommandLine", "cmd")
      : undefined)
  );
}

const recordedCommands = (action: Action) => {
  const commands = action.extensions?.[BAKEOFF_NAMESPACE]?.["commands"];
  return Array.isArray(commands) ? (commands as BakeoffCommand[]) : undefined;
};

/** Argument types shown as label: value rows; any other (an object, a list) keeps the input as JSON. */
const FLAT = new Set(["string", "number", "boolean"]);

function inputOf(
  action: Action,
  kind: ToolKind,
  cwd: string | undefined,
): Input | undefined {
  const args = action.arguments ?? {};
  if (kind === "edit") {
    const diff = diffOf(action);
    if (diff) return { change: codeOf(diff, "diff") };
  }
  const content = argOf(action, "content", "Content");
  if (kind === "write" && content !== undefined) {
    return {
      content: codeOf(content, fileLanguageOf(filePathOf(action), cwd)),
    };
  }
  const prompt =
    argOf(action, "prompt", "Prompt", "message") ??
    action.canonical?.subagent?.prompt;
  if ((kind === "task" || kind === "timer") && prompt !== undefined) {
    const description =
      str(args["description"]) ?? action.canonical?.subagent?.agent_name;
    return {
      prompt: proseOf(prompt),
      ...(description && { description }),
    };
  }
  const entries = Object.entries(args);
  if (entries.length === 0) return undefined;
  if (entries.every(([, value]) => FLAT.has(typeof value))) {
    return { fields: entries.map(([key, value]) => [key, String(value)]) };
  }
  return { json: codeOf(JSON.stringify(args, null, 2), "json") };
}

/** What TaskStop or ListAgents said: its JSON's message, else its text. */
function agentsOutputOf(output: string): string {
  try {
    const parsed: unknown = JSON.parse(output);
    if (typeof parsed === "object" && parsed !== null) {
      const message = str((parsed as Record<string, unknown>)["message"]);
      if (message) return message;
    }
  } catch {
    // Text already.
  }
  return output;
}

function resultOfCall(
  action: Action,
  kind: ToolKind,
  context: TreeContext,
  terminals: Terminal[] | undefined,
  cwd: string | undefined,
): ResultNode {
  if (terminals) return { type: "result", kind: "terminal", terminals };
  const args = action.arguments ?? {};
  const output = outputOf(action);
  if (isSendMessage(action)) {
    const to = recipientOf(action, context.agents);
    const summary = str(args["summary"]);
    const message = args["message"] ?? args["content"];
    return {
      type: "result",
      kind: "message",
      ...(to !== undefined && { to }),
      broadcast: str(args["type"]) === "broadcast",
      ...(summary && { summary }),
      ...(typeof message === "string"
        ? { message: proseOf(message) }
        : message !== undefined
          ? { message: codeOf(JSON.stringify(message, null, 2), "json") }
          : {}),
      delivery: deliveryOf(action),
      args: codeOf(JSON.stringify(args, null, 2), "json"),
      output,
    };
  }
  if (isToolSearch(action)) {
    const query = str(args["query"]);
    const loaded = loadedToolsOf(action);
    return {
      type: "result",
      kind: "toolSearch",
      ...(query !== undefined && { query }),
      ...(loaded && { loaded }),
      said: (action.output ?? [])
        .map((part) => part.text ?? "")
        .join("\n")
        .trim(),
      ...(action.error?.message && { error: action.error.message }),
    };
  }
  if (kind === "skill") {
    const load = context.skills.get(action.action_id);
    const skillArgs = argOf(action, "args");
    return {
      type: "result",
      kind: "skill",
      name: skillNameOf(action) ?? "Skill",
      ...(load?.description && { description: load.description }),
      ...(skillArgs && { args: skillArgs }),
      ...(trajectoryActionFailed(action) && {
        failure: action.error?.message ?? output,
      }),
      output,
    };
  }
  if (kind === "task") return { type: "result", kind: "task" };
  const input = inputOf(action, kind, cwd);
  const shown = output && kind === "agents" ? agentsOutputOf(output) : output;
  return {
    type: "result",
    kind: "output",
    ...(input && { input }),
    ...(shown && { output: codeOf(shown) }),
    ...(output && kind === "agents" && { agents: true as const }),
    ...(action.error?.message && { error: action.error.message }),
  };
}

const READS = new Set<ToolKind>([
  "read",
  "glob",
  "grep",
  "list",
  "fetch",
  "search",
]);

/** A call as its row and popover draw it, with what later steps say of it folded on. */
export function callOf(
  action: Action,
  entry: TrajectoryWithSteps,
  context: TreeContext,
): CallNode {
  const cwd = trajectoryCwd(entry);
  const kind = kindOf(action);
  const command = shellCommandOf(action);
  const failed = trajectoryActionFailed(action);
  const output = outputOf(action);
  const label = labelOf(action, cwd, context.agents);
  const start = context.started.get(action.action_id);
  const end = trajectoryTime(action.end_time);
  let shell: ReturnType<typeof shellOf> | undefined;
  if (command !== undefined) {
    shell = shellOf(command, {
      description: argOf(action, "description", "toolSummary"),
      recorded: recordedCommands(action),
      stdout: output,
      stderr: action.error?.message,
      exit: action.canonical?.shell_command?.exit_code,
    });
  }
  const todos = kind === "todo" && !shell ? todosOf(action) : [];
  const message =
    !shell && isSendMessage(action)
      ? (str(action.arguments?.["message"]) ??
        str(action.arguments?.["content"]))
      : undefined;
  const hunks = shell || failed ? [] : hunksOf(action, kind, cwd);
  const fallback =
    command !== undefined ||
    isSendMessage(action) ||
    isToolSearch(action) ||
    kind === "task" ||
    kind === "agents"
      ? undefined
      : {
          ...(kind === "other" && { tool: true as const }),
          ...(isJson(output) && { output: true as const }),
        };
  const error = failed
    ? (action.error?.message ?? (kind === "shell" ? undefined : output))?.split(
        "\n",
        1,
      )[0]
    : undefined;
  let task: Task | undefined;
  if (kind === "task") {
    const args = action.arguments ?? {};
    const title =
      str(args["description"]) ?? action.canonical?.subagent?.agent_name;
    const brief =
      argOf(action, "prompt", "Prompt", "message") ??
      action.canonical?.subagent?.prompt;
    const background = isBackground(action);
    task = {
      background,
      output: !!output,
      ...(title && { title }),
      ...(brief !== undefined && { brief: proseOf(brief) }),
      ...(!background && output && { result: proseOf(resultOf(output)) }),
      ...(failed && { failure: action.error?.message ?? output }),
    };
  }
  const sizeOf = (field: string) => {
    const size = action.truncated_fields?.[field]?.original_bytes;
    return typeof size === "number" && size >= 0 ? size : undefined;
  };
  const inputBytes = sizeOf("arguments");
  const bytes = sizeOf("output");
  const result = resultOfCall(action, kind, context, shell?.terminals, cwd);
  const call: CallNode = {
    type: "call",
    id: action.action_id,
    tool: action.name ?? "",
    kind,
    status: stateOf(action),
    ...(start !== undefined && { start }),
    ...(end !== undefined && { end }),
    ...(READS.has(kind) && { read: true as const }),
    ...(error && { error }),
    ...(fallback && (fallback.tool || fallback.output) && { fallback }),
    label: shell
      ? { verb: label.verb }
      : {
          verb: label.verb,
          ...(label.subject && { subject: label.subject }),
          ...(label.mono && { mono: true as const }),
          ...(label.path && { whole: true as const }),
          ...(label.meta?.length && { meta: label.meta }),
        },
    ...(shell && { shell: shell.shell }),
    ...(hunks.length && { diff: { hunks } }),
    ...(todos.length && {
      todos: todos.map((todo) => ({ status: todo.status, text: todo.content })),
    }),
    ...(message !== undefined && { message: proseOf(message) }),
    ...(task && { task }),
    ...(inputBytes !== undefined && { inputBytes }),
    children: [{ ...result, ...(bytes !== undefined && { bytes }) }],
  };
  foldOnto(call, action, entry, context);
  return call;
}
