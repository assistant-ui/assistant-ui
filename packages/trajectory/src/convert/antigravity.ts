// Antigravity CLI's (agy's) conversations to ATIF v2.0 (atif.ts), and the summary Tracelake lists them by.
//
// Where agy keeps a conversation, relative to ~/.gemini/antigravity-cli:
//
//   conversations/<id>.db                                 the real store: SQLite (WAL), protobuf payloads with no
//                                                         published schema. Kept raw; not read here.
//   brain/<id>/.system_generated/logs/transcript_full.jsonl   agy's own export, one step per line: what this reads
//   brain/<id>/.system_generated/steps/<n>/output.txt     the whole output of step n, a tool's run
//   brain/<id>/…                                          the rest (transcript.jsonl, chunks/, messages/, tasks/)
//
// A transcript line: { step_index, source, type, status, created_at, content, model?, input_tokens?,
// cache_read_tokens?, output_tokens?, tool_calls?: [{ name, args }] }. By source and type:
//
//   USER_EXPLICIT / USER_INPUT     a user step: the text inside its <USER_REQUEST> (the context after it, such as the
//                                  local time, kept in the step's extensions)
//   SYSTEM*, or SYSTEM_SDK input   a system step (what agy or its SDK put in: notifications, reminders), the text
//                                  inside agy's <SYSTEM_MESSAGE> wrapper. A request of channel events (harness-launcher's
//                                  <channel> blocks) is a step per event, as Claude Code's (claude-code-channels.ts)
//   MODEL / PLANNER_RESPONSE       an agent step: its text, its tool calls as actions, its tokens (input inclusive of
//                                  the cache reads, as Gemini counts them)
//   MODEL / GENERIC                the run of the tool call before it: the action's output (steps/<n>/output.txt
//                                  when the bundle has it, without agy's Created At / Completed At lines and a
//                                  command's exit code, which fails it when not 0), ending when the line says DONE
//
// A model line's `thinking` is its reasoning. The transcript has no signatures and no tool-call ids (agy 1.5.25); a
// tool call's id here is "<step>.<i>", and a line with several calls is followed by one tool-run line for each, in
// order. A tool-run line whose status is ERROR, INVALID or CANCELED failed, with its `error` when it says why. Harbor's Antigravity converter (harbor-framework/harbor, Apache-2.0,
// src/harbor/agents/installed/antigravity_cli.py at 88861296) reads agy 1.1.x transcripts, whose records differ; only
// its mapping of run_command to a shell action carries over.
//
// agy only appends to the transcript, so it is read a line at a time (antigravityFold, atif.ts's LogFold): convert runs
// the fold over the whole file, and a live reader (packages/atif-tail) runs it as the file grows, for the same document.
import type {
  Action,
  AtifTrajectoriesDocument,
  Step,
  TrajectoryWithSteps,
} from "atif-ui/atif";
import { channelSteps } from "./claude-code-channels.ts";
import {
  NAMESPACE,
  finish,
  foldText,
  interrupted,
  oneLogDocument,
  type AgentFiles,
  type Converter,
  type FileRole,
  type FileSummary,
  type LogFold,
  stretchTimes,
} from "./atif.ts";

/** agy names a model with its effort level: "gemini-4-neon-medium" is gemini-4-neon at medium effort. */
function modelOf(id: string): {
  name: string;
  provider: string;
  reasoning_effort?: string;
} {
  const m = /^(.+)-(low|medium|high)$/.exec(id);
  return m
    ? { name: m[1]!, provider: "google", reasoning_effort: m[2]! }
    : { name: id, provider: "google" };
}

const CONVERTER = "antigravity-cli@1";
const ID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const LOG = ".system_generated/logs/transcript_full.jsonl";

function roleOf(path: string): FileRole | undefined {
  const parts = path.split("/");
  if (parts.some((p) => !p || p === "." || p === "..")) return undefined;
  if (parts[0] === "conversations" && parts.length === 2) {
    const m = /^(.+?)\.db(-wal)?$/.exec(parts[1]!);
    return m && ID.test(m[1]!)
      ? { session: m[1]!.toLowerCase(), role: "part", log: false }
      : undefined;
  }
  if (parts[0] === "brain" && parts.length > 2 && ID.test(parts[1]!)) {
    const main = parts.slice(2).join("/") === LOG;
    return {
      session: parts[1]!.toLowerCase(),
      role: main ? "main" : "part",
      log: main,
    };
  }
  return undefined;
}

type Json = Record<string, any>;
const isObj = (v: unknown): v is Json =>
  typeof v === "object" && v !== null && !Array.isArray(v);
const str = (v: unknown): string | undefined =>
  typeof v === "string" ? v : undefined;
const num = (v: unknown): number | undefined =>
  typeof v === "number" && Number.isFinite(v) ? v : undefined;

