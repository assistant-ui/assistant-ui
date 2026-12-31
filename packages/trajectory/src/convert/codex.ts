// Codex's (OpenAI's codex CLI's) threads to trajectories, a line at a time.
//
// Where Codex keeps a thread, relative to its home ($CODEX_HOME, else ~/.codex; harness-launcher gives each account one
// of its own):
//
//   sessions/<yyyy>/<mm>/<dd>/rollout-<time>-<thread id>.jsonl   the thread's rollout: what this reads
//   archived_sessions/rollout-<time>-<thread id>.jsonl           an archived one
//
// Codex only appends to a rollout. A line: { timestamp, type, payload }. By type and the payload's type:
//
//   session_meta                     the thread: its id, cwd, cli_version, git
//   turn_context                     the model (and effort) and cwd the next model calls run with
//   response_item message            a user step (role user; the context Codex writes as the user, such as
//                                    <environment_context> and AGENTS.md, and role developer, a system step), or the
//                                    model's text (role assistant) on its agent step
//   response_item reasoning          the model's reasoning summary, on its agent step
//   response_item function_call, custom_tool_call, local_shell_call, web_search_call
//                                    an action on the agent step (shell calls with a shell_command canonical)
//   response_item *_output           the output and end of the action with that call_id
//   event_msg item_completed         what a script (the custom_tool_call `exec`, which newer Codex runs its tools from)
//                                    ran: the command, patch or MCP call, shown in the script's place (addCall)
//   token_usage_record               the model a model call ran with, where no turn_context said it
//   event_msg task_started, turn_started   a turn's start
//   event_msg token_count            ends a model call: its step's metrics (last_token_usage; input counts the cached).
//                                    Newer Codex writes the outputs of the call's tools before it
//   event_msg task_complete, turn_aborted   the turn's end: its last agent step completed, or cancelled
//   event_msg error, or a task_complete with an `error`   a system step with the error; the latter ends the turn failed
//   compacted                        a system step with the compaction's summary
//
// One model call (everything the model wrote until its token_count, a tool's output or the next user message) is one
// agent step, as Harbor's Codex converter groups it (harbor-framework/harbor, Apache-2.0,
// src/harbor/agents/installed/codex.py at 209364f1), whose reading of a tool output (a JSON { output, metadata } or
// content items) this follows. A sub-agent's thread is a rollout of its own; this reads one thread.
import type {
  Action,
  TrajectoryDocument,
  CanonicalAction,
  OutputContentPart,
  Step,
  TrajectoryStatus,
  TrajectoryWithSteps,
} from "../types.ts";
import { launcherSteps, stepFields } from "./claude-code-channels.ts";
import { isObj, jsonPart, num, parseObj, str, type Json } from "./json.ts";
import { head } from "./message.ts";
import { withoutTag } from "../tree/scan.ts";
import {
  NAMESPACE,
  finish,
  foldText,
  interrupted,
  oneLogDocument,
  type FileRole,
  type LogFold,
} from "./shared.ts";

const CONVERTER = "codex@1";
const ROLLOUT =
  /^rollout-.+-([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})\.jsonl$/i;

/** A rollout by its path in a Codex home: the thread it is. */
function roleOf(path: string): FileRole | undefined {
  const parts = path.split("/");
  if (parts.some((p) => !p || p === "." || p === "..")) return undefined;
  const dated =
    parts[0] === "sessions" &&
    parts.length === 5 &&
    parts.slice(1, 4).every((p) => /^\d+$/.test(p));
  const archived = parts[0] === "archived_sessions" && parts.length === 2;
  const m = dated || archived ? ROLLOUT.exec(parts[parts.length - 1]!) : null;
  return m
    ? { session: m[1]!.toLowerCase(), role: "main", log: true }
    : undefined;
}

const TAGS = ["environment_context", "user_instructions", "turn_aborted"];

/** Text that is, whole, where Codex is, its instructions, or that it was stopped. */
function isContext(text: string): boolean {
  const said = text.trim();
  // Codex heads a folder's instructions with a line that names it.
  const block = said.startsWith("# AGENTS.md instructions")
    ? said.slice(said.indexOf("\n") + 1)
    : said;
  const tags = block === said ? TAGS : ["INSTRUCTIONS"];
  return block !== "" && !tags.reduce(withoutTag, block).trim();
}

/** The error a turn ended in, which Codex writes on the turn's end. */
export const turnError = ({ error }: Json) =>
  isObj(error)
    ? {
        message: head(
          str(error.message)?.trim() || "Something went wrong",
          2000,
        ),
      }
    : undefined;

