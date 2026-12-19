import { fromMarkdown } from "mdast-util-from-markdown";
import { gfmFromMarkdown } from "mdast-util-gfm";
import { gfm } from "micromark-extension-gfm";
import { fold, type Part as CommandPart } from "cmdfold";
import {
  BAKEOFF_NAMESPACE,
  MESSAGE_NAMESPACE,
  atifActionFailed,
  atifActionKey,
  atifActionSummary,
  atifCwd,
  atifLineage,
  atifTime,
  atifTokenSides,
  atifTotals,
  formatCostUsd,
  type Action,
  type AtifLineage,
  type BakeoffCommand,
  type MessageVia,
  type AtifTrajectoriesDocument,
  type Step,
  type TrajectoryWithSteps,
} from "./atif";
import {
  ATAST_VERSION,
  atastTaskState,
  INLINE_DIFF_COLLAPSE_AT,
  INLINE_DIFF_PREVIEW_LINES,
  type AtastBinding,
  type AtastCall,
  type AtastCallBody,
  type AtastCode,
  type AtastDiff,
  type AtastHunk,
  type AtastInput,
  type AtastLabel,
  type AtastLine,
  type AtastMarkdown,
  type AtastMeta,
  type AtastNotice,
  type AtastPiece,
  type AtastResponseView,
  type AtastRoot,
  type AtastShell,
  type AtastStep,
  type AtastStepChild,
  type AtastTask,
  type AtastTerminal,
  type AtastTrajectory,
  type CallState,
  type MdastNode,
  type ToolKind,
} from "./atast";
import { formatDuration } from "../utils/duration";
import { formatTokenCount } from "../utils/tokens";
import {
  attachBefore,
  codeGuidesOf,
  commonIndent,
  indentOf,
  languageOf,
  piecesOf,
  writtenText,
  type Piece,
} from "./heredoc";
import { roleOfAll, statementsOf, statementState } from "./statements";

/** A background task's `<task-notification>`, as Claude Code writes one into the conversation. */
export interface TaskNotice {
  /** When the notification came (ms since the epoch), where the trace says. */
  at?: number;
  toolUseId?: string | undefined;
  status?: string | undefined;
  summary?: string | undefined;
  result?: string | undefined;
  usage?: string | undefined;
}

/** Context Claude Code adds to the conversation for the model, in `<system-reminder>`. */
export interface Reminder {
  reminder: string;
}

const str = (value: unknown) => (typeof value === "string" ? value : undefined);
const num = (value: unknown) => (typeof value === "number" ? value : undefined);
const capitalize = (word: string) => word[0]!.toUpperCase() + word.slice(1);
const countLines = (text: string) =>
  text === "" ? 0 : text.replace(/\n$/, "").split("\n").length;
const plural = (count: number, one: string, many = `${one}s`) =>
  `${count} ${count === 1 ? one : many}`;

// ---------------------------------------------------------------- markdown

/** Only absolute http(s) and mailto links: a run's text is someone else's words. */
const safeUrl = (url: string) =>
  /^(?:https?:|mailto:)/i.test(url.trim()) ? url : "";

const MICROMARK = [gfm({ singleTilde: false })];
const MDAST = [gfmFromMarkdown()];