function summarize(s: FileSummary, line: string): void {
  if (!line.trim()) return;
  let o: Json;
  try {
    o = JSON.parse(line) as Json;
  } catch {
    return;
  }
  s.lines++;
  stretchTimes(s, str(o.created_at));
  const input = num(o.input_tokens);
  const output = num(o.output_tokens);
  if (input === undefined && output === undefined) return;
  s.usage.input += input ?? 0;
  s.usage.output += output ?? 0;
  s.usage.cacheRead += num(o.cache_read_tokens) ?? 0;
  const model = str(o.model);
  if (model) s.models[model] = (s.models[model] ?? 0) + (output ?? 0);
}

/** A tool's output without agy's own lines: when it started and ended, and a command's exit code (returned apart). */
function runOutput(text: string): { text: string; exitCode?: number } {
  const rest = text
    .replace(/^Created At: .*\n/, "")
    .replace(/^Completed At: .*\n/, "");
  const ran =
    /^Command exited with code (-?\d+)\.\n\n(?:Command output:\n)?/.exec(rest);
  return ran
    ? { text: rest.slice(ran[0].length), exitCode: Number(ran[1]) }
    : { text: rest };
}

/** What agy wraps a person's or its SDK's input in: the request, and the context after it (the local time, a setting changed). */
const REQUEST = /^<USER_REQUEST>\n?([\s\S]*?)\n?<\/USER_REQUEST>\s*([\s\S]*)$/;
/** agy's wrapper of a system message, and its notices' header (`[Message] timestamp=… sender=… priority=… content=`). */
const SYSTEM_MESSAGE =
  /^The following is a <SYSTEM_MESSAGE>[^\n]*\n+<SYSTEM_MESSAGE>\n?([\s\S]*?)\n?<\/SYSTEM_MESSAGE>\s*$/;
const NOTICE = /^\[Message\] (?:\w+=\S+ )*content=/;

export interface AntigravityFoldOptions {
  /** The transcript's path in agy's store (brain/<id>/.system_generated/logs/transcript_full.jsonl). */
  path: string;
  session: string;
  /** A step's whole output (brain/<id>/.system_generated/steps/<n>/output.txt), when the reader has it; one it gets later goes to toolResult. */
  persisted?: (name: string) => string | undefined;
}

/**
 * agy's transcript to one trajectory, a line at a time (atif.ts's LogFold). agy only appends to it, a step per line, so
 * a line changes nothing before it but the action whose run it is: the fold never asks for a replay.
 */
