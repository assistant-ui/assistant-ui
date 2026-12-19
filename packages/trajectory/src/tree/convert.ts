import type {
  Action,
  Step,
  TrajectoryDocument,
  TrajectoryWithSteps,
} from "../types.ts";
import { BAKEOFF_NAMESPACE, type BakeoffCommand } from "../convert/bakeoff.ts";
import { MESSAGE_NAMESPACE } from "../convert/claude-code-channels.ts";
import { formatDuration, plural } from "../format.ts";
import {
  trajectoryActionFailed,
  trajectoryActionKey,
  trajectoryActionSummary,
  trajectoryCwd,
  trajectoryLineage,
  trajectoryTime,
  trajectoryTotals,
  type TrajectoryLineage,
} from "./document.ts";
import { languageOf as fileLanguageOf } from "./heredoc.ts";
import { codeOf, countLines, plainOf, proseOf } from "./markdown.ts";
import {
  DIFF_COLLAPSE_AT,
  DIFF_PREVIEW_LINES,
  taskState,
  type CallNode,
  type CallStatus,
  type Hunk,
  type Input,
  type Meta,
  type Model,
  type Notice,
  type Part,
  type ResultNode,
  type StepNode,
  type SubagentNode,
  type Task,
  type Terminal,
  type ToolKind,
  type Totals,
  type TrajectoryNode,
  type Via,
} from "./nodes.ts";
import {
  diffLines,
  diffLinesOf,
  KIND_MARK,
  shellOf,
  type DiffLine,
} from "./shell.ts";

const str = (value: unknown) => (typeof value === "string" ? value : undefined);
const num = (value: unknown) => (typeof value === "number" ? value : undefined);
const capitalize = (word: string) => word[0]!.toUpperCase() + word.slice(1);

const said = (step: Step) =>
  (step.content ?? [])
    .map((part) =>
      part.action_id === undefined && (part.type ?? "text") === "text"
        ? (part.text ?? "")
        : "",
    )
    .join("")
    .trim();

function viaOf(step: Step): Via | undefined {
  const via = step.extensions?.[MESSAGE_NAMESPACE]?.["via"] as
    | Partial<Via>
    | undefined;
  return typeof via?.label === "string" && via.label
    ? {
        label: via.label,
        ...(typeof via.channel === "string" && { channel: via.channel }),
      }
    : undefined;
}

/** A model id as people say it: `claude-opus-5-5` reads `Opus 5.5`. */
function modelName(id: string): string {
  const claude = /^claude-([a-z]+)-(\d+)(?:-(\d))?(?:-\d{8})?$/.exec(id);
  if (claude) {
    return `${capitalize(claude[1]!)} ${claude[2]}${claude[3] ? `.${claude[3]}` : ""}`;
  }
  if (/^gemini-[\w.-]+$/.test(id)) {
    return id
      .split("-")
      .map((word) => (/^\d/.test(word) ? word : capitalize(word)))
      .join(" ");
  }
  return id;
}

const EFFORTS: Record<string, string> = {
  minimal: "Minimal",
  low: "Low",
  medium: "Medium",
  high: "High",
  xhigh: "Extra high",
  max: "Max",
};

const outputOf = (action: Action) =>
  (action.output ?? [])
    .map(
      (part) =>
        part.text ?? (part.data ? JSON.stringify(part.data, null, 2) : ""),
    )
    .join("\n")
    .trim();

const SEND_MESSAGE = new Set(["sendmessage", "send_message", "send_input"]);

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

const isSendMessage = (action: Action) =>
  SEND_MESSAGE.has((action.name ?? "").toLowerCase());

const toolName = (action: Action) => action.name?.toLowerCase();

/** Claude Code's ToolSearch, which loads deferred tools' schemas. */
const isToolSearch = (action: Action) => toolName(action) === "toolsearch";

/** The tools a ToolSearch call loaded: the `tool_reference` blocks it returned; undefined before it returns. */
function loadedToolsOf(action: Action): string[] | undefined {
  if (!action.output?.length) return undefined;
  return action.output.flatMap((part) =>
    part.data?.["type"] === "tool_reference" &&
    typeof part.data["tool_name"] === "string"
      ? [part.data["tool_name"]]
      : [],
  );
}

/** The tools a `select:A,B` query names; undefined for a keyword search. */
const selectedToolsOf = (query: string | undefined) =>
  query?.startsWith("select:")
    ? query
        .slice("select:".length)
        .split(",")
        .map((name) => name.trim())
        .filter(Boolean)
    : undefined;

/** The first of `keys` that is a string among an action's arguments: harnesses spell the same argument differently. */
const argOf = (action: Action, ...keys: string[]) => {
  const args = action.arguments ?? {};
  for (const key of keys) {
    const value = args[key];
    if (typeof value === "string") return value;
  }
  return undefined;
};

/** The id a subagent call gave the agent it started: recorded, or in what the call returned (`agentId: …`). */
const agentIdOf = (action: Action) =>
  action.canonical?.subagent?.agent_identifier ??
  /\bagentId:\s*([\w-]+)|"agent_id"\s*:\s*"([\w-]+)"/
    .exec(outputOf(action))
    ?.slice(1)
    .find(Boolean);

/** An agent by its id: the description it was started with, else its short id. */
const agentName = (id: string, agents: ReadonlyMap<string, string>) =>
  // A Claude Code agent id (`a` and 16 hex digits) as its tools say it: the first 7.
  agents.get(id) ?? (/^a[0-9a-f]{16}$/.test(id) ? id.slice(0, 7) : id);

const skillNameOf = (action: Action) =>
  action.canonical?.skill_activate?.skill_name ??
  argOf(action, "skill", "name");

/** Claude Code loads a skill's instructions as the next message after its call, headed by this line. */
const SKILL_BASE = /^Base directory for this skill: [^\n]*\n*/;