/** What Codex tells the model beside a message: a developer's message, or one of nothing but its own context. */
export const isForModel = ({ role, content }: Json) => {
  const parts: unknown[] = Array.isArray(content)
    ? content
    : [{ text: content }];
  const isBlank = (part: unknown) =>
    isObj(part) && str(part.text)?.trim() === "";
  const said = parts.filter((part) => !isBlank(part));
  return (
    role === "developer" ||
    (said.length > 0 &&
      said.every((part) => isObj(part) && isContext(str(part.text) ?? "")))
  );
};

/** What another agent of the thread's tree wrote to this one: the words of its record, without what is sealed. */
export const agentWords = (content: unknown): string =>
  partsOf(content)
    .flatMap((part) => (part.type === "text" && part.text ? [part.text] : []))
    .join("\n");

/** The words of a message that is one text and nothing else. */
const saidIn = (content: unknown): string => {
  const [one, ...more] = partsOf(content);
  return one?.type === "text" && !more.length ? (one.text ?? "") : "";
};

/** A message's content items as parts: text, and images by their URL. */
function partsOf(content: unknown): OutputContentPart[] {
  if (typeof content === "string")
    return content ? [{ type: "text", text: content }] : [];
  if (!Array.isArray(content)) return [];
  const out: OutputContentPart[] = [];
  for (const c of content) {
    if (!isObj(c)) continue;
    if (typeof c.text === "string") out.push({ type: "text", text: c.text });
    else if (c.type === "input_image" && str(c.image_url))
      out.push({
        type: "image",
        source: {
          media_type: /^data:([^;,]+)/.exec(c.image_url)?.[1] ?? "image/png",
          uri: c.image_url,
        },
      });
    else if (c.type === "image" && str(c.data) && str(c.mimeType))
      out.push({
        type: "image",
        source: {
          media_type: c.mimeType,
          uri: `data:${c.mimeType};base64,${c.data}`,
        },
      });
    else out.push({ type: "data", data: { ...c } });
  }
  return out;
}

/** The tools that run a command or patch (shell_command in older Codex), whose text results start with Codex's own lines. */
const COMMAND_TOOLS = new Set([
  "exec_command",
  "write_stdin",
  "apply_patch",
  "shell_command",
]);
/** Those lines once it finished, with its exit code: a process's, and a patch's or shell_command's. exec_command has both, as it also applies patches. */
const COMMAND_RESULTS = [
  /^(?:Chunk ID: .*\n)?Wall time: .* seconds\nProcess exited with code (-?\d+)\n(?:Original token count: \d+\n)?Output:\n/,
  /^Exit code: (-?\d+)\nWall time: .* seconds\n(?:Total output lines: \d+\n)?Output:\n/,
];

/** A tool's output: plain text (a finished command's after Codex's own lines), a JSON { output, metadata } (older Codex), or content items. */
function outputOf(
  raw: unknown,
  tool: string | undefined,
): {
  parts: OutputContentPart[];
  exitCode?: number;
} {
  let parsed: unknown = raw;
  if (typeof raw === "string") {
    if (tool && COMMAND_TOOLS.has(tool))
      for (const result of COMMAND_RESULTS) {
        const ran = result.exec(raw);
        if (ran)
          return {
            parts: [{ type: "text", text: raw.slice(ran[0].length) }],
            exitCode: Number(ran[1]),
          };
      }
    try {
      parsed = JSON.parse(raw);
    } catch {
      return { parts: [{ type: "text", text: raw }] };
    }
  }
  if (isObj(parsed) && "output" in parsed) {
    const output = parsed.output;
    const code = isObj(parsed.metadata)
      ? num(parsed.metadata.exit_code)
      : undefined;
    return {
      parts: [
        typeof output === "string"
          ? { type: "text", text: output }
          : jsonPart(output),
      ],
      ...(code !== undefined && { exitCode: code }),
    };
  }
  if (Array.isArray(parsed)) return { parts: partsOf(parsed) };
  return {
    parts: [
      typeof raw === "string" ? { type: "text", text: raw } : jsonPart(raw),
    ],
  };
}

