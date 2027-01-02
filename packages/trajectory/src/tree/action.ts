import type { Action, OutputContentPart } from "../types.ts";
import { MESSAGE_NAMESPACE } from "../convert/claude-code-channels.ts";
import { trajectoryActionFailed } from "./document.ts";
import type { CallStatus, ToolKind } from "./nodes.ts";

export const str = (value: unknown) =>
  typeof value === "string" ? value : undefined;

export const capitalize = (word: string) =>
  word[0]!.toUpperCase() + word.slice(1);

/** A media part as the label the message pages use, without its bytes. */
export const mediaLabel = (part: Pick<OutputContentPart, "source">) =>
  part.source ? `[${part.source.media_type}]` : undefined;

export const outputOf = (action: Action) =>
  (action.output ?? [])
    .map(
      (part) =>
        part.text ||
        mediaLabel(part) ||
        (part.data ? JSON.stringify(part.data, null, 2) : ""),
    )
    .join("\n")
    .trim();

const SEND_MESSAGE = new Set(["sendmessage", "send_message", "send_input"]);

export const isSendMessage = (action: Action) =>
  SEND_MESSAGE.has((action.name ?? "").toLowerCase());

export const toolName = (action: Action) => action.name?.toLowerCase();

/** Claude Code's ToolSearch, which loads deferred tools' schemas. */
export const isToolSearch = (action: Action) =>
  toolName(action) === "toolsearch";

/** The tools a ToolSearch call loaded: the `tool_reference` blocks it returned; undefined before it returns. */
export function loadedToolsOf(action: Action): string[] | undefined {
  if (!action.output?.length) return undefined;
  return action.output.flatMap((part) =>
    part.data?.["type"] === "tool_reference" &&
    typeof part.data["tool_name"] === "string"
      ? [part.data["tool_name"]]
      : [],
  );
}

/** The first of `keys` that is a string among an action's arguments: harnesses spell the same argument differently. */
export const argOf = (action: Action, ...keys: string[]) => {
  const args = action.arguments ?? {};
  for (const key of keys) {
    const value = args[key];
    if (typeof value === "string") return value;
  }
  return undefined;
};

/** The id a subagent call gave the agent it started: recorded, or in what the call returned (`agentId: …`). */
export const agentIdOf = (action: Action) =>
  action.canonical?.subagent?.agent_identifier ??
  /\bagentId:\s*([\w-]+)|"agent_id"\s*:\s*"([\w-]+)"/
    .exec(outputOf(action))
    ?.slice(1)
    .find(Boolean);

/** An agent by its id: the description it was started with, else its short id. */
export const agentName = (id: string, agents: ReadonlyMap<string, string>) =>
  // A Claude Code agent id (`a` and 16 hex digits) as its tools say it: the first 7.
  agents.get(id) ?? (/^a[0-9a-f]{16}$/.test(id) ? id.slice(0, 7) : id);

export const skillNameOf = (action: Action) =>
  action.canonical?.skill_activate?.skill_name ??
  argOf(action, "skill", "name");

/** Who a SendMessage call wrote to: the description its agent was started with, else its short id. */
export const recipientOf = (
  action: Action,
  agents: ReadonlyMap<string, string>,
) => {
  const to = argOf(action, "to", "recipient", "id", "target");
  if (to === undefined) return undefined;
  // The name a converter that saw the whole log recorded (its starting call may be outside the steps shown).
  const named = str(action.extensions?.[MESSAGE_NAMESPACE]?.["to_name"]);
  return agents.get(to) ?? named ?? agentName(to, agents);
};