/** A Claude Code background launch's receipt: harness text no one should read. */
const isLaunchReceipt = (output: string) =>
  /^Async agent launched\b/.test(output.trimStart());

const isBackground = (action: Action) => {
  const background = action.arguments?.["run_in_background"];
  return (
    background === true ||
    background === "true" ||
    isLaunchReceipt(outputOf(action))
  );
};

/** An MCP tool's name, `mcp__<server>__<tool>`, split at the first `__` after the server's first character. */
function mcpNameOf(name: string | undefined): {
  server?: string;
  tool?: string;
} {
  if (!name?.startsWith("mcp__") || /[\n\r\u2028\u2029]/.test(name)) return {};
  const at = name.indexOf("__", 6);
  return at < 0 || at + 2 >= name.length
    ? {}
    : { server: name.slice(5, at), tool: name.slice(at + 2) };
}

/** A finished subagent's own words, without the ids and usage its harness adds after them. */
const resultOf = (output: string) =>
  withoutUsage(output)
    .replace(/^agentId:.*$/gm, "")
    .trim();

/** `text` without its `<usage>…</usage>` blocks; a start that doesn't close means no later one closes either. */
function withoutUsage(text: string): string {
  let out = "";
  let from = 0;
  for (;;) {
    const start = text.indexOf("<usage>", from);
    const end = start < 0 ? -1 : text.indexOf("</usage>", start + 7);
    if (end < 0) return out + text.slice(from);
    out += text.slice(from, start);
    from = end + 8;
  }
}

/** Who a SendMessage call wrote to: the description its agent was started with, else its short id. */
const recipientOf = (action: Action, agents: ReadonlyMap<string, string>) => {
  const to = argOf(action, "to", "recipient", "id", "target");
  if (to === undefined) return undefined;
  // The name a converter that saw the whole log recorded (its starting call may be outside the steps shown).
  const named = str(action.extensions?.[MESSAGE_NAMESPACE]?.["to_name"]);
  return agents.get(to) ?? named ?? agentName(to, agents);
};