/** PowerShell's options that can stand before the script it runs: the name, its shortest form, and if a value follows. */
const PS_OPTIONS: [name: string, shortest: string, hasValue?: true][] = [
  ["noprofile", "nop"],
  ["noprofileloadtime", "noprofilel"],
  ["nologo", "nol"],
  ["noexit", "noe"],
  ["noninteractive", "noni"],
  ["interactive", "i"],
  ["login", "l"],
  ["sta", "sta"],
  ["mta", "mta"],
  ["importsystemmodules", "im"],
  ["executionpolicy", "ex", true],
  ["ep", "ep", true],
  ["windowstyle", "w", true],
  ["workingdirectory", "wo", true],
  ["wd", "wd", true],
  ["inputformat", "inp", true],
  ["if", "if", true],
  ["outputformat", "o", true],
  ["of", "of", true],
  ["configurationname", "config", true],
  ["configurationfile", "configurationf", true],
  ["custompipename", "cus", true],
  ["settingsfile", "settings", true],
  ["psconsolefile", "psc", true],
  ["version", "v", true],
];
const isPowerShellOptions = (words: string[]) => {
  for (let i = 0; i < words.length; i++) {
    const word = /^[-/]{1,2}(\w+)$/.exec(words[i]!)?.[1]?.toLowerCase();
    const option =
      word &&
      PS_OPTIONS.find(
        ([name, shortest]) =>
          name.startsWith(word) && word.startsWith(shortest),
      );
    if (!option) return false;
    if (option[2] && ++i === words.length) return false;
  }
  return true;
};
const isCmdOptions = (words: string[]) =>
  words.every(
    (word) =>
      word[0] === "/" &&
      // Written together too: `/d/s`.
      word
        .slice(1)
        .split("/")
        .every((option) => /^([adqsuxy]|[eftv](:\w+)?)$/i.test(option)),
  );

/** A shell command as one line: the script of `bash -lc <script>` or `powershell.exe -Command <script>`, else its words. */
function commandOf(v: unknown): string | undefined {
  if (typeof v === "string") return v || undefined;
  if (!Array.isArray(v) || !v.every((w) => typeof w === "string") || !v.length)
    return undefined;
  const [shell = "", flag = "", script] = v;
  if (v.length === 3 && /(^|\/)(ba|z)?sh$/.test(shell) && /^-l?c$/.test(flag))
    return script;
  // After another word it belongs to what runs: `-File build.ps1 -c Release`.
  const before = v.slice(1, -2);
  if (
    v.length > 2 &&
    ((/(^|[\\/])(powershell|pwsh)(\.exe)?$/i.test(shell) &&
      /^-c(ommand)?$/i.test(v.at(-2)!) &&
      isPowerShellOptions(before)) ||
      (/(^|[\\/])cmd(\.exe)?$/i.test(shell) &&
        /^\/c$/i.test(v.at(-2)!) &&
        isCmdOptions(before)))
  )
    return v.at(-1);
  return v.join(" ");
}

/** A call's canonical overlay, for Codex's shell tools and its web search. */
function canonicalOf(name: string, args: Json): CanonicalAction | undefined {
  if (
    name === "shell" ||
    name === "shell_command" ||
    name === "exec_command" ||
    name === "local_shell"
  ) {
    const command = commandOf(args.command ?? args.cmd);
    const cwd = str(args.workdir);
    const timeout = num(args.timeout_ms);
    return command
      ? {
          type: "shell_command",
          shell_command: {
            command,
            ...(cwd && { cwd }),
            ...(timeout && { timeout_sec: timeout / 1000 }),
          },
        }
      : undefined;
  }
  const query = name === "web_search" ? str(args.query) : undefined;
  return query
    ? { type: "search", search: { query, source: "web" } }
    : undefined;
}

/** A path Codex recorded as a file URI, as its system writes it. */
function pathOf(v: unknown): string | undefined {
  const uri = str(v);
  if (!uri?.startsWith("file:///")) return uri;
  try {
    const path = decodeURIComponent(uri.slice("file://".length));
    return /^\/[a-z]:/i.test(path) ? path.slice(1).replaceAll("/", "\\") : path;
  } catch {
    return uri;
  }
}

/** Recorded file changes as the apply_patch body that makes them. */
function patchOf(changes: Json): string {
  const lines = Object.entries(changes).flatMap(([path, change]) => {
    if (!isObj(change)) return [];
    const text = (v: unknown) => (str(v) ?? "").replace(/\n$/, "");
    if (change.type === "delete") return [`*** Delete File: ${path}`];
    if (change.type === "add")
      return [
        `*** Add File: ${path}`,
        ...(change.content
          ? text(change.content)
              .split("\n")
              .map((line) => `+${line}`)
          : []),
      ];
    return [
      `*** Update File: ${path}`,
      ...(str(change.move_path) ? [`*** Move to: ${change.move_path}`] : []),
      text(change.unified_diff),
    ];
  });
  return ["*** Begin Patch", ...lines, "*** End Patch"].join("\n");
}