export function antigravityFold({
  path,
  session,
  persisted,
}: AntigravityFoldOptions): LogFold {
  const dir = path.slice(0, -LOG.length);
  const outputOf = (index: number) =>
    `${dir}.system_generated/steps/${index}/output.txt`;
  const steps: Step[] = [];
  // The calls still waiting for their tool-run line, oldest first; each call's step; each run's call by its step index.
  const pending: Action[] = [];
  const owners = new Map<Action, Step>();
  const runs = new Map<number, Action>();
  let changed = new Set<Step>();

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
    const at = str(o.created_at);
    const index = num(o.step_index) ?? n - 1;
    const content = str(o.content) ?? "";
    const source = str(o.source) ?? "";
    const type = str(o.type) ?? "";
    const ext = { [NAMESPACE]: { lines: [n, n] } };
    const times = at ? { start_time: at, end_time: at } : {};
    if (source === "MODEL" && type === "GENERIC" && pending.length) {
      const action = pending.shift()!;
      runs.set(index, action);
      const { text: output, exitCode } = runOutput(
        persisted?.(outputOf(index)) ?? content,
      );
      action.output = [{ type: "text", text: output }];
      // Its end, failed too: without one, a waterfall stretches it to whatever comes next.
      if (
        (o.status === "DONE" ||
          o.status === "ERROR" ||
          o.status === "INVALID" ||
          o.status === "CANCELED") &&
        at
      )
        action.end_time = at;
      if (
        o.status === "ERROR" ||
        o.status === "INVALID" ||
        o.status === "CANCELED"
      ) {
        action.errored = true;
        action.error = {
          message: (str(o.error) || String(o.status).toLowerCase()).slice(
            0,
            2000,
          ),
        };
      } else if (exitCode !== undefined && exitCode !== 0) {
        action.errored = true;
        action.error = { message: `exit code ${exitCode}` };
      }
      const owner = owners.get(action)!;
      if (at) owner.end_time = at;
      const x = owner.extensions?.[NAMESPACE] as
        | { lines: [number, number] }
        | undefined;
      if (x) x.lines[1] = n;
      changed.add(owner);
      return;
    }
    const push = (step: Step) => {
      step.step_id = steps.length + 1;
      steps.push(step);
      changed.add(step);
    };
    if (source === "MODEL") {
      // A model line's calls whose runs never came are left without output.
      pending.length = 0;
      const thinking = str(o.thinking);
      const step: Step = {
        step_id: 0,
        source: "agent",
        ...times,
        content: [
          ...(thinking
            ? [{ type: "reasoning" as const, reasoning: { text: thinking } }]
            : []),
          ...(content ? [{ type: "text" as const, text: content }] : []),
        ],
        extensions: ext,
      };
      const model = str(o.model);
      if (model) step.model = modelOf(model);
      const input = num(o.input_tokens);
      const output = num(o.output_tokens);
      if (input !== undefined || output !== undefined)
        step.metrics = {
          ...(input !== undefined && { input_tokens: input }),
          ...(output !== undefined && { output_tokens: output }),
          ...(num(o.cache_read_tokens) !== undefined && {
            cache_read_tokens: o.cache_read_tokens,
          }),
        };
      const calls = Array.isArray(o.tool_calls)
        ? o.tool_calls.filter(isObj)
        : [];
      calls.forEach((call, i) => {
        const name = str(call.name) ?? "tool";
        const args = isObj(call.args) ? { ...call.args } : {};
        const command =
          name === "run_command" ? str(args.CommandLine) : undefined;
        const action: Action = {
          action_id: `${index}.${i}`,
          type: "tool",
          executor: "environment",
          name,
          arguments: args,
          ...(at && { start_time: at }),
          ...(command && {
            canonical: { type: "shell_command", shell_command: { command } },
          }),
        };
        (step.actions ??= []).push(action);
        step.content!.push({ type: "action", action_id: action.action_id });
        owners.set(action, step);
        pending.push(action);
      });
      step.stop_reason = calls.length
        ? "tools"
        : o.status === "DONE"
          ? "completed"
          : undefined;
      if (!step.stop_reason) delete step.stop_reason;
      push(step);
      return;
    }
    // A person's or the SDK's input: its request, whose channel events (claude-code-channels.ts) are steps of their own.
    const request = REQUEST.exec(content);
    const said = request
      ? request[1]!
      : (SYSTEM_MESSAGE.exec(content)?.[1]?.replace(NOTICE, "") ?? content);
    const more = {
      [NAMESPACE]: {
        lines: [n, n],
        ...(request?.[2] && { context: request[2] }),
      },
    };
    const channels = request ? channelSteps(said) : undefined;
    if (channels) {
      for (const c of channels)
        push({
          step_id: 0,
          source: c.source,
          ...times,
          content: [{ type: "text", text: c.text }],
          extensions: {
            [NAMESPACE]: { ...more[NAMESPACE], channel: c.channel },
          },
        });
      return;
    }
    const user = source === "USER_EXPLICIT";
    push({
      step_id: 0,
      source: user ? "user" : "system",
      ...times,
      content: said ? [{ type: "text", text: said }] : [],
      extensions: more,
    });
  };

  return {
    line,
    replay: undefined,
    replayLine: line,
    toolResult(name, text) {
      const m = name.startsWith(dir)
        ? /^\.system_generated\/steps\/(\d+)\/output\.txt$/.exec(
            name.slice(dir.length),
          )
        : null;
      const action = m ? runs.get(Number(m[1])) : undefined;
      if (!action) return;
      const { text: output, exitCode } = runOutput(text);
      action.output = [{ type: "text", text: output }];
      // As the line would have: a failed run's own error stays.
      if (exitCode !== undefined && exitCode !== 0 && !action.errored) {
        action.errored = true;
        action.error = { message: `exit code ${exitCode}` };
      }
      changed.add(owners.get(action)!);
    },
    get steps() {
      return steps;
    },
    takeChanges() {
      const out = { changed, removed: false };
      changed = new Set();
      return out;
    },
    trajectory() {
      // The trajectory's model is the one (with its effort) most of its output came from; every step keeps its own.
      const key = (m: { name?: string; reasoning_effort?: string }) =>
        `${m.name} ${m.reasoning_effort ?? ""}`;
      const models: Record<string, number> = {};
      for (const s of steps)
        if (s.model?.name)
          models[key(s.model)] =
            (models[key(s.model)] ?? 0) + (s.metrics?.output_tokens ?? 0);
      const topKey = Object.entries(models).sort((a, b) => b[1] - a[1])[0]?.[0];
      const topModel = steps.find(
        (s) => s.model?.name && key(s.model) === topKey,
      )?.model;
      return finish({
        type: "trajectory",
        session_id: session,
        trajectory_id: session,
        trajectory: {
          agent: {
            name: "antigravity-cli",
            ...(topModel && { model: { ...topModel } }),
          },
          extensions: { [NAMESPACE]: { raw: path } },
        },
        steps: [...steps],
      });
    },
    title: undefined,
    cost: undefined,
  };
}

/** A session's document from its transcript's trajectory, as the fold made it. */
export const antigravitySessionDocument = (
  trajectories: TrajectoryWithSteps[],
  session: string | undefined,
) => oneLogDocument(CONVERTER, trajectories, session);

export function convert(
  files: ReadonlyMap<string, string>,
): AtifTrajectoriesDocument {
  const trajectories: TrajectoryWithSteps[] = [];
  for (const [path, text] of files) {
    const role = roleOf(path);
    if (role?.role !== "main") continue;
    trajectories.push(
      interrupted(
        foldText(
          antigravityFold({
            path,
            session: role.session,
            persisted: (name) => files.get(name),
          }),
          text,
        ).trajectory(),
      ),
    );
  }
  return antigravitySessionDocument(trajectories, trajectories[0]?.session_id);
}

export const antigravityFiles: AgentFiles = {
  agent: "antigravity-cli",
  roleOf,
  summarize,
};
export const antigravity: Converter = { ...antigravityFiles, convert };