/** What became of a sent message, in a few words, and whether it failed. */
function deliveryOf(action: Action): { text: string; failed: boolean } {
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

const stateOf = (action: Action): CallStatus =>
  trajectoryActionFailed(action)
    ? "failed"
    : action.output || action.end_time
      ? "done"
      : "unknown";

const TOOL_NAMES: Record<string, ToolKind> = {
  bash: "shell",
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
  request_user_input: "ask",
  request_permissions: "ask",
  skill: "skill",
  activate_skill: "skill",
};

function kindOf(action: Action): ToolKind {
  const canonical = action.canonical;
  const name = action.name ?? "";
  if (canonical?.shell_command) return "shell";
  if (canonical?.subagent) return "task";
  if (canonical?.mcp || name.startsWith("mcp__")) return "mcp";
  if (canonical?.skill_activate) return "skill";
  const named = TOOL_NAMES[name.toLowerCase()];
  if (named) return named;
  if (canonical?.file_write) {
    return canonical.file_write.operation === "create" ? "write" : "edit";
  }
  if (canonical?.file_read) return "read";
  if (canonical?.file_search) return "glob";
  if (canonical?.web_fetch) return "fetch";
  if (canonical?.search) return "search";
  return "other";
}

function shellCommandOf(action: Action): string | undefined {
  return (
    action.canonical?.shell_command?.command ??
    (kindOf(action) === "shell"
      ? argOf(action, "command", "CommandLine", "cmd")
      : undefined)
  );
}

/** macOS's /tmp and /var are /private/tmp and /private/var: one path either way. */
const unprivate = (path: string) =>
  path.replace(/^\/private(?=\/(?:tmp|var)(?:\/|$))/, "");

const relative = (path: string | undefined, cwd: string | undefined) => {
  if (path === undefined || !cwd) return path;
  const [p, c] = [unprivate(path), unprivate(cwd)];
  return p === c ? "." : p.startsWith(`${c}/`) ? p.slice(c.length + 1) : path;
};

interface Edit {
  old: string;
  new: string;
}

function editsOf(action: Action): Edit[] {
  const args = action.arguments ?? {};
  const edits = args["edits"] ?? args["Edits"];
  const list = Array.isArray(edits) ? edits : [args];
  return list.flatMap((edit) => {
    if (typeof edit !== "object" || edit === null) return [];
    const record = edit as Record<string, unknown>;
    const before =
      str(record["old_string"]) ??
      str(record["old_str"]) ??
      str(record["Target"]);
    const after =
      str(record["new_string"]) ??
      str(record["new_str"]) ??
      str(record["Replacement"]);
    return before === undefined && after === undefined
      ? []
      : [{ old: before ?? "", new: after ?? "" }];
  });
}

function patchTextOf(action: Action): string | undefined {
  const args = action.arguments ?? {};
  return (
    action.canonical?.file_write?.diff ??
    str(args["patch"]) ??
    str(args["patchText"]) ??
    (action.name?.toLowerCase() === "apply_patch"
      ? str(args["input"])
      : undefined)
  );
}

function diffOf(action: Action): string | undefined {
  const recorded = patchTextOf(action);
  if (recorded) return recorded;
  const edits = editsOf(action);
  if (edits.length === 0) return undefined;
  return edits
    .map((edit) =>
      diffLinesOf(edit.old, edit.new)
        .map((line) =>
          line.kind === "add"
            ? `+${line.text}`
            : line.kind === "del"
              ? `-${line.text}`
              : ` ${line.text}`,
        )
        .join("\n"),
    )
    .join("\n@@\n");
}

const FILE_DIFF_HEADER = /^(?:diff --git |index |--- |\+\+\+ )/;
const PATCH_MARKER =
  /^\*\*\* (?:Begin Patch|End Patch|Update File:|Add File:|Delete File:|Move to:)/;

/** Parses a unified diff or `apply_patch` body into hunks of diff lines. */
function parseUnifiedDiff(diff: string): DiffLine[][] {
  const hunks: DiffLine[][] = [];
  let current: DiffLine[] = [];
  let inHunk = false;
  const flush = () => {
    if (current.length > 0) {
      hunks.push(current);
      current = [];
    }
  };
  // A unified diff's hunk ends after the lines its `@@ -a,b +c,d @@` counts, so a later file's `---`/`+++`
  // header reads as a header; an `apply_patch` `@@` has no counts and its hunk runs to the next marker.
  let left: { old: number; new: number } | undefined;
  for (const line of diff.replace(/\n$/, "").split("\n")) {
    if (line.startsWith("\\ No newline")) continue;
    if (PATCH_MARKER.test(line)) {
      flush();
      inHunk = false;
      continue;
    }
    if (line.startsWith("diff ")) {
      flush();
      inHunk = false;
      continue;
    }
    if (line.startsWith("@@")) {
      flush();
      inHunk = true;
      const counts = /^@@ -\d+(?:,(\d+))? \+\d+(?:,(\d+))? @@/.exec(line);
      left = counts
        ? { old: Number(counts[1] ?? 1), new: Number(counts[2] ?? 1) }
        : undefined;
      continue;
    }
    if (!inHunk && FILE_DIFF_HEADER.test(line)) continue;
    if (line.startsWith("+")) {
      inHunk = true;
      current.push({ kind: "add", text: line.slice(1) });
    } else if (line.startsWith("-")) {
      inHunk = true;
      current.push({ kind: "del", text: line.slice(1) });
    } else if (line.startsWith(" ")) {
      inHunk = true;
      current.push({ kind: "context", text: line.slice(1) });
    } else if (line === "" && current.length > 0) {
      current.push({ kind: "context", text: "" });
    } else {
      continue;
    }
    if (left) {
      const kind = current[current.length - 1]!.kind;
      if (kind !== "add") left.old--;
      if (kind !== "del") left.new--;
      if (left.old <= 0 && left.new <= 0) {
        inHunk = false;
        left = undefined;
      }
    }
  }
  flush();
  return hunks;
}

/** Trims long unchanged runs inside an edit diff to `radius` lines around each change. */
function trimDiffContext(lines: DiffLine[], radius = 3): DiffLine[][] {
  if (lines.length === 0) return [];
  const changed = lines.map((line) => line.kind !== "context");
  if (!changed.some(Boolean)) return [];
  const keep = new Array<boolean>(lines.length).fill(false);
  for (let i = 0; i < lines.length; i++) {
    if (!changed[i]) continue;
    for (
      let j = Math.max(0, i - radius);
      j <= Math.min(lines.length - 1, i + radius);
      j++
    ) {
      keep[j] = true;
    }
  }
  for (let i = 1; i < lines.length - 1; i++) {
    if (!keep[i] && keep[i - 1] && keep[i + 1]) keep[i] = true;
  }
  const hunks: DiffLine[][] = [];
  let current: DiffLine[] = [];
  for (let i = 0; i < lines.length; i++) {
    if (keep[i]) {
      current.push(lines[i]!);
    } else if (current.length > 0) {
      hunks.push(current);
      current = [];
    }
  }
  if (current.length > 0) hunks.push(current);
  return hunks;
}

function changeOf(action: Action): { added: number; deleted: number } {
  const write = action.canonical?.file_write;
  if (write?.lines_added !== undefined || write?.lines_deleted !== undefined) {
    return { added: write.lines_added ?? 0, deleted: write.lines_deleted ?? 0 };
  }
  const edits = editsOf(action);
  if (edits.length > 0) {
    return edits.reduce(
      (sum, edit) => {
        for (const line of diffLinesOf(edit.old, edit.new)) {
          if (line.kind === "add") sum.added++;
          else if (line.kind === "del") sum.deleted++;
        }
        return sum;
      },
      { added: 0, deleted: 0 },
    );
  }
  const patch = patchTextOf(action);
  if (!patch) return { added: 0, deleted: 0 };
  let added = 0;
  let deleted = 0;
  for (const hunk of parseUnifiedDiff(patch)) {
    for (const line of hunk) {
      if (line.kind === "add") added++;
      else if (line.kind === "del") deleted++;
    }
  }
  return { added, deleted };
}

function inlineDiffHunksOf(action: Action, kind: ToolKind): DiffLine[][] {
  if (kind === "edit") {
    const edits = editsOf(action);
    if (edits.length > 0) {
      return edits.flatMap((edit) =>
        trimDiffContext(diffLinesOf(edit.old, edit.new)),
      );
    }
    const raw = patchTextOf(action);
    return raw ? parseUnifiedDiff(raw) : [];
  }
  if (kind === "write") {
    const recorded = action.canonical?.file_write?.diff;
    if (recorded) return parseUnifiedDiff(recorded);
    const content = argOf(action, "content", "Content");
    if (!content) return [];
    const op = action.canonical?.file_write?.operation;
    const isNew =
      op === "create" ||
      (op === undefined && /\bcreated\b/i.test(outputOf(action)));
    return isNew
      ? [diffLinesOf("", content)]
      : [
          content
            .replace(/\n$/, "")
            .split("\n")
            .map((text): DiffLine => ({ kind: "context", text })),
        ];
  }
  return [];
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

function todosOf(action: Action): Todo[] {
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

/** The files an `apply_patch` body names, in order. */
const patchPathsOf = (action: Action) =>
  [
    ...(patchTextOf(action) ?? "").matchAll(
      /^\*\*\* (?:Update|Add|Delete) File: (.+)$/gm,
    ),
  ].map((match) => match[1]!);

function filePathOf(action: Action): string | undefined {
  const args = action.arguments ?? {};
  return (
    action.canonical?.file_write?.path ??
    action.canonical?.file_read?.path ??
    str(args["file_path"]) ??
    str(args["path"]) ??
    str(args["absolute_path"]) ??
    str(args["Path"]) ??
    (patchPathsOf(action).length === 1 ? patchPathsOf(action)[0] : undefined)
  );
}

interface RowLabel {
  verb: string;
  subject?: string | undefined;
  mono?: boolean;
  /** The subject is one path, spaces and all. */
  path?: boolean;
  meta?: Meta[] | undefined;
}

function labelOf(
  action: Action,
  cwd: string | undefined,
  agents: ReadonlyMap<string, string>,
): RowLabel {
  const args = action.arguments ?? {};
  const canonical = action.canonical;
  const kind = kindOf(action);
  const path = relative(filePathOf(action), cwd);
  const output = outputOf(action);
  const outputLines = output ? countLines(output) : undefined;
  const meta = (text: string | undefined) =>
    text === undefined ? undefined : [text];
  switch (kind) {
    case "read": {
      const start =
        canonical?.file_read?.line_start ??
        num(args["offset"]) ??
        num(args["StartLine"]);
      const end =
        canonical?.file_read?.line_end ??
        num(args["EndLine"]) ??
        (start !== undefined && num(args["limit"]) !== undefined
          ? start + num(args["limit"])! - 1
          : undefined);
      return {
        verb: toolName(action) === "view_image" ? "View" : "Read",
        subject: path,
        mono: true,
        path: true,
        meta: meta(
          start !== undefined
            ? end !== undefined
              ? `lines ${start}–${end}`
              : `from line ${start}`
            : undefined,
        ),
      };
    }
    case "write": {
      const content = argOf(action, "content", "Content");
      const lines =
        content !== undefined
          ? countLines(content)
          : canonical?.file_write?.lines_added;
      return {
        verb: "Write",
        subject: path,
        mono: true,
        path: true,
        meta: meta(lines === undefined ? undefined : plural(lines, "line")),
      };
    }
    case "edit": {
      const { added, deleted } = changeOf(action);
      const edits = editsOf(action).length;
      const files = patchPathsOf(action);
      return {
        verb: "Edit",
        subject:
          files.length > 1
            ? files.map((file) => relative(file, cwd)).join(", ")
            : path,
        mono: true,
        path: files.length <= 1,
        meta: [
          ...(edits > 1 ? [`${plural(edits, "edit")} `] : []),
          { added, deleted },
        ],
      };
    }
    case "glob":
      return {
        verb: "Glob",
        subject: str(args["pattern"]) ?? canonical?.file_search?.query ?? path,
        mono: true,
        meta: meta(
          outputLines === undefined ? undefined : plural(outputLines, "file"),
        ),
      };
    case "grep": {
      const where = relative(str(args["path"]) ?? str(args["glob"]), cwd);
      const content = args["output_mode"] === "content";
      return {
        verb: "Grep",
        subject:
          str(args["pattern"]) ?? canonical?.file_search?.query ?? undefined,
        mono: true,
        meta:
          where || outputLines !== undefined
            ? [
                ...(where ? ["in ", { path: where }] : []),
                ...(where && outputLines !== undefined ? [" · "] : []),
                ...(outputLines === undefined
                  ? []
                  : [plural(outputLines, content ? "line" : "file")]),
              ]
            : undefined,
      };
    }
    case "list":
      return {
        verb: "List",
        subject: path ?? ".",
        mono: true,
        path: true,
        meta: meta(
          outputLines === undefined
            ? undefined
            : plural(outputLines, "entry", "entries"),
        ),
      };
    case "fetch": {
      const url = canonical?.web_fetch?.url ?? str(args["url"]);
      return {
        verb: "Fetch",
        subject: url?.replace(/^https?:\/\//, ""),
        mono: true,
      };
    }
    case "search": {
      const query = canonical?.search?.query ?? str(args["query"]);
      if (isToolSearch(action)) {
        const loaded = loadedToolsOf(action);
        const selected = selectedToolsOf(query);
        if (selected) {
          return {
            verb: "Load tools",
            subject: selected.join(", "),
            meta: meta(
              loaded === undefined || loaded.length >= selected.length
                ? undefined
                : loaded.length === 0
                  ? "not found"
                  : `${loaded.length} of ${selected.length} loaded`,
            ),
          };
        }
        return {
          verb: "Find tools",
          subject: query === undefined ? undefined : `“${query}”`,
          meta: meta(
            loaded === undefined
              ? undefined
              : loaded.length === 0
                ? "none found"
                : `${loaded.length} loaded`,
          ),
        };
      }
      return {
        verb: toolName(action) === "tool_search" ? "Find tools" : "Search",
        subject: query === undefined ? undefined : `“${query}”`,
      };
    }
    case "todo": {
      const todos = todosOf(action);
      const done = todos.filter((todo) => todo.status === "completed").length;
      return {
        verb: toolName(action) === "update_steps" ? "Steps" : "Todos",
        meta: meta(
          todos.length ? `${done} of ${todos.length} done` : undefined,
        ),
      };
    }
    case "task":
      return {
        verb: "Task",
        subject:
          str(args["description"]) ??
          canonical?.subagent?.agent_name ??
          (
            canonical?.subagent?.prompt ?? argOf(action, "message", "prompt")
          )?.split("\n", 1)[0],
        meta: meta(argOf(action, "subagent_type", "agent_type")),
      };
    case "agents": {
      if (toolName(action) === "listagents") return { verb: "List agents" };
      if (toolName(action) === "taskstop" || toolName(action) === "killshell") {
        const id = argOf(action, "task_id", "shell_id", "id");
        return { verb: "Stop", subject: id ? agentName(id, agents) : "task" };
      }
      const ids = args["ids"] ?? args["targets"];
      const named = Array.isArray(ids)
        ? ids.filter((id): id is string => typeof id === "string")
        : [argOf(action, "id", "target")].filter((id) => id !== undefined);
      const who = named.map((id) => agentName(id, agents));
      return {
        verb:
          toolName(action) === "wait_agent"
            ? "Wait for"
            : toolName(action) === "close_agent"
              ? "Close"
              : "Resume",
        subject: who.length ? who.join(", ") : "agents",
      };
    }
    case "stdin": {
      const chars = str(args["chars"]);
      const session = args["session_id"];
      return chars
        ? {
            verb: "Type",
            subject: JSON.stringify(chars),
            mono: true,
            meta: meta(
              session === undefined ? undefined : `session ${session}`,
            ),
          }
        : {
            verb: "Read terminal",
            meta: meta(
              session === undefined ? undefined : `session ${session}`,
            ),
          };
    }
    case "timer": {
      const seconds = num(args["DurationSeconds"]);
      return {
        verb: "Timer",
        subject: argOf(action, "Prompt", "prompt")?.split("\n", 1)[0],
        meta: meta(
          seconds === undefined ? undefined : formatDuration(seconds * 1000),
        ),
      };
    }
    case "background": {
      const verb = argOf(action, "Action", "action") || "list";
      const task = argOf(action, "TaskId", "task_id")?.split("/").at(-1);
      return verb === "list"
        ? {
            verb: "Background tasks",
            meta: meta(
              outputLines === undefined ? undefined : output.split("\n").at(-1),
            ),
          }
        : {
            verb: verb === "kill" ? "Stop task" : `${capitalize(verb)} task`,
            subject: task,
            mono: true,
          };
    }
    case "ask": {
      const questions = args["questions"];
      const first = Array.isArray(questions)
        ? (questions[0] as Record<string, unknown> | undefined)
        : undefined;
      return {
        verb:
          toolName(action) === "request_permissions" ? "Ask permission" : "Ask",
        subject: (
          str(first?.["question"]) ??
          argOf(action, "question", "reason", "justification")
        )?.split("\n", 1)[0],
        meta: meta(
          Array.isArray(questions) && questions.length > 1
            ? plural(questions.length, "question")
            : undefined,
        ),
      };
    }
    case "skill":
      return {
        verb: "Skill",
        subject: skillNameOf(action),
        mono: true,
        meta: meta(argOf(action, "args")),
      };
    case "mcp": {
      const { server = str(args["server"]), tool = action.name } = mcpNameOf(
        action.name,
      );
      const summary = trajectoryActionSummary(action);
      return {
        verb: `${canonical?.mcp?.server_name ?? server ?? "MCP"} · ${canonical?.mcp?.tool_name ?? tool ?? action.name ?? "tool"}`,
        subject: summary?.split("\n", 1)[0],
      };
    }
    default: {
      if (isSendMessage(action)) {
        const to = recipientOf(action, agents);
        return to
          ? {
              verb: "Message to",
              subject: to,
              meta: meta(str(args["summary"])),
            }
          : {
              verb: str(args["type"]) === "broadcast" ? "Broadcast" : "Message",
            };
      }
      const summary = trajectoryActionSummary(action);
      return {
        verb: action.name ?? "Tool",
        subject: relative(summary, cwd)?.split("\n", 1)[0],
      };
    }
  }
}

// ---------------------------------------------------------------- system text

const NOTICE_TAGS = ["task-notification", "system-reminder"] as const;

/**
 * Each `<task-notification>` or `<system-reminder>` block in `text`, in order:
 * the first close of its own tag after a start ends it. A start whose block
 * doesn't close means no later start of that tag closes either.
 */
function* noticeBlocks(text: string) {
  const next = new Map<string, number>();
  let from = 0;
  for (;;) {
    let start = -1;
    let tag: (typeof NOTICE_TAGS)[number] | undefined;
    for (const t of NOTICE_TAGS) {
      let at = next.get(t);
      if (at === undefined || (at >= 0 && at < from))
        next.set(t, (at = text.indexOf(`<${t}>`, from)));
      if (at >= 0 && (start < 0 || at < start)) [start, tag] = [at, t];
    }
    if (tag === undefined) return;
    const body = start + tag.length + 2;
    const end = text.indexOf(`</${tag}>`, body);
    if (end < 0) {
      next.set(tag, -1);
      continue;
    }
    from = end + tag.length + 3;
    yield { tag, start, end: from, body: text.slice(body, end) };
  }
}

const ENTITIES: Record<string, string> = {
  amp: "&",
  lt: "<",
  gt: ">",
  quot: '"',
  apos: "'",
};

/** A numeric reference's character (`#38`, `#x26`); none past Unicode's last code point. */
function codePoint(reference: string): string | undefined {
  const hex = reference[1] === "x" || reference[1] === "X";
  const n = parseInt(reference.slice(hex ? 2 : 1), hex ? 16 : 10);
  return Number.isInteger(n) && n >= 0 && n <= 0x10ffff
    ? String.fromCodePoint(n)
    : undefined;
}

/** A tag's text, its XML character references decoded; a malformed one kept as written. */
const tagOf = (xml: string, tag: string) =>
  new RegExp(`<${tag}>([\\s\\S]*?)</${tag}>`)
    .exec(xml)?.[1]
    ?.trim()
    .replace(/&(amp|lt|gt|quot|apos|#\d+|#x[0-9a-f]+);/gi, (_, e: string) =>
      e[0] === "#" ? (codePoint(e) ?? `&${e};`) : ENTITIES[e.toLowerCase()]!,
    ) || undefined;

/** A background task's `<task-notification>`, as Claude Code writes one into the conversation. */
interface TaskNotice {
  /** When the notification came (ms since the epoch), where the trace says. */
  at?: number;
  toolUseId?: string | undefined;
  status?: string | undefined;
  summary?: string | undefined;
  result?: string | undefined;
  usage?: string | undefined;
}

/** A system message as its text, task notifications and reminders, in the order they came. */
function segmentsOf(
  text: string,
): (TaskNotice | { reminder: string } | string)[] {
  const segments: (TaskNotice | { reminder: string } | string)[] = [];
  let from = 0;
  for (const block of noticeBlocks(text)) {
    const before = text.slice(from, block.start).trim();
    if (before) segments.push(before);
    const xml = block.body;
    if (block.tag === "system-reminder") {
      segments.push({ reminder: xml.trim() });
      from = block.end;
      continue;
    }
    segments.push({
      toolUseId: tagOf(xml, "tool-use-id"),
      status: tagOf(xml, "status"),
      summary: tagOf(xml, "summary"),
      result: tagOf(xml, "result"),
      usage: tagOf(xml, "usage"),
    });
    from = block.end;
  }
  const after = text.slice(from).trim();
  if (after) segments.push(after);
  return segments;
}

/** A notification's `<usage>` (its tokens, tool uses and duration, as tags or `name: value` lines). */
function usageOf(
  usage: string,
): Pick<Notice, "ms" | "tokens" | "toolUses" | "usage"> {
  // Claude Code writes each figure as a tag (`<tool_uses>6</tool_uses>`); some writers as `name: value` lines.
  const facts = new Map<string, number>();
  for (const m of usage.matchAll(/<([\w-]+)>\s*(\d+)\s*<\/\1>/g))
    facts.set(m[1]!, Number(m[2]));
  for (const line of usage.split(/\r\n|[\n\r\u2028\u2029]/)) {
    const m = /^([\w-]+)\s*:\s*(\d+)$/.exec(line.trim());
    if (m) facts.set(m[1]!, Number(m[2]));
  }
  const tokens = facts.get("total_tokens") ?? facts.get("subagent_tokens");
  const toolUses = facts.get("tool_uses");
  const ms = facts.get("duration_ms");
  if (tokens === undefined && toolUses === undefined && ms === undefined)
    return { usage: usage.replace(/\s*\n\s*/g, " · ") };
  return {
    ...(ms !== undefined && { ms }),
    ...(tokens !== undefined && { tokens }),
    ...(toolUses !== undefined && { toolUses }),
  };
}

function noticeOf(notice: TaskNotice): Notice {
  return {
    ...(notice.at !== undefined && { at: notice.at }),
    ...(notice.status !== undefined && { status: notice.status }),
    ...(notice.summary !== undefined && { summary: notice.summary }),
    ...(notice.usage && usageOf(notice.usage)),
    ...(notice.result && { result: proseOf(notice.result) }),
  };
}

// ---------------------------------------------------------------- the document's context

/**
 * What a step's nodes need from the rest of the document: the agents the run
 * started, the calls a notification can point back at, the skills' loads,
 * and what later steps fold onto earlier calls. Cheap: no markdown, folding
 * or highlighting.
 */
export interface TreeContext {
  lineage: TrajectoryLineage;
  agents: Map<string, string>;
  /** Each call of the shown run and its subagents, with the calls (outermost first) that hold it. */
  calls: Map<string, string[]>;
  /** Each skill call's description, and the instructions the step after it carried (drawn with the call instead). */
  skills: Map<string, { description?: string; instructions?: string }>;
  hidden: Map<Step, string>;
  notices: Map<string, TaskNotice[]>;
  started: Map<string, number>;
}

export function treeContext(document: TrajectoryDocument): TreeContext {
  const lineage = trajectoryLineage(document);
  const agents = new Map<string, string>();
  const notices = new Map<string, TaskNotice[]>();
  const started = new Map<string, number>();
  const skills = new Map<
    string,
    { description?: string; instructions?: string }
  >();
  const hidden = new Map<Step, string>();
  for (const entry of document.trajectories) {
    const known = entry.trajectory.agent?.skills ?? [];
    let waiting: Action[] = [];
    for (const step of entry.steps) {
      for (const action of step.actions ?? []) {
        const at = trajectoryTime(action.start_time ?? step.start_time);
        if (at !== undefined) started.set(action.action_id, at);
        if (kindOf(action) === "task") {
          const id = agentIdOf(action);
          const name =
            str(action.arguments?.["description"]) ??
            action.canonical?.subagent?.agent_name ??
            argOf(action, "message")?.split("\n", 1)[0]?.slice(0, 60);
          if (id && name) agents.set(id, name);
        }
      }
      if (step.source === "agent") {
        waiting = (step.actions ?? []).filter(
          (action) => kindOf(action) === "skill",
        );
        for (const action of waiting) {
          const name = skillNameOf(action);
          const description = known.find(
            (skill) => skill.name === name,
          )?.description;
          skills.set(action.action_id, {
            ...(description !== undefined && { description }),
          });
        }
        continue;
      }
      const text = said(step);
      if (text.includes("<task-notification>")) {
        const at = trajectoryTime(step.start_time);
        for (const segment of segmentsOf(text)) {
          if (typeof segment === "object" && "toolUseId" in segment) {
            if (segment.toolUseId)
              notices.set(segment.toolUseId, [
                ...(notices.get(segment.toolUseId) ?? []),
                { ...segment, ...(at !== undefined && { at }) },
              ]);
          }
        }
      }
      const action = waiting[0];
      if (!action || !SKILL_BASE.test(text)) continue;
      waiting = waiting.slice(1);
      skills.get(action.action_id)!.instructions = text.replace(SKILL_BASE, "");
      hidden.set(step, action.action_id);
    }
  }
  const calls = new Map<string, string[]>();
  const walk = (entry: TrajectoryWithSteps, outer: string[]) => {
    for (const step of lineage.ownSteps.get(entry.trajectory_id) ??
      entry.steps) {
      for (const action of step.actions ?? []) {
        calls.set(action.action_id, outer);
        lineage.byAction
          .get(trajectoryActionKey(entry.trajectory_id, action.action_id))
          ?.forEach((child) => walk(child, [...outer, action.action_id]));
      }
    }
  };
  if (lineage.roots[0]) walk(lineage.roots[0], []);
  return { lineage, agents, calls, skills, hidden, notices, started };
}

// ---------------------------------------------------------------- calls

const recordedCommands = (action: Action) => {
  const commands = action.extensions?.[BAKEOFF_NAMESPACE]?.["commands"];
  return Array.isArray(commands) ? (commands as BakeoffCommand[]) : undefined;
};

/** Argument types shown as label: value rows; any other (an object, a list) keeps the input as JSON. */
const FLAT = new Set(["string", "number", "boolean"]);

const trimmedCode = (value: string, lang: string) => codeOf(value.trim(), lang);

function inputOf(action: Action, kind: ToolKind): Input | undefined {
  const args = action.arguments ?? {};
  if (kind === "edit") {
    const diff = diffOf(action);
    if (diff) return { change: trimmedCode(diff, "diff") };
  }
  const content = argOf(action, "content", "Content");
  if (kind === "write" && content !== undefined) {
    return {
      content: trimmedCode(content, fileLanguageOf(filePathOf(action))),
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
  return { json: trimmedCode(JSON.stringify(args, null, 2), "json") };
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
          ? { message: trimmedCode(JSON.stringify(message, null, 2), "json") }
          : {}),
      delivery: deliveryOf(action),
      args: trimmedCode(JSON.stringify(args, null, 2), "json"),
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
  const input = inputOf(action, kind);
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

/** The hunks of an edit's or a written file's change, as drawn under its row. */
function hunksOf(action: Action, kind: ToolKind): Hunk[] {
  const hunks = inlineDiffHunksOf(action, kind);
  const lang = fileLanguageOf(filePathOf(action));
  const total = hunks.reduce((n, hunk) => n + hunk.length, 0);
  let before = 0;
  return hunks.map((lines): Hunk => {
    // The hunk a long diff's preview cuts: its first lines' guides, read from those lines alone.
    const cut = DIFF_PREVIEW_LINES - before;
    before += lines.length;
    return {
      code: codeOf(lines.map((line) => line.text).join("\n"), lang),
      kinds: lines.map((line) => KIND_MARK[line.kind]).join(""),
      lines: diffLines(lines, 2),
      ...(total > DIFF_COLLAPSE_AT &&
        cut > 0 &&
        cut < lines.length && {
          preview: diffLines(lines.slice(0, cut), 2),
        }),
    };
  });
}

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
  const hunks = shell || failed ? [] : hunksOf(action, kind);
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
    children: [resultOfCall(action, kind, context, shell?.terminals)],
  };
  foldOnto(call, action, entry, context);
  return call;
}

/** What later steps say of a call, as the text it is made of: when this changes, so does its call node. */
export function foldKeyOf(
  action: Action,
  entry: TrajectoryWithSteps,
  context: TreeContext,
): string {
  const notices = context.notices.get(action.action_id);
  const kind = kindOf(action);
  return JSON.stringify([
    notices ?? null,
    kind === "skill"
      ? (context.skills.get(action.action_id)?.instructions ?? null)
      : null,
    kind === "task"
      ? (progressOf(action, entry, context, notices?.map(noticeOf)) ?? null)
      : null,
  ]);
}

/** Folds what later steps say onto a call: a task's notifications and latest words, a skill's instructions. */
function foldOnto(
  call: CallNode,
  action: Action,
  entry: TrajectoryWithSteps,
  context: TreeContext,
) {
  const notices = context.notices.get(action.action_id);
  if (notices?.length) call.notices = notices.map(noticeOf);
  const instructions = context.skills.get(action.action_id)?.instructions;
  if (instructions !== undefined && call.kind === "skill")
    call.instructions = proseOf(instructions);
  if (call.kind === "task") {
    const progress = progressOf(action, entry, context, call.notices);
    if (progress) call.progress = proseOf(progress);
  }
}

/** While a subagent runs, the last thing it said, from its own steps when the trace holds them. */
function progressOf(
  action: Action,
  entry: TrajectoryWithSteps,
  context: TreeContext,
  notices: Notice[] | undefined,
): string | undefined {
  const start = context.started.get(action.action_id);
  const end = trajectoryTime(action.end_time);
  const state = taskState({
    ...(start !== undefined && { start }),
    ...(end !== undefined && { end }),
    status: stateOf(action),
    ...(notices && { notices }),
    task: { background: isBackground(action), output: !!outputOf(action) },
  });
  if (state.state !== "running") return undefined;
  const children =
    context.lineage.byAction.get(
      trajectoryActionKey(entry.trajectory_id, action.action_id),
    ) ?? [];
  for (const child of [...children].reverse()) {
    const steps =
      context.lineage.ownSteps.get(child.trajectory_id) ?? child.steps;
    for (const step of [...steps].reverse()) {
      const text = step.source === "agent" ? said(step) : "";
      if (text) return text;
    }
  }
  return undefined;
}

// ---------------------------------------------------------------- steps and trajectories

const part = (
  content: { type: "root"; children: Part["children"]; data?: object },
  data: { part: Part["data"]["part"] } & Record<string, unknown>,
) => ({ ...content, data: { ...content.data, ...data } }) as Part;

/**
 * A step as the transcript draws it. `index` is its place among its
 * trajectory's steps; `original` is the step as `context`'s document holds
 * it, when `step` is a copy (a server's, with its long outputs cut).
 */
export function stepToTree(
  step: Step,
  index: number,
  entry: TrajectoryWithSteps,
  context: TreeContext,
  original: Step = step,
): StepNode {
  const hiddenBy = context.hidden.get(original);
  const start = trajectoryTime(step.start_time);
  const end = trajectoryTime(step.end_time);
  const input = step.metrics?.input_tokens;
  const output = step.metrics?.output_tokens;
  const children: StepNode["children"] = [];
  if (step.source === "user") {
    const text = said(step);
    const via = viaOf(step);
    if (text) {
      children.push(
        part(
          proseOf(text),
          via ? { part: "message", via } : { part: "prompt" },
        ),
      );
    }
  } else if (step.source === "system") {
    const text = said(step);
    for (const segment of text ? segmentsOf(text) : []) {
      if (typeof segment === "string") {
        const tag = /^\s*<([A-Za-z][\w:-]*)/.exec(segment)?.[1];
        children.push(
          part(plainOf(segment), { part: "system", ...(tag && { tag }) }),
        );
      } else if ("reminder" in segment) {
        children.push(part(plainOf(segment.reminder), { part: "reminder" }));
      } else {
        const status = segment.status?.toLowerCase();
        const linked =
          segment.toolUseId === undefined
            ? undefined
            : context.calls.get(segment.toolUseId);
        const { result, at: _at, ...notice } = noticeOf(segment);
        const content = result ?? {
          type: "root" as const,
          children: [],
          data: { lines: 0, chars: 0 },
        };
        children.push(
          part(content, {
            part: "notice",
            lines: content.data.lines,
            chars: content.data.chars,
            ...notice,
            ...(segment.toolUseId !== undefined && {
              toolUseId: segment.toolUseId,
            }),
            failed:
              status !== undefined &&
              status !== "completed" &&
              status !== "done" &&
              status !== "success",
            ...(linked && { linked }),
          }),
        );
      }
    }
  } else if (step.source === "agent") {
    const actions = new Map(
      (step.actions ?? []).map((action) => [action.action_id, action]),
    );
    for (const content of step.content ?? []) {
      const action =
        content.action_id === undefined
          ? undefined
          : actions.get(content.action_id);
      if (action) {
        children.push(callOf(action, entry, context));
        actions.delete(action.action_id);
      } else if (
        content.action_id === undefined &&
        (content.type ?? "text") === "text" &&
        content.text?.trim()
      ) {
        children.push(part(proseOf(content.text.trim()), { part: "text" }));
      } else if (content.reasoning?.text?.trim()) {
        children.push(
          part(proseOf(content.reasoning.text.trim()), { part: "thought" }),
        );
      }
    }
    for (const action of actions.values())
      children.push(callOf(action, entry, context));
  }
  return {
    type: "step",
    id: step.step_id === undefined ? `#${index}` : `${step.step_id}`,
    source: step.source ?? "",
    ...(Number.isInteger(step.step_id) && { stepId: step.step_id! }),
    ...(start !== undefined && { start }),
    ...(end !== undefined && { end }),
    ...((input !== undefined || output !== undefined) && {
      tokens: {
        ...(input !== undefined && { input }),
        ...(output !== undefined && { output }),
      },
    }),
    ...(hiddenBy !== undefined && { hiddenBy }),
    children,
  };
}

function modelOf(entry: TrajectoryWithSteps): Model | undefined {
  const model =
    entry.trajectory.agent?.model ??
    entry.steps.find((step) => step.model)?.model;
  return model?.name
    ? {
        name: modelName(model.name),
        claude: model.name.startsWith("claude-"),
        ...(model.reasoning_effort !== undefined && {
          effort: EFFORTS[model.reasoning_effort] ?? model.reasoning_effort,
        }),
      }
    : undefined;
}

/** What a whole document cost (trajectoryTotals' rules), as the root trajectory's totals. */
export function totalsOf(document: TrajectoryDocument): Totals {
  const t = trajectoryTotals(document);
  return {
    ...(t.total_duration_ms !== undefined && {
      durationMs: t.total_duration_ms,
    }),
    ...(t.total_steps !== undefined && { steps: t.total_steps }),
    ...(t.total_input_tokens !== undefined && {
      inputTokens: t.total_input_tokens,
    }),
    ...(t.total_output_tokens !== undefined && {
      outputTokens: t.total_output_tokens,
    }),
    ...(t.total_cost_usd !== undefined && { costUsd: t.total_cost_usd }),
  };
}

/** A run's node without its children: the root trajectory, or a subagent with the call that started it. */
export function headerOf(
  entry: TrajectoryWithSteps,
  call?: string,
): TrajectoryNode | SubagentNode {
  const model = modelOf(entry);
  const facts = {
    id: entry.trajectory_id,
    ...(model && { model }),
    ...(entry.trajectory.status !== undefined && {
      status: entry.trajectory.status,
    }),
  };
  return call === undefined
    ? { type: "trajectory", ...facts, children: [] }
    : { type: "subagent", ...facts, call, children: [] };
}

export interface ToTreeOptions {
  /** Converts one step; a server passes its cache here. */
  step?: (
    step: Step,
    index: number,
    entry: TrajectoryWithSteps,
    context: TreeContext,
  ) => StepNode;
}

/**
 * A document as a tree: its run (trajectoryLineage's first root), each of
 * its steps, and each subagent after the step whose call started it. Its
 * code has no tokens until `highlight` adds them. Undefined for a document
 * with no trajectory.
 */
export function toTree(
  document: TrajectoryDocument,
  options: ToTreeOptions = {},
): TrajectoryNode | undefined {
  const context = treeContext(document);
  const convert = options.step ?? stepToTree;
  const root = context.lineage.roots[0];
  const fill = (
    node: TrajectoryNode | SubagentNode,
    entry: TrajectoryWithSteps,
  ) => {
    const steps =
      context.lineage.ownSteps.get(entry.trajectory_id) ?? entry.steps;
    steps.forEach((step, i) => {
      node.children.push(convert(step, i, entry, context));
      for (const action of step.actions ?? []) {
        for (const child of context.lineage.byAction.get(
          trajectoryActionKey(entry.trajectory_id, action.action_id),
        ) ?? []) {
          const sub = headerOf(child, action.action_id) as SubagentNode;
          fill(sub, child);
          node.children.push(sub);
        }
      }
    });
  };
  if (!root) return undefined;
  const tree = headerOf(root) as TrajectoryNode;
  tree.totals = totalsOf(document);
  fill(tree, root);
  return tree;
}