/** What a script ran, as the call Codex makes when the model uses that tool directly. */
export function directCallOf(
  item: Json,
): { name: string; args: Json; output?: OutputContentPart[] } | undefined {
  switch (item.type) {
    case "CommandExecution": {
      // A command the user typed (`!ls`) while a script ran.
      if (item.source === "user_shell") return undefined;
      const cmd = commandOf(item.command);
      const workdir = pathOf(item.cwd);
      return {
        name: "exec_command",
        args: { ...(cmd && { cmd }), ...(workdir && { workdir }) },
        output: partsOf(item.aggregated_output),
      };
    }
    case "FileChange":
      return {
        name: "apply_patch",
        args: { input: patchOf(isObj(item.changes) ? item.changes : {}) },
        output: [item.stderr, item.stdout].flatMap(partsOf),
      };
    case "McpToolCall": {
      if (!str(item.server) || !str(item.tool)) return undefined;
      const { content, structuredContent }: Json = isObj(item.result)
        ? item.result
        : {};
      const parts = partsOf(content);
      const shown = parts.filter((p) => p.type !== "text" || p.text?.trim());
      const hasText = shown.some((p) => p.type === "text");
      return {
        name: `mcp__${item.server}__${item.tool}`,
        args: isObj(item.arguments) ? item.arguments : {},
        output:
          structuredContent != null && !hasText
            ? [...shown, jsonPart(structuredContent)]
            : parts,
      };
    }
    case "ImageView":
      return { name: "view_image", args: { path: pathOf(item.path) } };
    case "Extension":
      return item.kind === "web.search"
        ? {
            name: "web_search",
            args: {
              ...(str(item.query) && { query: item.query }),
              ...(isObj(item.action) && item.action),
            },
          }
        : undefined;
    default:
      return undefined;
  }
}

const exitOf = (code: number) => `exit code ${code}`;

/** Ends an action: its output, and a failure when its exit code says so. */
function end(
  action: Action,
  at: string | undefined,
  output: OutputContentPart[] | undefined,
  exitCode: number | undefined,
) {
  if (output) action.output = output;
  if (at) action.end_time = at;
  if (exitCode !== undefined && exitCode !== 0) {
    action.errored = true;
    action.error = { message: exitOf(exitCode) };
  }
}

export const timeOf = (ms: unknown) =>
  typeof ms === "number" ? (new Date(ms).toJSON() ?? undefined) : undefined;

/** A call of one of Codex's tools. */
function actionOf(
  id: string,
  name: string,
  args: Json,
  at: string | undefined,
): Action {
  const canonical = canonicalOf(name, args);
  return {
    action_id: id,
    type: "tool",
    executor: name === "web_search" ? "provider" : "environment",
    name,
    arguments: args,
    ...(at && { start_time: at }),
    ...(canonical && { canonical }),
  };
}

/** A script Codex runs its tools from: an `exec` call. */
interface Script {
  /** The script's own row, which its first call takes the place of. */
  action: Action;
  step: Step;
  /** The calls Codex recorded in it, in the order they ended. */
  ran: Action[];
  /** When it ran (epoch ms); no end while it does. */
  start: number;
  end?: number;
}

function insertAfter(step: Step, before: Action, action: Action) {
  step.actions!.splice(step.actions!.lastIndexOf(before) + 1, 0, action);
  step.content!.splice(
    step.content!.findLastIndex((c) => c.action_id === before.action_id) + 1,
    0,
    { type: "action", action_id: action.action_id },
  );
}

/** Shows a call a script made: the first in the script's place, under its id, so a reader following the log keeps that row. */
function addCall({ action, step, ran }: Script, call: Action) {
  if (ran.length) insertAfter(step, ran.at(-1)!, call);
  else {
    call.action_id = action.action_id;
    action.action_id += ".script";
    step.actions![step.actions!.lastIndexOf(action)] = call;
  }
  ran.push(call);
}

const RESULT_FIELDS = new Set([
  "chunk_id",
  "wall_time_seconds",
  "exit_code",
  "original_token_count",
  "output",
]);