/** mdast as the transcript draws it: no positions, references resolved, raw HTML out, unsafe URLs emptied, code trimmed. */
function tidyMdast(root: MdastNode): MdastNode {
  const definitions = new Map<string, { url: string; title?: string }>();
  const collect = (node: MdastNode) => {
    if (node.type === "definition") {
      const id = String(node["identifier"] ?? "").toLowerCase();
      if (!definitions.has(id))
        definitions.set(id, {
          url: String(node["url"] ?? ""),
          ...(typeof node["title"] === "string" && { title: node["title"] }),
        });
    }
    node.children?.forEach(collect);
  };
  collect(root);
  const walk = (node: MdastNode): MdastNode | undefined => {
    if (node.type === "html" || node.type === "definition") return undefined;
    const { position: _position, ...rest } = node as MdastNode & {
      position?: unknown;
    };
    let out: MdastNode = rest;
    if (node.type === "linkReference" || node.type === "imageReference") {
      const def = definitions.get(
        String(node["identifier"] ?? "").toLowerCase(),
      );
      out =
        node.type === "linkReference"
          ? {
              type: "link",
              url: def?.url ?? "",
              ...(def?.title !== undefined && { title: def.title }),
              children: node.children ?? [],
            }
          : { type: "image", url: def?.url ?? "", alt: node["alt"] ?? "" };
    }
    if (out.type === "link" || out.type === "image") {
      out = { ...out, url: safeUrl(String(out["url"] ?? "")) };
    }
    if (out.type === "code") {
      const lang = /^([\w+#.-]+)/.exec(String(node["lang"] ?? ""))?.[1];
      out = {
        type: "code",
        lang: lang ?? "text",
        value: String(node.value ?? "").trim(),
      };
    }
    if (out.children) {
      out.children = out.children
        .map(walk)
        .filter((child): child is MdastNode => child !== undefined);
    }
    return out;
  };
  return walk(root)!;
}

/** Markdown as an atast `markdown` node over its mdast. */
export function markdownOf(text: string): AtastMarkdown {
  const root = fromMarkdown(text, {
    extensions: MICROMARK,
    mdastExtensions: MDAST,
  }) as unknown as MdastNode;
  return {
    type: "markdown",
    data: { lines: countLines(text), chars: text.length },
    children: [tidyMdast(root)],
  };
}

const codeOf = (value: string, lang: string): AtastCode => ({
  type: "code",
  lang,
  value: value.trim(),
});

// ---------------------------------------------------------------- ATIF reading

const said = (step: Step) =>
  (step.content ?? [])
    .map((part) =>
      part.action_id === undefined && (part.type ?? "text") === "text"
        ? (part.text ?? "")
        : "",
    )
    .join("")
    .trim();

function viaOf(step: Step): MessageVia | undefined {
  const via = step.extensions?.[MESSAGE_NAMESPACE]?.["via"] as
    | Partial<MessageVia>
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

/** A finished subagent's own words, without the ids and usage its harness adds after them. */
const resultOf = (output: string) =>
  output
    .replace(/<usage>[\s\S]*?<\/usage>/g, "")
    .replace(/^agentId:.*$/gm, "")
    .trim();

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
  if (atifActionFailed(action) || result?.["success"] === false) {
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

const stateOf = (action: Action): CallState =>
  atifActionFailed(action)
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

interface DiffLine {
  kind: "context" | "add" | "del";
  text: string;
}

/** Line-level LCS diff of two files for inline heredoc overwrites. */
function diffLinesOf(before: string, after: string): DiffLine[] {
  const a = before === "" ? [] : before.replace(/\n$/, "").split("\n");
  const b = after === "" ? [] : after.replace(/\n$/, "").split("\n");
  const m = a.length;
  const n = b.length;
  if (m * n > 250_000) {
    return [
      ...a.map((text): DiffLine => ({ kind: "del", text })),
      ...b.map((text): DiffLine => ({ kind: "add", text })),
    ];
  }
  const dp: number[][] = Array.from({ length: m + 1 }, () =>
    new Array<number>(n + 1).fill(0),
  );
  for (let i = m - 1; i >= 0; i--) {
    for (let j = n - 1; j >= 0; j--) {
      dp[i]![j] =
        a[i] === b[j]
          ? dp[i + 1]![j + 1]! + 1
          : Math.max(dp[i + 1]![j]!, dp[i]![j + 1]!);
    }
  }
  const out: DiffLine[] = [];
  let i = 0;
  let j = 0;
  while (i < m && j < n) {
    if (a[i] === b[j]) {
      out.push({ kind: "context", text: a[i]! });
      i++;
      j++;
    } else if (dp[i + 1]![j]! >= dp[i]![j + 1]!) {
      out.push({ kind: "del", text: a[i]! });
      i++;
    } else {
      out.push({ kind: "add", text: b[j]! });
      j++;
    }
  }
  while (i < m) out.push({ kind: "del", text: a[i++]! });
  while (j < n) out.push({ kind: "add", text: b[j++]! });
  return out;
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

interface Label {
  verb: string;
  subject?: string | undefined;
  mono?: boolean;
  /** The subject is one path, spaces and all. */
  path?: boolean;
  meta?: AtastMeta[] | undefined;
}

function labelOf(
  action: Action,
  cwd: string | undefined,
  agents: ReadonlyMap<string, string>,
): Label {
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
      const [, server = str(args["server"]), tool = action.name] =
        /^mcp__(.+?)__(.+)$/.exec(action.name ?? "") ?? [];
      const summary = atifActionSummary(action);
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
      const summary = atifActionSummary(action);
      return {
        verb: action.name ?? "Tool",
        subject: relative(summary, cwd)?.split("\n", 1)[0],
      };
    }
  }
}

// ---------------------------------------------------------------- system text

const NOTICE = /<(task-notification|system-reminder)>([\s\S]*?)<\/\1>/g;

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

/** A system message as its text, task notifications and reminders, in the order they came. */
export function segmentsOf(text: string): (TaskNotice | Reminder | string)[] {
  const segments: (TaskNotice | Reminder | string)[] = [];
  let from = 0;
  for (const match of text.matchAll(NOTICE)) {
    const before = text.slice(from, match.index).trim();
    if (before) segments.push(before);
    const xml = match[2]!;
    if (match[1] === "system-reminder") {
      segments.push({ reminder: xml.trim() });
      from = match.index + match[0].length;
      continue;
    }
    segments.push({
      toolUseId: tagOf(xml, "tool-use-id"),
      status: tagOf(xml, "status"),
      summary: tagOf(xml, "summary"),
      result: tagOf(xml, "result"),
      usage: tagOf(xml, "usage"),
    });
    from = match.index + match[0].length;
  }
  const after = text.slice(from).trim();
  if (after) segments.push(after);
  return segments;
}

/** A notification's `<usage>` (its tokens, tool uses and duration, as tags or `name: value` lines) in a few words. */
function usageLine(usage: string): string {
  // Claude Code writes each figure as a tag (`<tool_uses>6</tool_uses>`); some writers as `name: value` lines.
  const facts = new Map<string, number>();
  for (const m of usage.matchAll(/<([\w-]+)>\s*(\d+)\s*<\/\1>/g))
    facts.set(m[1]!, Number(m[2]));
  for (const m of usage.matchAll(/^\s*([\w-]+)\s*:\s*(\d+)\s*$/gm))
    facts.set(m[1]!, Number(m[2]));
  const tokens = facts.get("total_tokens") ?? facts.get("subagent_tokens");
  const tools = facts.get("tool_uses");
  const ms = facts.get("duration_ms");
  const line = [
    ms === undefined ? undefined : formatDuration(ms),
    tokens === undefined ? undefined : `${formatTokenCount(tokens)} tokens`,
    tools === undefined ? undefined : plural(tools, "tool use"),
  ].filter((fact) => fact !== undefined);
  return line.length ? line.join(" · ") : usage.replace(/\s*\n\s*/g, " · ");
}

function noticeOf(notice: TaskNotice): AtastNotice {
  const usage = notice.usage
    ? /<duration_ms>\s*(\d+)|duration_ms\s*:\s*(\d+)/.exec(notice.usage)
    : null;
  return {
    ...(notice.at !== undefined && { at: notice.at }),
    ...(notice.status !== undefined && { status: notice.status }),
    ...(notice.summary !== undefined && { summary: notice.summary }),
    ...(usage && { ms: Number(usage[1] ?? usage[2]) }),
    ...(notice.usage && { usage: usageLine(notice.usage) }),
    ...(notice.result && { result: markdownOf(notice.result) }),
  };
}

// ---------------------------------------------------------------- the document's context

/**
 * What a step's rows need from the rest of the document: the agents the run
 * started, the calls a notification can point back at, the skills' loads,
 * and what later steps say of earlier calls (their bindings).
 * Cheap: no markdown, folding or highlighting.
 */
export interface AtastContext {
  lineage: AtifLineage;
  agents: Map<string, string>;
  /** Each call of the shown run and its subagents, with the calls (outermost first) that hold it. */
  calls: Map<string, string[]>;
  /** Each skill call's description, and the step that carried its instructions (drawn with the call instead). */
  skills: Map<string, { description?: string; instructions?: string }>;
  hidden: Map<Step, string>;
  notices: Map<string, TaskNotice[]>;
  started: Map<string, number>;
}

export function atastContext(document: AtifTrajectoriesDocument): AtastContext {
  const lineage = atifLineage(document);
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
        const at = atifTime(action.start_time ?? step.start_time);
        if (at !== undefined) started.set(action.action_id, at);
        const kind = kindOf(action);
        if (kind === "task") {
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
        const at = atifTime(step.start_time);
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
          .get(atifActionKey(entry.trajectory_id, action.action_id))
          ?.forEach((child) => walk(child, [...outer, action.action_id]));
      }
    }
  };
  if (lineage.roots[0]) walk(lineage.roots[0], []);
  return { lineage, agents, calls, skills, hidden, notices, started };
}

// ---------------------------------------------------------------- shell commands

const recordedCommands = (action: Action) => {
  const commands = action.extensions?.[BAKEOFF_NAMESPACE]?.["commands"];
  return Array.isArray(commands) ? (commands as BakeoffCommand[]) : undefined;
};

/**
 * One line's indent guide at `column`, and whether a run starts or ends
 * there. `wraps`: the guide of the run nested under this line, drawn beside
 * its soft-wrapped rows only, so a pipeline's line runs unbroken from its
 * first command's wrapped rows through its last command.
 */
interface Guide {
  column: number;
  wraps?: true;
}

/**
 * VS Code's indent guides over a whole command: at each indent column (every
 * 2), a line through each run of lines nested deeper than it, the blank lines
 * inside a run included.
 */
function guidesOf(pieces: Piece[], total: number): Guide[][] {
  const indents: (number | undefined)[] = Array.from({ length: total });
  for (const piece of pieces) {
    piece.text.split("\n").forEach((line, i) => {
      // A heredoc's or inline script's body, and the line that closes it, belong to their command: its guides run
      // through them, and none start from their own indentation (the body draws its own).
      if (piece.body || piece.under !== undefined)
        indents[piece.from + i] = piece.under ?? 0;
      else if (line.trim() !== "")
        indents[piece.from + i] = piece.shift + indentOf(line);
    });
  }
  const guides: Guide[][] = indents.map(() => []);
  const deepest = Math.max(0, ...indents.map((indent) => indent ?? 0));
  for (let column = 0; column < deepest; column += 2) {
    let start = -1;
    let end = -1;
    const flush = () => {
      for (let i = start; start >= 0 && i <= end; i++) {
        guides[i]!.push({ column });
      }
      let head = start - 1;
      while (head >= 0 && indents[head] === undefined) head--;
      if (start >= 0 && head >= 0 && indents[head] === column) {
        guides[head]!.push({ column, wraps: true });
      }
      start = end = -1;
    };
    indents.forEach((indent, i) => {
      if (indent === undefined) return;
      if (indent > column) {
        if (start < 0) start = i;
        end = i;
      } else {
        flush();
      }
    });
    flush();
  }
  return guides;
}

const guide = (column: number, wraps?: boolean): [number, 1?] =>
  wraps ? [column, 1] : [column];

/** A diff's lines as drawn from `indent`, with the command's guides and the code's own. */
function diffLines(
  diff: DiffLine[],
  indent: number,
  outerGuides: number[] = [],
  cut = 0,
): AtastLine[] {
  const texts = diff.map((d) => d.text);
  const inner = codeGuidesOf(texts);
  // codeGuidesOf counts its columns from the lines' shared indentation; the cut takes that much away, or none of it.
  const shared = indent - cut + commonIndent(texts);
  return texts.map((text, i) => {
    const hang = indentOf(text) + 4;
    return [
      Math.max(0, indent + hang - cut),
      hang,
      [
        ...outerGuides.map((g) => guide(g)),
        ...(inner[i] ?? []).map((column) => guide(shared + column)),
      ],
    ];
  });
}

const KIND_MARK = { context: " ", add: "+", del: "-" } as const;

/** Each piece of a command as drawn: its lines' columns and guides, a body's block, a heredoc overwrite's diff. */
function pieceOf(piece: Piece, guides: Guide[][]): AtastPiece {
  const outerCol = piece.body ? Math.max(0, piece.shift - 2) : 0;
  /** How far in a body's block draws its lines: its command's indentation and the block's padding. */
  const inBlock = piece.body || piece.quote ? (piece.under ?? 0) + 2 : 0;
  const count = piece.text.split("\n").length;
  const block =
    piece.body || piece.quote !== undefined
      ? { block: { at: outerCol + (piece.under ?? 0), body: !!piece.body } }
      : {};
  const highlight = {
    ...(piece.parts?.length && { parts: piece.parts }),
    ...(piece.quote !== undefined && { quote: piece.quote }),
    ...(piece.opens && { opens: piece.opens }),
    ...(piece.closes && { closes: true }),
  };
  if (piece.before !== undefined) {
    const diff = diffLinesOf(piece.before, writtenText(piece));
    const texts = diff.map((d) => d.text);
    const cut = piece.body ? commonIndent(texts) : 0;
    const outerGuides = (guides[piece.from] ?? [])
      .filter((g) => !g.wraps)
      .map((g) => g.column - outerCol - inBlock);
    // Two columns for the diff's green and red guide, left of the body's own.
    return {
      type: "piece",
      lang: piece.language,
      value: texts.join("\n"),
      data: {
        from: piece.from,
        count,
        ...block,
        kinds: diff.map((d) => KIND_MARK[d.kind]).join(""),
        lines: diffLines(diff, piece.shift - outerCol + 2, outerGuides, cut),
      },
    };
  }
  const lines = piece.text.split("\n");
  const cut = piece.body ? commonIndent(lines) : 0;
  const inner = piece.body ? codeGuidesOf(lines) : [];
  const baseIndent = piece.body
    ? piece.shift - outerCol
    : piece.shift + (piece.quote ? 0 : (piece.under ?? 0));
  return {
    type: "piece",
    lang: piece.language,
    value: piece.text,
    data: {
      from: piece.from,
      count,
      ...block,
      ...highlight,
      lines: lines.map((line, i) => {
        const hang = indentOf(line) + 4;
        // A body's lines start `cut` columns left, into its block's padding: its common indentation, drawn away
        // but kept in the text.
        return [
          Math.max(0, baseIndent + hang - cut),
          hang,
          [
            ...(guides[piece.from + i] ?? []).map((g) =>
              guide(g.column - outerCol - inBlock, g.wraps),
            ),
            // The code's own indent guides, one at each indent step.
            ...(inner[i] ?? []).map((column) => guide(baseIndent + column)),
          ],
        ];
      }),
    },
  } as AtastPiece;
}

/** What a highlighter needs of a piece beyond its text, kept on it until spans replace it. */
export interface PieceHighlight {
  parts?: CommandPart[];
  quote?: number;
  opens?: { at: number; length: number }[];
  closes?: true;
}

function terminalOf(
  command: string,
  data: Omit<AtastTerminal["data"], "spans">,
): AtastTerminal {
  return {
    type: "terminal",
    value: fold(command.replace(/\n$/, "")).text.trim(),
    data,
  };
}

function shellOf(
  action: Action,
  command: string,
): { shell: AtastShell; terminals: AtastTerminal[] } {
  const recorded = recordedCommands(action);
  const folded = fold(command);
  const lines = folded.text.split("\n");
  const rawPieces = piecesOf(folded.text, folded.parts);
  // An empty record (`commands: []`) says nothing of what ran: read it as no record.
  const statements = recorded?.length
    ? statementsOf(lines, rawPieces, recorded, folded.commands)
    : undefined;
  const pieces = attachBefore(rawPieces, statements);
  // No record of what ran (a Claude Code trace): the statements as the command reads, a quoted multi-line
  // argument or heredoc kept in its command.
  const shapes = statements?.length
    ? statements
    : statementsOf(lines, rawPieces, [], folded.commands);
  const rowRole = roleOfAll(shapes.map((s) => s.role));
  const readLines = new Map<number, number>();
  statements?.forEach((s, idx) => {
    if (s.ran !== "skipped" && s.role === "read") {
      for (let g = s.line; g <= s.endLine; g++) readLines.set(g, idx);
    }
  });
  // Without a record, each read statement dims, unless every one is a read and the whole row dims.
  if (!statements && rowRole !== "read") {
    shapes.forEach((s, idx) => {
      if (s.role === "read") {
        for (let g = s.line; g <= s.endLine; g++) readLines.set(g, idx);
      }
    });
  }
  // A loop, if or group whose dimmed commands are all it runs dims its `done`, `fi` and `)` with them.
  for (const opener of folded.commands) {
    const idx = shapes.findIndex((s) => s.line === opener.line);
    if (idx < 0 || readLines.get(opener.line) !== idx) continue;
    for (const line of opener.quiet) readLines.set(line, idx);
  }
  const guides = guidesOf(pieces, lines.length);
  const description = argOf(action, "description", "toolSummary");
  const shell: AtastShell = {
    type: "shell",
    value: command,
    data: {
      ...(description !== undefined && { description }),
      role: rowRole,
      ...(statements && {
        statements: statements.map((s) => ({
          line: s.line,
          start: s.start,
          endLine: s.endLine,
          end: s.end,
          state: statementState(s),
          ...(s.ran !== "skipped" &&
            s.ran.exit_code === undefined && { noExit: true as const }),
        })),
      }),
      quiet: [...readLines],
      skipped:
        statements?.filter((s) => s.ran === "skipped").map((s) => s.line) ?? [],
    },
    children: pieces.map((piece) => pieceOf(piece, guides)),
  };
  const whole = terminalOf(command, {
    ...(outputOf(action) && { stdout: outputOf(action) }),
    ...(action.error?.message !== undefined && {
      stderr: action.error.message,
    }),
    ...(action.canonical?.shell_command?.exit_code !== undefined && {
      exit: action.canonical.shell_command.exit_code,
    }),
    truncated: false,
  });
  // The command as it folds is its pieces' text, unless a heredoc overwrite draws a diff: then sent apart.
  if (whole.value === shell.children.map((piece) => piece.value).join("\n"))
    whole.data.shell = true;
  const terminals = [
    whole,
    ...(statements ?? []).map((s) => {
      if (s.ran === "skipped") return terminalOf("", { truncated: false });
      const ran = s.ran;
      const split = ran.stdout !== undefined || ran.stderr !== undefined;
      const stdout = split ? ran.stdout : ran.output;
      return terminalOf(ran.text, {
        text: ran.text,
        ...(stdout !== undefined && { stdout }),
        ...(split && ran.stderr !== undefined && { stderr: ran.stderr }),
        ...(ran.exit_code !== undefined && { exit: ran.exit_code }),
        truncated: ran.truncated === true,
        ...(ran.discarded && { discarded: ran.discarded }),
        ...(ran.redirects && {
          redirects: ran.redirects.map(({ before: _before, ...r }) => r),
        }),
        ...(s.pipedTo !== undefined && { pipedTo: s.pipedTo }),
      });
    }),
  ];
  return { shell, terminals };
}

// ---------------------------------------------------------------- calls

/** Argument types shown as label: value rows; any other (an object, a list) keeps the input as JSON. */
const FLAT = new Set(["string", "number", "boolean"]);

function inputOf(action: Action, kind: ToolKind): AtastInput | undefined {
  const args = action.arguments ?? {};
  if (kind === "edit") {
    const diff = diffOf(action);
    if (diff) return { change: codeOf(diff, "diff") };
  }
  const content = argOf(action, "content", "Content");
  if (kind === "write" && content !== undefined) {
    return { content: codeOf(content, languageOf(filePathOf(action))) };
  }
  const prompt =
    argOf(action, "prompt", "Prompt", "message") ??
    action.canonical?.subagent?.prompt;
  if ((kind === "task" || kind === "timer") && prompt !== undefined) {
    const description =
      str(args["description"]) ?? action.canonical?.subagent?.agent_name;
    return {
      prompt: markdownOf(prompt),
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

function viewOf(
  action: Action,
  kind: ToolKind,
  context: AtastContext,
  terminals: AtastTerminal[] | undefined,
): AtastResponseView {
  if (terminals) return { kind: "terminal", terminals };
  const args = action.arguments ?? {};
  const output = outputOf(action);
  if (isSendMessage(action)) {
    const to = recipientOf(action, context.agents);
    const summary = str(args["summary"]);
    const message = args["message"] ?? args["content"];
    return {
      kind: "message",
      ...(to !== undefined && { to }),
      broadcast: str(args["type"]) === "broadcast",
      ...(summary && { summary }),
      ...(typeof message === "string"
        ? { message: markdownOf(message) }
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
      kind: "skill",
      name: skillNameOf(action) ?? "Skill",
      ...(load?.description && { description: load.description }),
      ...(skillArgs && { args: skillArgs }),
      ...(atifActionFailed(action) && {
        failure: action.error?.message ?? output,
      }),
      output,
    };
  }
  if (kind === "task") return { kind: "task" };
  const input = inputOf(action, kind);
  return {
    kind: "generic",
    ...(input && { input }),
    output: output && kind === "agents" ? agentsOutputOf(output) : output,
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

/** A call as its row and popover draw it. */
export function callOf(
  action: Action,
  entry: TrajectoryWithSteps,
  context: AtastContext,
): AtastCall {
  const cwd = atifCwd(entry);
  const kind = kindOf(action);
  const command = shellCommandOf(action);
  const failed = atifActionFailed(action);
  const output = outputOf(action);
  const label = labelOf(action, cwd, context.agents);
  const children = (
    context.lineage.byAction.get(
      atifActionKey(entry.trajectory_id, action.action_id),
    ) ?? []
  ).map((child) => child.trajectory_id);
  const body: AtastCallBody[] = [];
  let terminals: AtastTerminal[] | undefined;
  if (command !== undefined) {
    const shell = shellOf(action, command);
    body.push(shell.shell);
    terminals = shell.terminals;
  } else {
    const todos = kind === "todo" ? todosOf(action) : [];
    if (todos.length)
      body.push({
        type: "todos",
        children: todos.map((todo) => ({
          type: "todo",
          status: todo.status,
          value: todo.content,
        })),
      });
    const message = isSendMessage(action)
      ? (str(action.arguments?.["message"]) ??
        str(action.arguments?.["content"]))
      : undefined;
    if (message !== undefined) body.push(markdownOf(message));
    const hunks = failed ? [] : inlineDiffHunksOf(action, kind);
    if (hunks.length) {
      body.push({
        type: "diff",
        lang: languageOf(filePathOf(action)),
        children: hunks.map((lines, h): AtastHunk => {
          // The hunk a long diff's preview cuts: its first lines' guides, read from those lines alone.
          const before = hunks
            .slice(0, h)
            .reduce((n, hunk) => n + hunk.length, 0);
          const total = hunks.reduce((n, hunk) => n + hunk.length, 0);
          const cut = INLINE_DIFF_PREVIEW_LINES - before;
          return {
            type: "hunk",
            value: lines.map((line) => line.text).join("\n"),
            data: {
              kinds: lines.map((line) => KIND_MARK[line.kind]).join(""),
              lines: diffLines(lines, 2),
              ...(total > INLINE_DIFF_COLLAPSE_AT &&
                cut > 0 &&
                cut < lines.length && {
                  preview: diffLines(lines.slice(0, cut), 2),
                }),
            },
          };
        }),
      } satisfies AtastDiff);
    }
  }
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
  const binding = bindingOf(action, kind, entry, context);
  let task: AtastTask | undefined;
  if (kind === "task") {
    const args = action.arguments ?? {};
    const title =
      str(args["description"]) ?? action.canonical?.subagent?.agent_name;
    const brief =
      argOf(action, "prompt", "Prompt", "message") ??
      action.canonical?.subagent?.prompt;
    const background = isBackground(action);
    const since = context.started.get(action.action_id);
    const end = atifTime(action.end_time);
    task = {
      ...(since !== undefined && { since }),
      ...(end !== undefined && { end }),
      background,
      output: !!output,
      failed,
      ...(title && { title }),
      ...(brief !== undefined && { brief: markdownOf(brief) }),
      ...(!background && output && { result: markdownOf(resultOf(output)) }),
      ...(failed && { failure: action.error?.message ?? output }),
    };
  }
  const labelNode: AtastLabel =
    command !== undefined
      ? { type: "label", verb: label.verb, data: {} }
      : {
          type: "label",
          verb: label.verb,
          data: {
            ...(label.subject && { subject: label.subject }),
            ...(label.mono && { mono: true }),
            ...(label.path && { whole: true }),
            ...(label.meta?.length && { meta: label.meta }),
          },
        };
  return {
    type: "call",
    kind,
    name: action.name ?? "",
    data: {
      id: action.action_id,
      status: stateOf(action),
      failed,
      read: READS.has(kind),
      ...(error && { error }),
      ...(fallback && (fallback.tool || fallback.output) && { fallback }),
      ...(children.length && { trajectories: children }),
      ...(task && { task }),
      ...(binding && { binding }),
    },
    children: [
      labelNode,
      ...body,
      {
        type: "response",
        data: { view: viewOf(action, kind, context, terminals) },
      },
    ],
  };
}

// ---------------------------------------------------------------- steps and trajectories

/**
 * A step as its rows draw it. `index` is its place among its trajectory's
 * steps; `original` is the step as `context`'s document holds it, when `step`
 * is a copy (a server's, with its long outputs cut).
 */
export function fromAtifStep(
  step: Step,
  index: number,
  entry: TrajectoryWithSteps,
  context: AtastContext,
  original: Step = step,
): AtastStep {
  const key = step.step_id === undefined ? `#${index}` : `${step.step_id}`;
  const hiddenBy = context.hidden.get(original);
  const data: AtastStep["data"] = {
    key,
    source: step.source ?? "",
    ...(Number.isInteger(step.step_id) && { stepId: step.step_id! }),
    ...(hiddenBy !== undefined && { hiddenBy }),
  };
  const children: AtastStepChild[] = [];
  if (step.source === "user") {
    const text = said(step);
    const via = viaOf(step);
    if (text) {
      children.push(
        via
          ? { type: "message", data: { via }, children: [markdownOf(text)] }
          : { type: "prompt", children: [markdownOf(text)] },
      );
    }
  } else if (step.source === "system") {
    const text = said(step);
    for (const segment of text ? segmentsOf(text) : []) {
      if (typeof segment === "string") {
        const tag = /^\s*<([A-Za-z][\w:-]*)/.exec(segment)?.[1];
        children.push({
          type: "systemText",
          value: segment,
          data: tag ? { tag } : {},
        });
      } else if ("reminder" in segment) {
        children.push({ type: "reminder", value: segment.reminder });
      } else {
        const status = segment.status?.toLowerCase();
        const linked =
          segment.toolUseId === undefined
            ? undefined
            : context.calls.get(segment.toolUseId);
        const notice = noticeOf(segment);
        children.push({
          type: "taskNotice",
          data: {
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
          },
        });
      }
    }
  } else if (step.source === "agent") {
    const actions = new Map(
      (step.actions ?? []).map((action) => [action.action_id, action]),
    );
    for (const part of step.content ?? []) {
      const action =
        part.action_id === undefined ? undefined : actions.get(part.action_id);
      if (action) {
        children.push(callOf(action, entry, context));
        actions.delete(action.action_id);
      } else if (
        part.action_id === undefined &&
        (part.type ?? "text") === "text" &&
        part.text?.trim()
      ) {
        children.push({
          type: "text",
          children: [markdownOf(part.text.trim())],
        });
      } else if (part.reasoning?.text?.trim()) {
        children.push({ type: "thought", value: part.reasoning.text.trim() });
      }
    }
    for (const action of actions.values())
      children.push(callOf(action, entry, context));
  }
  return { type: "step", data, children };
}

/** What later steps say of a call, as the text it is made of: when this changes, so does the call's binding. */
export function bindingKeyOf(
  action: Action,
  entry: TrajectoryWithSteps,
  context: AtastContext,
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

/** What later steps say of a call: a task's notifications and latest words, a skill's instructions. */
function bindingOf(
  action: Action,
  kind: ToolKind,
  entry: TrajectoryWithSteps,
  context: AtastContext,
): AtastBinding | undefined {
  const binding: AtastBinding = {};
  const notices = context.notices.get(action.action_id);
  if (notices?.length) binding.notices = notices.map(noticeOf);
  const instructions = context.skills.get(action.action_id)?.instructions;
  if (instructions !== undefined && kind === "skill")
    binding.instructions = markdownOf(instructions);
  if (kind === "task") {
    const progress = progressOf(action, entry, context, binding.notices);
    if (progress) binding.progress = markdownOf(progress);
  }
  return Object.keys(binding).length ? binding : undefined;
}

/** While a subagent runs, the last thing it said, from its own steps when the trace holds them. */
function progressOf(
  action: Action,
  entry: TrajectoryWithSteps,
  context: AtastContext,
  notices: AtastNotice[] | undefined,
): string | undefined {
  const since = context.started.get(action.action_id);
  const end = atifTime(action.end_time);
  const output = outputOf(action);
  const state = atastTaskState(
    {
      ...(since !== undefined && { since }),
      ...(end !== undefined && { end }),
      background: isBackground(action),
      output: !!output,
      failed: atifActionFailed(action),
    },
    notices?.at(-1),
  );
  if (state.state !== "running") return undefined;
  const children =
    context.lineage.byAction.get(
      atifActionKey(entry.trajectory_id, action.action_id),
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

/** A trajectory's header: everything but its steps. `document` gives the run's totals (atifTotals' rules). */
export function trajectoryOf(
  entry: TrajectoryWithSteps,
  context: AtastContext,
  document: AtifTrajectoriesDocument,
): AtastTrajectory {
  const model =
    entry.trajectory.agent?.model ??
    entry.steps.find((step) => step.model)?.model;
  const isRoot = context.lineage.roots[0] === entry;
  const totals = isRoot ? atifTotals(document) : undefined;
  const line = totals
    ? [
        totals.total_duration_ms === undefined
          ? undefined
          : `Worked for ${formatDuration(totals.total_duration_ms)}`,
        totals.total_steps === undefined
          ? undefined
          : `${totals.total_steps} ${totals.total_steps === 1 ? "step" : "steps"}`,
        atifTokenSides(totals.total_input_tokens, totals.total_output_tokens),
        totals.total_cost_usd === undefined
          ? undefined
          : formatCostUsd(totals.total_cost_usd),
      ].filter((fact) => fact !== undefined)
    : [];
  return {
    type: "trajectory",
    data: {
      id: entry.trajectory_id,
      ...(model?.name && {
        model: {
          name: modelName(model.name),
          claude: model.name.startsWith("claude-"),
          ...(model.reasoning_effort !== undefined && {
            effort: EFFORTS[model.reasoning_effort] ?? model.reasoning_effort,
          }),
        },
      }),
      ...(entry.trajectory.status !== undefined && {
        status: entry.trajectory.status,
      }),
      totals: line,
    },
    children: [],
  };
}

/**
 * An ATIF document as atast: its run's trajectory first (atifLineage's first
 * root), then every other one, which calls open by id. Its code has no spans
 * until highlightAtast (highlight.ts) adds them.
 */
export function fromAtif(document: AtifTrajectoriesDocument): AtastRoot {
  const context = atastContext(document);
  const root = context.lineage.roots[0];
  const ordered = root
    ? [root, ...document.trajectories.filter((entry) => entry !== root)]
    : [];
  return {
    type: "root",
    data: { version: ATAST_VERSION },
    children: ordered.map((entry) => {
      const node = trajectoryOf(entry, context, document);
      const steps =
        context.lineage.ownSteps.get(entry.trajectory_id) ?? entry.steps;
      node.children = steps.map((step, i) =>
        fromAtifStep(step, i, entry, context),
      );
      return node;
    }),
  };
}