/** What became of a sent message, in a few words, and whether it failed. */
export function deliveryOf(action: Action): { text: string; failed: boolean } {
  const output = outputOf(action);
  let result: Record<string, unknown> | undefined;
  try {
    // Parts joined as written: a result streamed in pieces can split its JSON anywhere.
    const parsed: unknown = JSON.parse(
      (action.output ?? []).map((part) => part.text ?? "").join("") || output,
    );
    if (typeof parsed === "object" && parsed !== null) {
      result = parsed as Record<string, unknown>;
    }
  } catch {
    // Not JSON: say its first line.
  }
  const message = str(result?.["message"]) ?? str(result?.["error"]);
  if (trajectoryActionFailed(action) || result?.["success"] === false) {
    const text =
      action.error?.message ??
      message ??
      (output.split("\n", 1)[0] || "Not delivered");
    return { text, failed: true };
  }
  const text = !output
    ? "No result recorded"
    : !result
      ? output.split("\n", 1)[0]!
      : str(result["resumedAgentId"])
        ? "Resumed it with the message"
        : message?.startsWith("Message queued")
          ? "Queued for its next step"
          : "Delivered";
  return { text, failed: false };
}

export const stateOf = (action: Action): CallStatus =>
  trajectoryActionFailed(action)
    ? "failed"
    : action.output || action.end_time
      ? "done"
      : "unknown";

const TOOL_NAMES: Record<string, ToolKind> = {
  bash: "shell",
  powershell: "shell",
  shell: "shell",
  run_shell_command: "shell",
  exec_command: "shell",
  shell_command: "shell",
  local_shell: "shell",
  run_command: "shell",
  write_stdin: "stdin",
  read: "read",
  read_file: "read",
  read_many_files: "read",
  notebookread: "read",
  view_image: "read",
  write: "write",
  write_file: "write",
  edit: "edit",
  multiedit: "edit",
  replace: "edit",
  edit_file: "edit",
  notebookedit: "edit",
  apply_patch: "edit",
  glob: "glob",
  grep: "grep",
  search_file_content: "grep",
  ls: "list",
  list_directory: "list",
  webfetch: "fetch",
  web_fetch: "fetch",
  websearch: "search",
  web_search: "search",
  google_web_search: "search",
  todowrite: "todo",
  write_todos: "todo",
  update_plan: "todo",
  update_steps: "todo",
  task: "task",
  agent: "task",
  spawn_agent: "task",
  wait_agent: "agents",
  taskstop: "agents",
  killshell: "agents",
  listagents: "agents",
  close_agent: "agents",
  resume_agent: "agents",
  tool_search: "search",
  toolsearch: "search",
  list_mcp_resources: "mcp",
  list_mcp_resource_templates: "mcp",
  read_mcp_resource: "mcp",
  schedule: "timer",
  manage_task: "background",
  askuserquestion: "ask",
  request_user_input: "ask",
  request_permissions: "ask",
  skill: "skill",
  activate_skill: "skill",
};

export function kindOf(action: Action): ToolKind {
  const canonical = action.canonical;
  const name = action.name ?? "";
  if (canonical?.shell_command) return "shell";
  if (canonical?.subagent) return "task";
  if (canonical?.mcp || name.startsWith("mcp__")) return "mcp";
  if (canonical?.skill_activate) return "skill";
  const known = name.toLowerCase();
  if (Object.hasOwn(TOOL_NAMES, known)) return TOOL_NAMES[known]!;
  if (canonical?.file_write) {
    return canonical.file_write.operation === "create" ? "write" : "edit";
  }
  if (canonical?.file_read) return "read";
  if (canonical?.file_search) return "glob";
  if (canonical?.web_fetch) return "fetch";
  if (canonical?.search) return "search";
  return "other";
}

interface Todo {
  content: string;
  status: string;
}

const TODO_STATUS: Record<string, string> = {
  done: "completed",
  complete: "completed",
  in_progress: "in_progress",
};

export function todosOf(action: Action): Todo[] {
  const args = action.arguments ?? {};
  const list = args["todos"] ?? args["plan"] ?? args["steps"];
  if (!Array.isArray(list)) return [];
  return list.flatMap((item) => {
    if (typeof item !== "object" || item === null) return [];
    const record = item as Record<string, unknown>;
    const content =
      str(record["content"]) ??
      str(record["step"]) ??
      str(record["description"]) ??
      str(record["title"]);
    const status = str(record["status"]) ?? "pending";
    return content === undefined
      ? []
      : [
          {
            content,
            status: Object.hasOwn(TODO_STATUS, status)
              ? TODO_STATUS[status]!
              : status,
          },
        ];
  });
}