/** The lines of an output, without the ones Codex starts a script's output with. */
const linesOf = (parts: OutputContentPart[] = []) =>
  parts
    .map((part) => part.text ?? "")
    .join("\n")
    .replace(/^Script .*\nWall time .*\nOutput:\n/, "")
    .split("\n")
    .map((line) => line.trim())
    .filter(Boolean);

/** A finished command's whole result, where a script printed it as JSON. */
function resultIn(text: string) {
  if (!text.startsWith("{")) return undefined;
  try {
    const result: Json = JSON.parse(text);
    const code = num(result.exit_code);
    if (
      typeof result.output !== "string" ||
      code === undefined ||
      !Object.keys(result).every((field) => RESULT_FIELDS.has(field))
    )
      return undefined;
    return {
      failure: code === 0 ? undefined : exitOf(code),
      printed: result.output,
    };
  } catch {
    return undefined;
  }
}

/** Shows a script after its calls when it failed, returned an image, or printed something none of them did: a line, or a result that isn't one command's whole output and exit code. */
function keepScript({ action, step, ran }: Script) {
  if (step.actions!.includes(action)) return;
  const commands = ran
    .filter(({ name }) => name === "exec_command")
    .map(({ errored, error, output }) => ({
      failure: errored ? (error?.message ?? "unknown") : undefined,
      printed: (output ?? []).map((part) => part.text ?? "").join("\n"),
    }));
  const rest = (action.output ?? []).filter((part) => {
    const result = resultIn(part.text ?? "");
    const at = commands.findIndex(
      ({ failure, printed }) =>
        failure === result?.failure && printed === result?.printed,
    );
    // Each command answers for one result.
    if (at >= 0) commands.splice(at, 1);
    return at < 0;
  });
  const shown = new Set(ran.flatMap(({ output }) => linesOf(output)));
  if (
    action.errored ||
    rest.some((part) => part.type !== "text") ||
    linesOf(rest).some((line) => !shown.has(line))
  )
    insertAfter(step, ran.at(-1)!, action);
}

export interface CodexFoldOptions {
  /** The rollout's path in the Codex home (roleOf's). */
  path: string;
  session: string;
}

