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
//   event_msg token_count            ends a model call: its step's metrics (last_token_usage; input counts the cached)
//   event_msg task_complete, turn_aborted   the turn's end: its last agent step completed, or cancelled
//   event_msg error                  a system step with the error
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
  TrajectoryWithSteps,
} from "../types.ts";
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

type Json = Record<string, any>;
const isObj = (v: unknown): v is Json =>
  typeof v === "object" && v !== null && !Array.isArray(v);
const str = (v: unknown): string | undefined =>
  typeof v === "string" ? v : undefined;
const num = (v: unknown): number | undefined =>
  typeof v === "number" && Number.isFinite(v) ? v : undefined;

/** What Codex writes as the user's but is its own context. */
const CONTEXT =
  /^\s*(<environment_context>|<user_instructions>|# AGENTS\.md instructions|<turn_aborted>|<subagent_notification>)/;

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
        {
          type: "text",
          text: typeof output === "string" ? output : JSON.stringify(output),
        },
      ],
      ...(code !== undefined && { exitCode: code }),
    };
  }
  if (Array.isArray(parsed)) return { parts: partsOf(parsed) };
  return {
    parts: [
      {
        type: "text",
        text: typeof raw === "string" ? raw : JSON.stringify(raw),
      },
    ],
  };
}

/** A shell command as one line: the script of `bash -lc <script>`, else its words. */
function commandOf(v: unknown): string | undefined {
  if (typeof v === "string") return v || undefined;
  if (!Array.isArray(v) || !v.every((w) => typeof w === "string") || !v.length)
    return undefined;
  const [shell = "", flag = "", script] = v;
  if (v.length === 3 && /(^|\/)(ba|z)?sh$/.test(shell) && /^-l?c$/.test(flag))
    return script;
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
  return undefined;
}

export interface CodexFoldOptions {
  /** The rollout's path in the Codex home (roleOf's). */
  path: string;
  session: string;
}

/** A rollout to one trajectory, a line at a time (shared.ts's LogFold). Codex only appends, so it never asks for a replay. */
export function codexFold({ path, session }: CodexFoldOptions): LogFold {
  const steps: Step[] = [];
  const calls = new Map<string, { action: Action; step: Step }>();
  let changed = new Set<Step>();
  let version: string | undefined;
  let cwd: string | undefined;
  let branch: string | undefined;
  let model:
    | { name: string; provider: string; reasoning_effort?: string }
    | undefined;
  /** The agent step of the model call going on. */
  let open: Step | undefined;

  const push = (step: Step) => {
    step.step_id = steps.length + 1;
    steps.push(step);
    changed.add(step);
    return step;
  };
  const touch = (step: Step, at: string | undefined) => {
    if (at) step.end_time = at;
    changed.add(step);
  };
  const agentStep = (at: string | undefined, n: number) => {
    if (open) {
      const x = open.extensions?.[NAMESPACE] as
        | { lines: [number, number] }
        | undefined;
      if (x) x.lines[1] = n;
      touch(open, at);
      return open;
    }
    return (open = push({
      step_id: 0,
      source: "agent",
      ...(at && { start_time: at, end_time: at }),
      ...(model && { model: { ...model } }),
      content: [],
      extensions: { [NAMESPACE]: { lines: [n, n] } },
    }));
  };
  const lastAgent = () =>
    [...steps].reverse().find((s) => s.source === "agent");
  const addAction = (action: Action, at: string | undefined, n: number) => {
    const step = agentStep(at, n);
    (step.actions ??= []).push(action);
    step.content!.push({ type: "action", action_id: action.action_id });
    step.stop_reason = "tools";
    calls.set(action.action_id, { action, step });
  };

  const line = (text: string, n: number) => {
    if (!text.trim()) return;
    let o: Json;
    try {
      const v: unknown = JSON.parse(text);
      if (!isObj(v)) return;
      o = v;
    } catch {
      return;
    }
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
    if (o.type === "compacted") {
      open = undefined;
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
        if (!open || !u) return;
        const [input, output, cached, reasoning] = [
          num(u.input_tokens),
          num(u.output_tokens),
          num(u.cached_input_tokens),
          num(u.reasoning_output_tokens),
        ];
        open.metrics = {
          ...(input !== undefined && { input_tokens: input }),
          ...(output !== undefined && { output_tokens: output }),
          ...(cached && { cache_read_tokens: cached }),
          ...(reasoning && { reasoning_tokens: reasoning }),
        };
        touch(open, at);
        open = undefined;
      } else if (
        p.type === "task_complete" ||
        p.type === "turn_complete" ||
        p.type === "turn_aborted"
      ) {
        open = undefined;
        const last = lastAgent();
        if (!last) return;
        last.stop_reason =
          p.type === "turn_aborted" ? "cancelled" : "completed";
        changed.add(last);
      } else if (p.type === "error" && str(p.message)) {
        open = undefined;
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
        const user = p.role === "user" && !CONTEXT.test(first);
        push({
          step_id: 0,
          source: user ? "user" : "system",
          ...(at && { start_time: at, end_time: at }),
          content: parts,
          extensions: ext(),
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
        const canonical = canonicalOf(name, args);
        addAction(
          {
            action_id: id,
            type: "tool",
            executor: "environment",
            name,
            arguments: args,
            ...(at && { start_time: at }),
            ...(canonical && { canonical }),
          },
          at,
          n,
        );
        return;
      }
      case "web_search_call": {
        const action: Json = isObj(p.action) ? p.action : {};
        const query = str(action.query);
        const id = str(p.id) ?? `${n}.search`;
        addAction(
          {
            action_id: id,
            type: "tool",
            executor: "provider",
            name: "web_search",
            arguments: { ...action },
            ...(at && { start_time: at }),
            ...(p.status === "completed" && at && { end_time: at }),
            ...(query && {
              canonical: { type: "search", search: { query, source: "web" } },
            }),
          },
          at,
          n,
        );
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
        call.action.output = parts;
        if (at) call.action.end_time = at;
        if (exitCode !== undefined && exitCode !== 0) {
          call.action.errored = true;
          call.action.error = { message: `exit code ${exitCode}` };
        }
        const x = call.step.extensions?.[NAMESPACE] as
          | { lines: [number, number] }
          | undefined;
        if (x) x.lines[1] = n;
        touch(call.step, at);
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