/** A rollout to one trajectory, a line at a time (shared.ts's LogFold). Codex only appends, so it never asks for a replay. */
export function codexFold({ path, session }: CodexFoldOptions): LogFold {
  const steps: Step[] = [];
  const calls = new Map<
    string,
    { action: Action; step: Step; script?: Script }
  >();
  let changed = new Set<Step>();
  let version: string | undefined;
  let cwd: string | undefined;
  let branch: string | undefined;
  let model:
    | { name: string; provider: string; reasoning_effort?: string }
    | undefined;
  const scripts: Script[] = [];
  /** The scripts that outlived their call's output, by the cell id a later `wait` names. */
  const cells = new Map<string, Script>();
  /** The agent step of the model call going on. */
  let open: Step | undefined;
  /** The last agent step, until its tokens are counted. */
  let uncounted: Step | undefined;
  let previousTotal: number | undefined;
  /** How many steps there were when the turn started. */
  let turn = 0;
  /** How the last turn ended, until somebody says something again. */
  let outcome: TrajectoryStatus | undefined;

  const push = (step: Step) => {
    step.step_id = steps.length + 1;
    steps.push(step);
    changed.add(step);
    if (step.source !== "system") outcome = undefined;
    return step;
  };
  const touch = (step: Step, at: string | undefined) => {
    if (at) step.end_time = at;
    changed.add(step);
  };
  const extend = (step: Step, at: string | undefined, n: number) => {
    const x = step.extensions?.[NAMESPACE] as
      | { lines: [number, number] }
      | undefined;
    if (x) x.lines[1] = n;
    touch(step, at);
  };
  const agentStep = (at: string | undefined, n: number) => {
    if (open) {
      extend(open, at, n);
      return open;
    }
    open = push({
      step_id: 0,
      source: "agent",
      ...(at && { start_time: at, end_time: at }),
      ...(model && { model: { ...model } }),
      content: [],
      extensions: { [NAMESPACE]: { lines: [n, n] } },
    });
    return (uncounted = open);
  };
  const lastAgent = () =>
    steps.slice(turn).findLast((s) => s.source === "agent");
  const addAction = (action: Action, at: string | undefined, n: number) => {
    const step = agentStep(at, n);
    (step.actions ??= []).push(action);
    step.content!.push({ type: "action", action_id: action.action_id });
    step.stop_reason = "tools";
    calls.set(action.action_id, { action, step });
    return step;
  };
  /**
   * The script an item ran in. An item doesn't name it, and is written when it ends: a command left running ends during
   * a later call or none, so it is the last script that was running when the item started, or without a start time, the
   * last one still running.
   */
  const scriptAt = (started: number | undefined) =>
    scripts.findLast((s) =>
      started === undefined
        ? s.end === undefined
        : s.start <= started && (s.end ?? Infinity) >= started,
    );
  const addRan = (p: Json, at: string | undefined, n: number) => {
    const item: Json = isObj(p.item) ? p.item : {};
    const id = str(item.id);
    // An item with a call's id is that call's own.
    if (!id || calls.has(id)) return;
    const call = directCallOf(item);
    const script = call && scriptAt(num(p.started_at_ms));
    if (!script) return;
    const action = actionOf(id, call.name, call.args, timeOf(p.started_at_ms));
    end(
      action,
      timeOf(p.completed_at_ms) ?? at,
      call.output,
      num(item.exit_code),
    );
    if (
      (item.status === "failed" || item.status === "declined") &&
      !action.errored
    ) {
      action.errored = true;
      const message = isObj(item.error) ? str(item.error.message) : undefined;
      if (message) action.error = { message };
    }
    calls.set(id, { action, step: script.step });
    addCall(script, action);
    if (script.ran.length === 1) keepScript(script);
    extend(script.step, at, n);
  };

  /** The message right above, until its item says who sent it: harness-launcher marks what is all its own text. */
  let heard: { text: string; said: Step[]; n: number } | undefined;
  const markOwn = (item: Json) => {
    const above = heard;
    heard = undefined;
    const isMarked = str(item.client_id)?.startsWith("harness-launcher:");
    if (!above?.text || !isMarked || saidIn(item.content) !== above.text)
      return;
    const { text, said, n } = above;
    const own = launcherSteps(text, true);
    said.forEach((step, i) => {
      Object.assign(
        step,
        own ? stepFields(own[i]!, [n, n]) : { source: "system" },
      );
      changed.add(step);
    });
  };

  const line = (text: string, n: number) => {
    const o = parseObj(text);
    if (!o) return;
    const at = str(o.timestamp);
    const p: Json = isObj(o.payload) ? o.payload : {};
    const ext = () => ({ [NAMESPACE]: { lines: [n, n] } });
    if (o.type === "session_meta") {
      version = str(p.cli_version) ?? version;
      cwd ??= str(p.cwd);
      branch ??= isObj(p.git) ? str(p.git.branch) : undefined;
      return;
    }
    if (o.type === "turn_context") {
      const name = str(p.model);
      if (name)
        model = {
          name,
          provider: "openai",
          ...(str(p.effort) && { reasoning_effort: p.effort }),
        };
      cwd ??= str(p.cwd);
      return;
    }
    if (o.type === "token_usage_record") {
      const name = str(p.model);
      if (open && !open.model && name) {
        open.model = { name, provider: "openai" };
        changed.add(open);
      }
      return;
    }
    if (o.type === "compacted") {
      open = uncounted = undefined;
      push({
        step_id: 0,
        source: "system",
        ...(at && { start_time: at, end_time: at }),
        compaction: {
          boundary: "replace",
          ...(str(p.message) && { summary: p.message }),
        },
        extensions: ext(),
      });
      return;
    }
    if (o.type === "event_msg") {
      if (p.type === "token_count") {
        const u =
          isObj(p.info) && isObj(p.info.last_token_usage)
            ? p.info.last_token_usage
            : undefined;
        if (!u) return;
        const total =
          isObj(p.info) && isObj(p.info.total_token_usage)
            ? num(p.info.total_token_usage.total_tokens)
            : undefined;
        const repeated = total !== undefined && total === previousTotal;
        previousTotal = total;
        if (!uncounted) return;
        // An interrupted answer can repeat the previous call's usage.
        if (repeated) {
          open = uncounted = undefined;
          return;
        }
        const [input, output, cached, reasoning] = [
          num(u.input_tokens),
          num(u.output_tokens),
          num(u.cached_input_tokens),
          num(u.reasoning_output_tokens),
        ];
        uncounted.metrics = {
          ...(input !== undefined && { input_tokens: input }),
          ...(output !== undefined && { output_tokens: output }),
          ...(cached && { cache_read_tokens: cached }),
          ...(reasoning && { reasoning_tokens: reasoning }),
        };
        touch(uncounted, open && at);
        open = uncounted = undefined;
      } else if (p.type === "task_started" || p.type === "turn_started") {
        open = uncounted = undefined;
        turn = steps.length;
        heard = undefined;
      } else if (p.type === "thread_rolled_back") {
        open = uncounted = undefined;
      } else if (p.type === "item_completed") {
        if (isObj(p.item) && p.item.type === "UserMessage") markOwn(p.item);
        else addRan(p, at, n);
      } else if (
        p.type === "task_complete" ||
        p.type === "turn_complete" ||
        p.type === "turn_aborted"
      ) {
        open = uncounted = undefined;
        const last = lastAgent();
        const isStopped = p.type === "turn_aborted";
        const error = turnError(p);
        const stop = isStopped ? "cancelled" : error ? "errored" : "completed";
        const said = steps.slice(turn);
        // Codex can have written the same error when it happened.
        const above = said.findLast((s) => s.source === "agent" || s.error);
        if (error && above?.error?.message !== error.message)
          push({
            step_id: 0,
            source: "system",
            ...(at && { start_time: at, end_time: at }),
            content: [],
            error,
            extensions: ext(),
          });
        // A prompt that got no answer is still waiting for one.
        const isWaiting =
          said.findLast((s) => s.source !== "system")?.source === "user";
        if (isStopped) outcome = "cancelled";
        else if (error) outcome = "failed";
        else outcome = isWaiting ? undefined : "completed";
        // A stop also ends what was asked last and got no answer: a person's words, or else what came by itself.
        const since = isStopped ? said : [];
        const asked =
          since.findLast((s) => s.source !== "system") ??
          since.findLast((s) => !s.compaction && !s.error);
        for (const step of new Set([last, asked])) {
          if (!step) continue;
          step.stop_reason = stop;
          changed.add(step);
        }
      } else if (p.type === "error" && str(p.message)) {
        open = uncounted = undefined;
        push({
          step_id: 0,
          source: "system",
          ...(at && { start_time: at, end_time: at }),
          content: [],
          error: { message: p.message.slice(0, 2000) },
          extensions: ext(),
        });
      }
      return;
    }
    if (o.type !== "response_item") return;
    heard = undefined;
    switch (p.type) {
      case "message": {
        const parts = partsOf(p.content);
        if (p.role === "assistant") {
          const step = agentStep(at, n);
          for (const part of parts)
            step.content!.push(
              part.type === "text"
                ? { type: "text", text: part.text ?? "" }
                : part,
            );
          return;
        }
        open = undefined;
        const first = parts.find((x) => x.type === "text")?.text ?? "";
        const isNotice = first
          .trimStart()
          .startsWith("<subagent_notification>");
        const user = p.role === "user" && !isNotice && !isForModel(p);
        const text = saidIn(p.content);
        const own = (user ? launcherSteps(text, false) : undefined)?.map(
          (one) => stepFields(one, [n, n]),
        );
        const source = user ? "user" : "system";
        const all = own ?? [{ source, content: parts, extensions: ext() }];
        const said = all.map((fields) =>
          push({
            step_id: 0,
            ...(at && { start_time: at, end_time: at }),
            ...fields,
          }),
        );
        if (user) heard = { text, said, n };
        return;
      }
      case "agent_message": {
        const text = agentWords(p.content);
        if (!text) return;
        open = undefined;
        const from = str(p.author);
        const channel = {
          source: "codex",
          attributes: { ...(from && { from }) },
          body: text,
        };
        push({
          step_id: 0,
          ...(at && { start_time: at, end_time: at }),
          ...stepFields({ source: "user", text, channel }, [n, n]),
        });
        return;
      }
      case "reasoning": {
        const text = Array.isArray(p.summary)
          ? p.summary
              .map((x: unknown) =>
                typeof x === "string" ? x : isObj(x) ? str(x.text) : undefined,
              )
              .filter((x: unknown): x is string => !!x)
              .join("\n")
          : "";
        const step = agentStep(at, n);
        if (text)
          step.content!.push({
            type: "reasoning",
            reasoning: { text, summarized: true },
          });
        return;
      }
      case "function_call":
      case "custom_tool_call":
      case "local_shell_call": {
        const id = str(p.call_id) ?? str(p.id);
        if (!id) return;
        let args: Json;
        if (p.type === "local_shell_call")
          args = isObj(p.action) ? { ...p.action } : {};
        else if (p.type === "custom_tool_call") args = { input: p.input };
        else {
          try {
            const v: unknown = JSON.parse(str(p.arguments) ?? "");
            args = isObj(v) ? v : { value: v };
          } catch {
            args =
              typeof p.arguments === "string" ? { input: p.arguments } : {};
          }
        }
        const name =
          p.type === "local_shell_call"
            ? "local_shell"
            : (str(p.name) ?? "tool");
        const action = actionOf(id, name, args, at);
        const step = addAction(action, at, n);
        if (p.type === "custom_tool_call" && name === "exec") {
          const start = Date.parse(at ?? "");
          const script = { action, step, ran: [], start };
          scripts.push(script);
          calls.set(id, { action, step, script });
        }
        return;
      }
      case "web_search_call": {
        const action: Json = isObj(p.action) ? p.action : {};
        const id = str(p.id) ?? `${n}.search`;
        const search = actionOf(id, "web_search", { ...action }, at);
        if (p.status === "completed" && at) search.end_time = at;
        addAction(search, at, n);
        return;
      }
      case "function_call_output":
      case "custom_tool_call_output":
      case "local_shell_call_output": {
        // The model call that made the call is over.
        open = undefined;
        const call = calls.get(str(p.call_id) ?? "");
        if (!call) return;
        const { parts, exitCode } = outputOf(p.output, call.action.name);
        end(call.action, at, parts, exitCode);
        const script =
          call.script ??
          (call.action.name === "wait"
            ? cells.get(String(call.action.arguments?.cell_id))
            : undefined);
        // A wait for a script that has ended fails without saying anything of it.
        if (script && (call.script || script.end === undefined)) {
          const said = parts.map((part) => part.text ?? "").join("\n");
          const cell = /^Script running with cell ID (\S+)/.exec(said)?.[1];
          if (cell) cells.set(cell, script);
          else script.end = Date.parse(at ?? "");
          if (said.startsWith("Script failed")) {
            const reason = /\nScript error:\n(.+)/.exec(said)?.[1];
            script.action.errored = true;
            script.action.error = { message: reason ?? "Script failed" };
          }
          keepScript(script);
          changed.add(script.step);
        }
        extend(call.step, at, n);
        return;
      }
    }
  };

  return {
    line,
    replay: undefined,
    replayLine: line,
    toolResult() {},
    get steps() {
      return steps;
    },
    takeChanges() {
      const out = { changed, removed: false };
      changed = new Set();
      return out;
    },
    trajectory() {
      // The trajectory's model is the one most output came from; every step keeps its own.
      const out: Record<string, number> = {};
      const key = (m: { name?: string; reasoning_effort?: string }) =>
        `${m.name} ${m.reasoning_effort ?? ""}`;
      for (const s of steps)
        if (s.model?.name)
          out[key(s.model)] =
            (out[key(s.model)] ?? 0) + (s.metrics?.output_tokens ?? 0);
      const topKey = Object.entries(out).sort((a, b) => b[1] - a[1])[0]?.[0];
      const top = steps.find(
        (s) => s.model?.name && key(s.model) === topKey,
      )?.model;
      return finish({
        type: "trajectory",
        session_id: session,
        trajectory_id: session,
        trajectory: {
          ...(outcome && { status: outcome }),
          agent: {
            name: "codex",
            ...(version && { version }),
            ...(top && { model: { ...top } }),
          },
          ...(cwd && {
            environments: [
              { cwd, ...(branch && { vcs: { system: "git", branch } }) },
            ],
          }),
          extensions: { [NAMESPACE]: { raw: path } },
        },
        steps: [...steps],
      });
    },
    title: undefined,
    cost: undefined,
  };
}

/** A thread's document from its rollout's trajectory, as the fold made it. */
export const codexSessionDocument = (
  trajectories: TrajectoryWithSteps[],
  session: string | undefined,
) => oneLogDocument(CONVERTER, trajectories, session);

/** A thread's document from its rollout (path in the Codex home → text). */
function convert(files: ReadonlyMap<string, string>): TrajectoryDocument {
  const trajectories: TrajectoryWithSteps[] = [];
  for (const [path, text] of files) {
    const role = roleOf(path);
    if (role)
      trajectories.push(
        interrupted(
          foldText(
            codexFold({ path, session: role.session }),
            text,
          ).trajectory(),
        ),
      );
  }
  return codexSessionDocument(trajectories, trajectories[0]?.session_id);
}

/** Codex's files and converter. Not in convert.ts's `converters`: Tracelake doesn't collect Codex's homes. */
export const codex = { agent: "codex", roleOf, convert };
