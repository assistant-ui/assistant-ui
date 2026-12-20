"use client";

import {
  createContext,
  Fragment,
  memo,
  useCallback,
  useContext,
  useEffect,
  useInsertionEffect,
  useMemo,
  useRef,
  useState,
  type ComponentProps,
  type ClipboardEvent,
  type CSSProperties,
  type KeyboardEvent,
  type MouseEvent,
  type ReactElement,
  type ReactNode,
  type RefObject,
} from "react";
import ReactMarkdown, { type Components, type Options } from "react-markdown";
import remarkGfm from "remark-gfm";
import { fold, type Part as CommandPart } from "cmdfold";
import type { ThemedToken } from "shiki/core";
import {
  BellIcon,
  BookOpenTextIcon,
  BotIcon,
  BrainIcon,
  CheckIcon,
  CircleCheckIcon,
  CircleDotIcon,
  CircleIcon,
  FilePenIcon,
  FilePlusIcon,
  FileTextIcon,
  FolderIcon,
  FolderSearchIcon,
  GlobeIcon,
  InboxIcon,
  KeyboardIcon,
  LayersIcon,
  ListTodoIcon,
  MessageCircleQuestionIcon,
  MessageSquareIcon,
  PlugIcon,
  SearchIcon,
  SquareKanbanIcon,
  TerminalIcon,
  TextSearchIcon,
  TimerIcon,
  WrenchIcon,
  XIcon,
  type LucideIcon,
} from "lucide-react";
import { cn } from "@/lib/utils";
import {
  SyntaxHighlighter,
  type SyntaxHighlighterProps,
} from "../elements/shiki-highlighter";
import {
  trajectoryActionFailed,
  trajectoryActionKey,
  trajectoryActionSummary,
  trajectoryCwd,
  trajectoryLineage,
  trajectoryTime,
  trajectoryTokenSides,
  trajectoryTotals,
  formatCostUsd,
  type Action,
  type TrajectoryLineage,
  type TrajectoryDocument,
  type Step,
  type TrajectoryWithSteps,
} from "./trajectory";
import { formatDuration } from "../utils/duration";
import { formatTokenCount } from "../utils/tokens";
import { ResponsePopover, type ResponseAnchor } from "./response-popover";
import {
  attachBefore,
  codeGuidesOf,
  commonIndent,
  indentOf,
  languageOf,
  piecesOf,
  TAB_SIZE,
  widthOf,
  writtenText,
  type Piece,
} from "./heredoc";
import { glued, HINTS, plain, shortRuns } from "./command-text";
import {
  roleOfAll,
  statementsOf,
  statementState,
  type Statement,
} from "./statements";
import { sedSpansIn, type SedSpan, type Substitution } from "./sed";

/**
 * The namespace of the per-command record a Bakeoff run puts on a shell
 * call: `extensions["com.assistant-ui.bakeoff"].commands`, one entry per
 * simple command bash ran, in the order they started.
 */
export const BAKEOFF_NAMESPACE = "com.assistant-ui.bakeoff";

/**
 * A message's extension: on a user step, where it came from when it wasn't
 * typed to the agent directly (`via`); on a SendMessage call, the name of the
 * agent it went to (`to_name`).
 */
export const MESSAGE_NAMESPACE = "com.assistant-ui.message";

export interface MessageVia {
  /** Who sent it and where, as people read it: `Simon · LIFE-12`. */
  label: string;
  /** What carried it: `board` draws a board, anything else a tray. */
  channel?: string;
}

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

export interface BakeoffCommand {
  text: string;
  exit_code?: number;
  /** What it wrote to stdout and to stderr, where the record tells them apart. */
  stdout?: string;
  stderr?: string;
  /** Both together, in the order written: all an older record has. */
  output?: string;
  /** What it sent to /dev/null (`2>/dev/null`), by the stream it went to. */
  discarded?: { stdout?: string; stderr?: string; truncated?: true };
  /**
   * Where else it wrote through a redirection (`> out.txt`, `>> .gitignore`,
   * `2> errors.txt`): the file, whether it was written over or appended to,
   * which stream it was, and how many bytes the command added to it.
   */
  redirects?: {
    path: string;
    mode: "write" | "append";
    fd: "stdout" | "stderr";
    bytes?: number;
    before?: string;
  }[];
  truncated?: true;
  start_time?: string;
  end_time?: string;
}

const THEME = { light: "github-light", dark: "github-dark-dimmed" } as const;

/** A shell variable's expansion: `$k`, `${k}`, `${k:-x}`, `$1`, `$@`. */
const SHELL_VARIABLE = /\$(?:[A-Za-z_]\w*|\{[^}]+\}|[0-9@#?*!$-])/g;

/** A text node with each shell variable in it wrapped in the theme's variable color. */
function withVariables(node: HastContent): HastContent[] {
  if (node.type !== "text" || !node.value.includes("$")) return [node];
  const out: HastContent[] = [];
  let from = 0;
  for (const match of node.value.matchAll(SHELL_VARIABLE)) {
    if (match.index > from) {
      out.push({ type: "text", value: node.value.slice(from, match.index) });
    }
    out.push({
      type: "element",
      tagName: "span",
      // As the highlighter colors every token: light-dark(), which follows the page's color-scheme.
      properties: {
        "data-var": "",
        style: "color:light-dark(#e36209,#f69d50)",
      },
      children: [{ type: "text", value: match[0] }],
    });
    from = match.index + match[0].length;
  }
  if (from < node.value.length) {
    out.push({ type: "text", value: node.value.slice(from) });
  }
  return out;
}

type Part =
  | { kind: "text"; text: string }
  | { kind: "thought"; text: string }
  | { kind: "calls"; calls: Action[] };

/** A turn of the run; `id` is its first step's, `steps` all of its steps' ids. */
type Turn = { id: string; steps: string[] } & (
  | { who: "user"; text: string; via?: MessageVia }
  | { who: "system"; text: string; stepId?: number }
  | { who: "agent"; parts: Part[] }
);

const said = (step: Step) =>
  (step.content ?? [])
    .map((part) =>
      part.action_id === undefined && (part.type ?? "text") === "text"
        ? (part.text ?? "")
        : "",
    )
    .join("")
    .trim();

function addCall(turn: { parts: Part[] }, action: Action) {
  const last = turn.parts.at(-1);
  if (last?.kind === "calls" && last.calls[0]!.name === action.name) {
    last.calls.push(action);
  } else {
    turn.parts.push({ kind: "calls", calls: [action] });
  }
}

function turnsOf(
  steps: Step[],
  nested: boolean,
  skip: ReadonlySet<Step>,
): Turn[] {
  const turns: Turn[] = [];
  for (const [i, step] of steps.entries()) {
    if (skip.has(step)) continue;
    const id = step.step_id === undefined ? `#${i}` : `${step.step_id}`;
    if (step.source === "user") {
      const text = said(step);
      const via = viaOf(step);
      if (text)
        turns.push({ id, steps: [id], who: "user", text, ...(via && { via }) });
      continue;
    }
    if (step.source === "system") {
      const text = nested ? "" : said(step);
      if (text) {
        turns.push({
          id,
          steps: [id],
          who: "system",
          text,
          ...(Number.isInteger(step.step_id) && { stepId: step.step_id! }),
        });
      }
      continue;
    }
    if (step.source !== "agent") continue;
    let turn = turns.at(-1);
    if (turn?.who !== "agent") {
      turn = { id, steps: [], who: "agent", parts: [] };
      turns.push(turn);
    }
    turn.steps.push(id);
    const actions = new Map(
      (step.actions ?? []).map((action) => [action.action_id, action]),
    );
    for (const part of step.content ?? []) {
      const action =
        part.action_id === undefined ? undefined : actions.get(part.action_id);
      if (action) {
        addCall(turn, action);
        actions.delete(action.action_id);
      } else if (
        part.action_id === undefined &&
        (part.type ?? "text") === "text" &&
        part.text?.trim()
      ) {
        turn.parts.push({ kind: "text", text: part.text.trim() });
      } else if (part.reasoning?.text?.trim()) {
        turn.parts.push({ kind: "thought", text: part.reasoning.text.trim() });
      }
    }
    for (const action of actions.values()) addCall(turn, action);
  }
  return turns;
}

const capitalize = (word: string) => word[0]!.toUpperCase() + word.slice(1);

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

/** The id a subagent call gave the agent it started: recorded, or in what the call returned (`agentId: …`). */
const agentIdOf = (action: Action) =>
  action.canonical?.subagent?.agent_identifier ??
  /\bagentId:\s*([\w-]+)|"agent_id"\s*:\s*"([\w-]+)"/
    .exec(outputOf(action))
    ?.slice(1)
    .find(Boolean);

function agentsOf(document: TrajectoryDocument): Map<string, string> {
  const agents = new Map<string, string>();
  for (const entry of document.trajectories) {
    for (const step of entry.steps) {
      for (const action of step.actions ?? []) {
        if (kindOf(action) !== "task") continue;
        const id = agentIdOf(action);
        const name =
          str(action.arguments?.["description"]) ??
          action.canonical?.subagent?.agent_name ??
          argOf(action, "message")?.split("\n", 1)[0]?.slice(0, 60);
        if (id && name) agents.set(id, name);
      }
    }
  }
  return agents;
}

/** An agent by its id: the description it was started with, else its short id. */
const agentName = (id: string, agents: ReadonlyMap<string, string>) =>
  // A Claude Code agent id (`a` and 16 hex digits) as its tools say it: the first 7.
  agents.get(id) ?? (/^a[0-9a-f]{16}$/.test(id) ? id.slice(0, 7) : id);

/**
 * The last task notification for each call that started a task, from every
 * step that says one, with when it came; and when each call started.
 */
function noticesOf(document: TrajectoryDocument): {
  notices: Map<string, TaskNotice[]>;
  started: Map<string, number>;
} {
  const notices = new Map<string, TaskNotice[]>();
  const started = new Map<string, number>();
  for (const entry of document.trajectories) {
    for (const step of entry.steps) {
      for (const action of step.actions ?? []) {
        const at = trajectoryTime(action.start_time ?? step.start_time);
        if (at !== undefined) started.set(action.action_id, at);
      }
      const text = said(step);
      if (!text.includes("<task-notification>")) continue;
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
  }
  return { notices, started };
}

const skillNameOf = (action: Action) =>
  action.canonical?.skill_activate?.skill_name ??
  argOf(action, "skill", "name");

/** What a skill call loaded: the skill's description from the agent's metadata, and its instructions. */
interface SkillLoad {
  description?: string | undefined;
  instructions?: string | undefined;
}

/** Claude Code loads a skill's instructions as the next message after its call, headed by this line. */
const SKILL_BASE = /^Base directory for this skill: [^\n]*\n*/;

/** What each skill call loaded, by the call's id, and the steps that carried the instructions, drawn with their call instead. */
function skillsOf(document: TrajectoryDocument) {
  const loads = new Map<string, SkillLoad>();
  const steps = new Set<Step>();
  for (const entry of document.trajectories) {
    const known = entry.trajectory.agent?.skills ?? [];
    let waiting: Action[] = [];
    for (const step of entry.steps) {
      if (step.source === "agent") {
        waiting = (step.actions ?? []).filter(
          (action) => kindOf(action) === "skill",
        );
        for (const action of waiting) {
          const name = skillNameOf(action);
          loads.set(action.action_id, {
            description: known.find((skill) => skill.name === name)
              ?.description,
          });
        }
        continue;
      }
      const text = said(step);
      const action = waiting[0];
      if (!action || !SKILL_BASE.test(text)) continue;
      waiting = waiting.slice(1);
      loads.get(action.action_id)!.instructions = text.replace(SKILL_BASE, "");
      steps.add(step);
    }
  }
  return { loads, steps };
}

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

/** Where a subagent stands, and for how long: running until its output (or, in the background, a notification) says it ended. */
interface TaskState {
  state: "running" | "done" | "failed";
  /** A failure's own word (`killed`), when a notification gives one. */
  word?: string;
  /** How long it ran, once it ended, where the trace says. */
  ms?: number;
  /** When it started (ms since the epoch), where the trace says. */
  since?: number;
}

const DONE_WORDS = new Set(["completed", "done", "success"]);

/**
 * A notification from a subagent that stopped without finishing: it waits on
 * background work of its own (Claude Code says so in the summary, the status
 * still "completed"), and notifies again when it ends.
 */
const isInterim = (notice: TaskNotice) =>
  /\b(?:is waiting on|is still running)\b/i.test(notice.summary ?? "");

function taskStateOf(
  action: Action,
  notice: TaskNotice | undefined,
  since: number | undefined,
): TaskState {
  const at = since === undefined ? {} : { since };
  const ended = (end: number | undefined) =>
    since !== undefined && end !== undefined && end >= since
      ? { ms: end - since }
      : {};
  if (trajectoryActionFailed(action))
    return {
      state: "failed",
      ...at,
      ...ended(trajectoryTime(action.end_time)),
    };
  if (!notice || isInterim(notice)) {
    if (notice || isBackground(action) || !outputOf(action))
      return { state: "running", ...at };
    return { state: "done", ...at, ...ended(trajectoryTime(action.end_time)) };
  }
  const usage = notice.usage
    ? /<duration_ms>\s*(\d+)|duration_ms\s*:\s*(\d+)/.exec(notice.usage)
    : null;
  const ms = usage ? Number(usage[1] ?? usage[2]) : undefined;
  const status = notice.status?.toLowerCase();
  const time = ms !== undefined ? { ms } : ended(notice.at);
  return status === undefined || DONE_WORDS.has(status)
    ? { state: "done", ...at, ...time }
    : { state: "failed", word: notice.status!, ...at, ...time };
}

/** Now, again each second while `live`. */
function useNow(live: boolean): number {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    if (!live) return;
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, [live]);
  return now;
}

/** A day: a task "running" longer is one whose end the trace doesn't hold, not one to time. */
const DAY_MS = 86_400_000;

const TASK_CHIP: Record<TaskState["state"], string> = {
  running: "text-muted-foreground border-border",
  done: "text-emerald-600 dark:text-emerald-400 border-emerald-600/30 dark:border-emerald-400/30",
  failed:
    "text-red-600 dark:text-red-400 border-red-600/30 dark:border-red-400/30",
};

/** A subagent's state as a chip: running for how long so far, or done or failed after how long. */
function TaskChip({ task }: { task: TaskState }) {
  const now = useNow(task.state === "running" && task.since !== undefined);
  const ms =
    task.state === "running"
      ? task.since === undefined
        ? undefined
        : now - task.since
      : task.ms;
  return (
    <span
      data-slot="trajectory-transcript-task-state"
      data-state={task.state}
      className={cn(
        "ms-2 inline-flex items-center gap-1 rounded-full border px-1.5 align-[1px] text-[11px] leading-4 whitespace-nowrap",
        TASK_CHIP[task.state],
      )}
    >
      {task.state === "running" ? (
        <span
          aria-hidden
          className="size-1.5 animate-pulse rounded-full bg-current"
        />
      ) : null}
      {task.word ?? task.state}
      {ms !== undefined && ms >= 0 && ms < DAY_MS
        ? ` · ${formatDuration(task.state === "running" ? Math.floor(ms / 1000) * 1000 : ms)}`
        : null}
    </span>
  );
}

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

/** A SendMessage call's words, when they are text. */
const messageOf = (action: Action) =>
  str(action.arguments?.["message"]) ?? str(action.arguments?.["content"]);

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

type CallState = "done" | "failed" | "unknown";

const stateOf = (action: Action): CallState =>
  trajectoryActionFailed(action)
    ? "failed"
    : action.output || action.end_time
      ? "done"
      : "unknown";

const STATE_COLOR: Record<CallState, string> = {
  done: "text-emerald-600 dark:text-emerald-400",
  failed: "text-red-600 dark:text-red-400",
  unknown: "text-muted-foreground",
};

interface Response {
  action: Action;
  command?: BakeoffCommand;
  pipedTo?: string | undefined;
  cwd?: string | undefined;
}

/**
 * A step the transcript draws with its generic view, for its host to notice
 * what it has no view for: a tool it doesn't know (`tool`), a tool output it
 * shows as raw JSON (`output`), or a system row that is raw markup (`system`,
 * named by its tag). Each kind and name is reported once per transcript.
 */
export interface TrajectoryFallback {
  kind: "tool" | "output" | "system";
  name: string;
  action_id?: string;
  step_id?: number;
}

interface TranscriptContextValue {
  lineage: TrajectoryLineage;
  /** Says a generic view drew something (TrajectoryFallback), once per kind and name per transcript; `when` is asked only if it would be told. */
  fallback: (fallback: TrajectoryFallback, when?: () => boolean) => void;
  /** Each subagent the run started, by its id: the description it was started with. */
  agents: ReadonlyMap<string, string>;
  /** The ids of the run's calls, for a notification to point back at its call. */
  calls: ReadonlyMap<string, readonly string[]>;
  /** The task notifications for each call that started a task, by the call's id, in the order they came. */
  notices: ReadonlyMap<string, readonly TaskNotice[]>;
  /** When each call started (ms since the epoch), by its id, where the trace says. */
  started: ReadonlyMap<string, number>;
  /** What each skill call loaded, by the call's id, and the steps that carried it. */
  skills: {
    loads: ReadonlyMap<string, SkillLoad>;
    steps: ReadonlySet<Step>;
  };
  /** The element that scrolls: a response stays inside it. */
  scroller: HTMLDivElement | null;
}

const TranscriptContext = createContext<TranscriptContextValue | null>(null);

const useTranscript = () => {
  const value = useContext(TranscriptContext);
  if (!value) {
    throw new Error(
      "TrajectoryTranscript parts render inside TrajectoryTranscript",
    );
  }
  return value;
};

/**
 * A recorded run as a chat: the person's prompt, then the agent's turn as a
 * timeline of icons beside one text column (what it said, what it thought,
 * and each tool call), closed by the run's totals. A click on a call opens
 * what came back in a popover under it.
 */
export function TrajectoryTranscript({
  document,
  className,
  onFallback,
  ...props
}: Omit<ComponentProps<"div">, "children"> & {
  document: TrajectoryDocument;
  /** Hears each step drawn with a generic view (TrajectoryFallback), once per kind and name per transcript. */
  onFallback?: (fallback: TrajectoryFallback) => void;
}) {
  const lineage = useMemo(() => trajectoryLineage(document), [document]);
  const [scroller, setScroller] = useState<HTMLDivElement | null>(null);
  const agents = useMemo(() => agentsOf(document), [document]);
  const { notices, started } = useMemo(() => noticesOf(document), [document]);
  const skills = useMemo(() => skillsOf(document), [document]);
  // The calls a notification can point back at: the shown run's and its subagents', each with the subagent calls
  // (outermost first) that hold it, to open before it can be shown.
  const calls = useMemo(() => {
    const within = new Map<string, string[]>();
    const walk = (entry: TrajectoryWithSteps, outer: string[]) => {
      for (const step of lineage.ownSteps.get(entry.trajectory_id) ??
        entry.steps) {
        for (const action of step.actions ?? []) {
          within.set(action.action_id, outer);
          const children = lineage.byAction.get(
            trajectoryActionKey(entry.trajectory_id, action.action_id),
          );
          children?.forEach((child) =>
            walk(child, [...outer, action.action_id]),
          );
        }
      }
    };
    if (lineage.roots[0]) walk(lineage.roots[0], []);
    return within;
  }, [lineage]);
  const heard = useRef(onFallback);
  useInsertionEffect(() => {
    heard.current = onFallback;
  }, [onFallback]);
  const reported = useRef(new Set<string>());
  const fallback = useCallback(
    (f: TrajectoryFallback, when?: () => boolean) => {
      const key = `${f.kind}\0${f.name}`;
      if (!heard.current || reported.current.has(key)) return;
      if (when && !when()) return;
      reported.current.add(key);
      heard.current(f);
    },
    [],
  );
  const context = useMemo<TranscriptContextValue>(
    () => ({
      lineage,
      agents,
      calls,
      notices,
      started,
      skills,
      scroller,
      fallback,
    }),
    [lineage, agents, calls, notices, started, skills, scroller, fallback],
  );
  const root = lineage.roots[0];
  const model =
    root?.trajectory.agent?.model ??
    root?.steps.find((step) => step.model)?.model;
  const totals = useMemo(() => trajectoryTotals(document), [document]);
  const status = root?.trajectory.status;
  useEdgeFades(scroller);

  return (
    <TranscriptContext.Provider value={context}>
      <div
        ref={setScroller}
        data-slot="trajectory-transcript"
        className={cn(
          "@container min-h-0 overflow-x-hidden overflow-y-auto [mask-image:linear-gradient(to_bottom,transparent,black_var(--fade-above),black_calc(100%-var(--fade-below)),transparent)] [--fade-above:0px] [--fade-below:0px] data-[above]:[--fade-above:40px] data-[below]:[--fade-below:40px]",
          className,
        )}
        {...props}
      >
        <ol className="text-foreground mx-auto flex w-full max-w-[600px] flex-col gap-4 px-4 py-14 text-sm leading-[1.55]">
          {root ? (
            <Turns
              entry={root}
              header={
                model?.name ? (
                  <ModelHeader
                    claude={model.name.startsWith("claude-")}
                    name={modelName(model.name)}
                    effort={
                      model.reasoning_effort === undefined
                        ? undefined
                        : (EFFORTS[model.reasoning_effort] ??
                          model.reasoning_effort)
                    }
                  />
                ) : undefined
              }
            />
          ) : (
            <li className="text-muted-foreground">No steps recorded.</li>
          )}
          {root ? <Totals totals={totals} status={status} /> : null}
        </ol>
      </div>
    </TranscriptContext.Provider>
  );
}

function useEdgeFades(node: HTMLDivElement | null) {
  useEffect(() => {
    if (!node) return;
    const update = () => {
      const above = node.scrollTop > 0;
      const below = node.scrollTop + node.clientHeight < node.scrollHeight - 1;
      if (above) node.dataset["above"] = "";
      else delete node.dataset["above"];
      if (below) node.dataset["below"] = "";
      else delete node.dataset["below"];
    };
    update();
    node.addEventListener("scroll", update, { passive: true });
    const observer = new ResizeObserver(update);
    observer.observe(node);
    for (const child of node.children) observer.observe(child);
    return () => {
      node.removeEventListener("scroll", update);
      observer.disconnect();
    };
  }, [node]);
}

function Turns({
  entry,
  header,
  nested = false,
}: {
  entry: TrajectoryWithSteps;
  header?: ReactNode;
  nested?: boolean;
}) {
  const { lineage, skills } = useTranscript();
  const steps = lineage.ownSteps.get(entry.trajectory_id) ?? entry.steps;
  const turns = useMemo(
    () => turnsOf(steps, nested, skills.steps),
    [steps, nested, skills],
  );
  // A turn keeps the key its steps had: earlier agent steps that load above join the first turn without remounting it.
  const keyOf = useRef(new Map<string, string>());
  const keys = turns.map((turn) => {
    const key =
      turn.steps.map((id) => keyOf.current.get(id)).find(Boolean) ?? turn.id;
    for (const id of turn.steps) keyOf.current.set(id, key);
    return key;
  });
  const cwd = trajectoryCwd(entry);
  const firstAgent = turns.findIndex((turn) => turn.who === "agent");

  return turns.map((turn, i) =>
    turn.who === "system" ? (
      <SystemRow
        key={`system-${keys[i]}`}
        text={turn.text}
        {...(turn.stepId !== undefined && { stepId: turn.stepId })}
      />
    ) : turn.who === "user" ? (
      nested ? null : turn.via ? (
        <li
          key={keys[i]}
          aria-label="Message"
          className="border-border max-w-[85%] min-w-0 self-end rounded-2xl border px-3.5 py-2.5"
        >
          <p className="text-muted-foreground mb-1 flex min-w-0 items-center gap-1.5 text-[12.5px]">
            {turn.via.channel === "board" ? (
              <SquareKanbanIcon className={ICON} strokeWidth={1.5} />
            ) : (
              <InboxIcon className={ICON} strokeWidth={1.5} />
            )}
            <span className="truncate">{turn.via.label}</span>
          </p>
          <Markdown text={turn.text} />
        </li>
      ) : (
        <li
          key={keys[i]}
          aria-label="Prompt"
          className="bg-muted max-w-[85%] min-w-0 self-end rounded-2xl px-3.5 py-2.5"
        >
          <Markdown text={turn.text} />
        </li>
      )
    ) : (
      <li
        key={keys[i]}
        aria-label="Agent"
        className="flex min-w-0 flex-col gap-1.5"
      >
        {i === firstAgent ? header : null}
        {turn.parts.map((part, j) =>
          part.kind === "text" ? (
            <Block
              key={j}
              quiet
              icon={<MessageSquareIcon className={ICON} strokeWidth={1.5} />}
            >
              <Markdown text={part.text} />
            </Block>
          ) : part.kind === "thought" ? (
            <Block
              key={j}
              quiet
              icon={<BrainIcon className={ICON} strokeWidth={1.5} />}
            >
              <Thought text={part.text} />
            </Block>
          ) : (
            <Calls key={j} calls={part.calls} entry={entry} cwd={cwd} />
          ),
        )}
      </li>
    ),
  );
}

const ICON = "size-3.5 shrink-0";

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

/** Context Claude Code adds to the conversation for the model, in `<system-reminder>`. */
interface Reminder {
  reminder: string;
}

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

function TaskNoticeRow({ notice }: { notice: TaskNotice }) {
  const { calls, scroller } = useTranscript();
  const status = notice.status?.toLowerCase();
  const failed =
    status !== undefined &&
    status !== "completed" &&
    status !== "done" &&
    status !== "success";
  const id = notice.toolUseId;
  const linked = id !== undefined && calls.has(id);
  const showCall = () => {
    // A shell call's row is its button; any other call's row holds one.
    const rowOf = (callId: string) => {
      const target = scroller?.querySelector<HTMLElement>(
        `[data-action-id="${CSS.escape(callId)}"]`,
      );
      return target?.matches("button")
        ? target
        : (target?.querySelector<HTMLElement>("button") ?? undefined);
    };
    // A subagent's call shows once the calls that hold it are open: open each, outermost first, then focus it.
    const open = (outer: readonly string[]) => {
      const [next, ...rest] = outer;
      if (next === undefined) {
        const row = id === undefined ? undefined : rowOf(id);
        row?.scrollIntoView?.({ block: "center", behavior: "smooth" });
        row?.focus({ preventScroll: true });
        return;
      }
      const holder = rowOf(next);
      if (holder?.getAttribute("aria-expanded") === "false") holder.click();
      requestAnimationFrame(() => open(rest));
    };
    open(id === undefined ? [] : (calls.get(id) ?? []));
  };
  return (
    <li aria-label="Task notification" className="min-w-0">
      <Block quiet icon={<BotIcon className={ICON} strokeWidth={1.5} />}>
        <p className="text-[12.5px] break-words">
          {notice.summary ?? `Task ${notice.status ?? "finished"}`}
          {failed ? (
            <span
              data-slot="trajectory-transcript-notice-status"
              className={cn("ms-1.5", STATE_COLOR.failed)}
            >
              {notice.status}
            </span>
          ) : null}
          {linked ? (
            <button
              type="button"
              onClick={showCall}
              className="text-muted-foreground hover:text-foreground focus-visible:ring-ring ms-1.5 rounded-sm underline-offset-2 outline-none hover:underline focus-visible:ring-1"
            >
              Show call
            </button>
          ) : null}
        </p>
        {/* A notice whose call the trace holds is a pointer back to it: its result shows in the call's response. */}
        {notice.result && !linked ? (
          <div className="mt-1">
            <Folded text={notice.result} toggle={false} />
          </div>
        ) : null}
        {notice.usage && !linked ? (
          <p className="text-muted-foreground mt-1 text-[11.5px]">
            {usageLine(notice.usage)}
          </p>
        ) : null}
      </Block>
    </li>
  );
}

function SystemRow({ text, stepId }: { text: string; stepId?: number }) {
  const segments = useMemo(() => segmentsOf(text), [text]);
  return segments.map((segment, i) =>
    typeof segment === "string" ? (
      <SystemText key={i} text={segment} stepId={stepId} />
    ) : "reminder" in segment ? (
      <ReminderRow key={i} text={segment.reminder} />
    ) : (
      <TaskNoticeRow key={i} notice={segment} />
    ),
  );
}

/** A system reminder: one quiet line, what it told the model on a click. */
function ReminderRow({ text }: { text: string }) {
  const [open, setOpen] = useState(false);
  return (
    <li aria-label="System reminder" className="min-w-0">
      <Block quiet icon={<BellIcon className={ICON} strokeWidth={1.5} />}>
        {text ? (
          <>
            <button
              type="button"
              aria-expanded={open}
              {...(open && { "data-open": "" })}
              onClick={() => setOpen((was) => !was)}
              className="focus-visible:ring-ring block w-full min-w-0 rounded-sm text-start text-[12.5px] outline-none focus-visible:ring-1"
            >
              System reminder
            </button>
            {open ? (
              <p className="text-muted-foreground mt-1 text-[12.5px] break-words whitespace-pre-wrap">
                {text}
              </p>
            ) : null}
          </>
        ) : (
          <p className="text-[12.5px]">System reminder</p>
        )}
      </Block>
    </li>
  );
}

function SystemText({
  text,
  stepId,
}: {
  text: string;
  stepId?: number | undefined;
}) {
  const [open, setOpen] = useState(false);
  const { fallback } = useTranscript();
  const tag = /^\s*<([A-Za-z][\w:-]*)/.exec(text)?.[1];
  useEffect(() => {
    if (!tag) return;
    fallback({
      kind: "system",
      name: tag,
      ...(stepId !== undefined && { step_id: stepId }),
    });
  }, [tag, stepId, fallback]);
  const [first = "", ...more] = text.split("\n");
  return (
    <li aria-label="System" className="min-w-0">
      <Block quiet icon={<BellIcon className={ICON} strokeWidth={1.5} />}>
        {more.length === 0 ? (
          <p className="text-[12.5px] break-words">{first}</p>
        ) : (
          <>
            <button
              type="button"
              aria-expanded={open}
              {...(open && { "data-open": "" })}
              onClick={() => setOpen((was) => !was)}
              className={cn(
                "focus-visible:ring-ring block w-full min-w-0 rounded-sm text-start text-[12.5px] outline-none focus-visible:ring-1",
                open ? "break-words" : "truncate",
              )}
            >
              {first}
            </button>
            {open ? (
              <p className="text-muted-foreground mt-1 text-[12.5px] break-words whitespace-pre-wrap">
                {more.join("\n")}
              </p>
            ) : null}
          </>
        )}
      </Block>
    </li>
  );
}

function ModelHeader({
  claude,
  name,
  effort,
}: {
  claude: boolean;
  name: string;
  effort: string | undefined;
}) {
  return (
    <p className="flex items-center gap-2 @min-[40rem]:-ms-9">
      <span
        aria-hidden
        className="bg-muted grid size-7 shrink-0 place-items-center rounded-full text-sm text-orange-700 dark:text-orange-300"
      >
        {claude ? <ClaudeMark /> : "✳"}
      </span>
      <span className="font-medium">{name}</span>
      {effort ? (
        <span className="text-muted-foreground -ms-1 text-[12.5px]">
          · {effort}
        </span>
      ) : null}
    </p>
  );
}

function Block({
  icon,
  quiet = false,
  children,
}: {
  icon: ReactNode;
  quiet?: boolean;
  children: ReactNode;
}) {
  return (
    <div
      className={cn(
        "grid grid-cols-[14px_minmax(0,1fr)] items-start gap-3",
        quiet &&
          "opacity-[0.48] transition-opacity duration-150 focus-within:opacity-100 hover:opacity-100 has-[[data-open]]:opacity-100",
      )}
    >
      <span
        className={cn(
          "flex h-[1lh] items-center",
          quiet ? "text-foreground" : "text-muted-foreground",
        )}
      >
        {icon}
      </span>
      <div className="min-w-0">{children}</div>
    </div>
  );
}

function Totals({
  totals,
  status,
}: {
  totals: ReturnType<typeof trajectoryTotals>;
  status: string | undefined;
}) {
  const line = [
    totals.total_duration_ms === undefined
      ? undefined
      : `Worked for ${formatDuration(totals.total_duration_ms)}`,
    totals.total_steps === undefined
      ? undefined
      : `${totals.total_steps} ${totals.total_steps === 1 ? "step" : "steps"}`,
    trajectoryTokenSides(totals.total_input_tokens, totals.total_output_tokens),
    totals.total_cost_usd === undefined
      ? undefined
      : formatCostUsd(totals.total_cost_usd),
  ].filter((fact) => fact !== undefined);
  if (line.length === 0) return null;
  const failed =
    status === "failed" ||
    status === "cancelled" ||
    status === "max_steps" ||
    status === "context_limit";
  const ended = status !== "running" && status !== "interrupted";
  return (
    <li
      aria-label="The run"
      data-status={failed ? "failed" : ended ? "done" : status}
      className="text-foreground text-xs opacity-[0.48] transition-opacity duration-150 hover:opacity-100"
    >
      <Block
        icon={
          failed ? (
            <XIcon className={cn(ICON, STATE_COLOR.failed)} strokeWidth={1.5} />
          ) : ended ? (
            <CheckIcon
              className={cn(
                ICON,
                "text-emerald-600/70 dark:text-emerald-400/70",
              )}
              strokeWidth={1.5}
            />
          ) : (
            <CircleIcon className={ICON} strokeWidth={1.5} />
          )
        }
      >
        {line.join(" · ")}
      </Block>
    </li>
  );
}

/** Claude's mark, in its own color. */
const ClaudeMark = () => (
  <svg width="16" height="16" viewBox="0 0 24 24" fill="#D97757">
    <path d="m4.7144 15.9555 4.7174-2.6471.079-.2307-.079-.1275h-.2307l-.7893-.0486-2.6956-.0729-2.3375-.0971-2.2646-.1214-.5707-.1215-.5343-.7042.0546-.3522.4797-.3218.686.0608 1.5179.1032 2.2767.1578 1.6514.0972 2.4468.255h.3886l.0546-.1579-.1336-.0971-.1032-.0972L6.973 9.8356l-2.55-1.6879-1.3356-.9714-.7225-.4918-.3643-.4614-.1578-1.0078.6557-.7225.8803.0607.2246.0607.8925.686 1.9064 1.4754 2.4893 1.8336.3643.3035.1457-.1032.0182-.0728-.164-.2733-1.3539-2.4467-1.445-2.4893-.6435-1.032-.17-.6194c-.0607-.255-.1032-.4674-.1032-.7285L6.287.1335 6.6997 0l.9957.1336.419.3642.6192 1.4147 1.0018 2.2282 1.5543 3.0296.4553.8985.2429.8318.091.255h.1579v-.1457l.1275-1.706.2368-2.0947.2307-2.6957.0789-.7589.3764-.9107.7468-.4918.5828.2793.4797.686-.0668.4433-.2853 1.8517-.5586 2.9021-.3643 1.9429h.2125l.2429-.2429.9835-1.3053 1.6514-2.0643.7286-.8196.85-.9046.5464-.4311h1.0321l.759 1.1293-.34 1.1657-1.0625 1.3478-.8804 1.1414-1.2628 1.7-.7893 1.36.0729.1093.1882-.0183 2.8535-.607 1.5421-.2794 1.8396-.3157.8318.3886.091.3946-.3278.8075-1.967.4857-2.3072.4614-3.4364.8136-.0425.0304.0486.0607 1.5482.1457.6618.0364h1.621l3.0175.2247.7892.522.4736.6376-.079.4857-1.2142.6193-1.6393-.3886-3.825-.9107-1.3113-.3279h-.1822v.1093l1.0929 1.0686 2.0035 1.8092 2.5075 2.3314.1275.5768-.3218.4554-.34-.0486-2.2039-1.6575-.85-.7468-1.9246-1.621h-.1275v.17l.4432.6496 2.3436 3.5214.1214 1.0807-.17.3521-.6071.2125-.6679-.1214-1.3721-1.9246L14.38 17.959l-1.1414-1.9428-.1397.079-.674 7.2552-.3156.3703-.7286.2793-.6071-.4614-.3218-.7468.3218-1.4753.3886-1.9246.3157-1.53.2853-1.9004.17-.6314-.0121-.0425-.1397.0182-1.4328 1.9672-2.1796 2.9446-1.7243 1.8456-.4128.164-.7164-.3704.0667-.6618.4008-.5889 2.386-3.0357 1.4389-1.882.929-1.0868-.0062-.1579h-.0546l-6.3385 4.1164-1.1293.1457-.4857-.4554.0608-.7467.2307-.2429 1.9064-1.3114Z" />
  </svg>
);

/** Whether text inside `node` is selected: the click that ends a drag-select is no toggle. */
function selectingIn(node: Node): boolean {
  const selection = window.getSelection();
  if (!selection || selection.isCollapsed || !selection.rangeCount)
    return false;
  return selection.getRangeAt(0).intersectsNode(node);
}

/**
 * What makes folded text unfold, and fold again, on a click on it, or Enter
 * or Space while it has focus: a thinking summary, long folded markdown. A
 * click on a link in it opens the link, and the click that ends a
 * drag-select in it leaves it as it is.
 */
const unfolds = (open: boolean, setOpen: (open: boolean) => void) => ({
  role: "button",
  tabIndex: 0,
  "aria-expanded": open,
  onClick: (event: MouseEvent) => {
    // Text selected in it (a drag-select ends in a click) stays selected.
    if (
      (event.target as Element).closest("a") ||
      selectingIn(event.currentTarget)
    )
      return;
    setOpen(!open);
  },
  onKeyDown: (event: KeyboardEvent) => {
    if (event.target !== event.currentTarget) return;
    if (event.key === "Enter" || event.key === " ") {
      event.preventDefault();
      setOpen(!open);
    }
  },
});
/** Folded text's focus ring: keyboard focus only. */
const UNFOLDS = "focus-visible:ring-ring outline-none focus-visible:ring-1";

/**
 * A summary of the agent's thinking: its first two lines, the rest on a
 * click. Only a summary the two lines cut short is a button (measured again
 * when the column's width changes); one that fits is text.
 */
function Thought({ text }: { text: string }) {
  const [open, setOpen] = useState(false);
  const [cut, setCut] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const node = ref.current;
    if (!node || open) return;
    const measure = () => setCut(node.scrollHeight > node.clientHeight + 1);
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(node);
    return () => observer.disconnect();
  }, [open, text]);
  const expandable = cut || open;
  return (
    <div
      ref={ref}
      data-open={open || undefined}
      {...(expandable && unfolds(open, setOpen))}
      className={cn(
        "text-foreground w-full rounded-sm text-start text-[0.92em] whitespace-pre-wrap italic",
        expandable && UNFOLDS,
        !open && "line-clamp-2",
      )}
    >
      {text}
    </div>
  );
}

const MARKDOWN =
  "min-w-0 break-words [&_a]:underline [&_a]:underline-offset-2 [&_blockquote]:border-s-2 [&_blockquote]:ps-3 [&_h1]:font-semibold [&_h2]:font-semibold [&_h3]:font-semibold [&_hr]:border-border [&_li+li]:mt-1 [&_ol]:list-decimal [&_ol]:ps-5 [&_ul]:list-disc [&_ul]:ps-5 [&>*+*]:mt-2.5 [&_:not(pre)>code]:bg-foreground/[0.06] [&_:not(pre)>code]:rounded-sm [&_:not(pre)>code]:px-1 [&_:not(pre)>code]:py-px [&_:not(pre)>code]:font-mono [&_:not(pre)>code]:text-[0.9em]";

/** Only absolute http(s) and mailto links: a run's text is someone else's words. */
const safeUrl = (url: string) =>
  /^(?:https?:|mailto:)/i.test(url.trim()) ? url : "";

/** Whether a Markdown element sits inside a link, where an image can't be another one. */
const InLink = createContext(false);

/** A remote image would tell the run's author who opened it: a link instead, or text inside a link. */
function MarkdownImage({
  src,
  alt,
}: {
  src?: string | undefined;
  alt?: string | undefined;
}) {
  const inLink = useContext(InLink);
  return typeof src === "string" && src && !inLink ? (
    <a href={src} target="_blank" rel="noopener noreferrer">
      {alt || src}
    </a>
  ) : (
    <span>{alt || (inLink ? "image" : "")}</span>
  );
}

const markdownComponents: Components = {
  a: ({ node: _node, href, children, ...props }) =>
    href ? (
      <a {...props} href={href} target="_blank" rel="noopener noreferrer">
        <InLink.Provider value>{children}</InLink.Provider>
      </a>
    ) : (
      <span>{children}</span>
    ),
  img: ({ src, alt }) => (
    <MarkdownImage src={typeof src === "string" ? src : undefined} alt={alt} />
  ),
  pre: ({ children }) => {
    const code = children as ReactElement<{
      className?: string;
      children?: ReactNode;
    }>;
    const language = /language-([\w+#.-]+)/.exec(
      code.props?.className ?? "",
    )?.[1];
    return (
      <SyntaxHighlighter
        code={String(code.props?.children ?? "")}
        language={language ?? "text"}
        theme={THEME}
        className={BOXED_CODE}
      />
    );
  },
  table: ({ children }) => (
    <div className="overflow-x-auto">
      <table className="w-full border-collapse text-[13px] [&_td]:border-b [&_td]:py-1 [&_td]:pe-3 [&_td]:align-top [&_th]:border-b [&_th]:py-1 [&_th]:pe-3 [&_th]:text-start [&_th]:font-medium">
        {children}
      </table>
    </div>
  ),
};

const BOXED_CODE =
  "[&_pre]:rounded-md! [&_pre]:border-t! [&_pre]:px-3! [&_pre]:py-2.5! [&_pre]:text-[12.5px]!";

/** GFM, but only `~~text~~` strikes through: a run's text is full of `~/path` and `~5 min`. */
const REMARK_PLUGINS: Options["remarkPlugins"] = [
  [remarkGfm, { singleTilde: false }],
];

const Markdown = memo(function Markdown({ text }: { text: string }) {
  return (
    <div className={MARKDOWN}>
      <ReactMarkdown
        remarkPlugins={REMARK_PLUGINS}
        components={markdownComponents}
        urlTransform={safeUrl}
        skipHtml
      >
        {text}
      </ReactMarkdown>
    </div>
  );
});

function Calls({
  calls,
  entry,
  cwd,
}: {
  calls: Action[];
  entry: TrajectoryWithSteps;
  cwd: string | undefined;
}) {
  return (
    <div className="flex flex-col gap-0.5">
      {calls.map((action) =>
        shellCommandOf(action) !== undefined ? (
          <ShellCommand key={action.action_id} action={action} cwd={cwd} />
        ) : (
          <ToolCall
            key={action.action_id}
            action={action}
            entry={entry}
            cwd={cwd}
          />
        ),
      )}
    </div>
  );
}

type ToolKind =
  | "shell"
  | "read"
  | "write"
  | "edit"
  | "glob"
  | "grep"
  | "list"
  | "fetch"
  | "search"
  | "todo"
  | "task"
  | "agents"
  | "mcp"
  | "stdin"
  | "timer"
  | "background"
  | "ask"
  | "skill"
  | "other";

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

const toolName = (action: Action) => action.name?.toLowerCase();

/** The first of `keys` that is a string among an action's arguments: harnesses spell the same argument differently. */
const argOf = (action: Action, ...keys: string[]) => {
  const args = action.arguments ?? {};
  for (const key of keys) {
    const value = args[key];
    if (typeof value === "string") return value;
  }
  return undefined;
};

function shellCommandOf(action: Action): string | undefined {
  return (
    action.canonical?.shell_command?.command ??
    (kindOf(action) === "shell"
      ? argOf(action, "command", "CommandLine", "cmd")
      : undefined)
  );
}

const KIND_ICON: Record<ToolKind, LucideIcon> = {
  shell: TerminalIcon,
  read: FileTextIcon,
  write: FilePlusIcon,
  edit: FilePenIcon,
  glob: FolderSearchIcon,
  grep: TextSearchIcon,
  list: FolderIcon,
  fetch: GlobeIcon,
  search: SearchIcon,
  todo: ListTodoIcon,
  task: BotIcon,
  agents: BotIcon,
  mcp: PlugIcon,
  stdin: KeyboardIcon,
  timer: TimerIcon,
  background: LayersIcon,
  ask: MessageCircleQuestionIcon,
  skill: BookOpenTextIcon,
  other: WrenchIcon,
};

const str = (value: unknown) => (typeof value === "string" ? value : undefined);
const num = (value: unknown) => (typeof value === "number" ? value : undefined);

/** macOS's /tmp and /var are /private/tmp and /private/var: one path either way. */
const unprivate = (path: string) =>
  path.replace(/^\/private(?=\/(?:tmp|var)(?:\/|$))/, "");

const relative = (path: string | undefined, cwd: string | undefined) => {
  if (path === undefined || !cwd) return path;
  const [p, c] = [unprivate(path), unprivate(cwd)];
  return p === c ? "." : p.startsWith(`${c}/`) ? p.slice(c.length + 1) : path;
};

/**
 * A row's path, drawn short as a command's are (a session's scratchpad as
 * `…`, the home directory as `~`), the whole path on hover and in a copy.
 */
function ShortPaths({ text, whole }: { text: string; whole?: boolean }) {
  return (
    <span onCopy={(event) => copyExact(event, text)}>
      {shortRuns(text, text, 0, whole).map((run) =>
        "path" in run ? (
          <span
            key={run.at}
            title={run.path.title}
            data-short={run.path.shown}
            className="before:content-[attr(data-short)]"
          >
            <span style={{ display: "none" }}>{run.path.hidden}</span>
            {run.rest}
          </span>
        ) : (
          run.text
        ),
      )}
    </span>
  );
}

const countLines = (text: string) =>
  text === "" ? 0 : text.replace(/\n$/, "").split("\n").length;

const plural = (count: number, one: string, many = `${one}s`) =>
  `${count} ${count === 1 ? one : many}`;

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

interface ToolLabel {
  verb: string;
  subject?: string | undefined;
  mono?: boolean;
  /** The subject is one path, spaces and all. */
  path?: boolean;
  meta?: ReactNode;
}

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

/** The files an `apply_patch` body names, in order. */
const patchPathsOf = (action: Action) =>
  [
    ...(patchTextOf(action) ?? "").matchAll(
      /^\*\*\* (?:Update|Add|Delete) File: (.+)$/gm,
    ),
  ].map((match) => match[1]!);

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

function labelOf(
  action: Action,
  cwd: string | undefined,
  agents: ReadonlyMap<string, string>,
): ToolLabel {
  const args = action.arguments ?? {};
  const canonical = action.canonical;
  const kind = kindOf(action);
  const path = relative(filePathOf(action), cwd);
  const output = outputOf(action);
  const outputLines = output ? countLines(output) : undefined;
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
        meta:
          start !== undefined
            ? end !== undefined
              ? `lines ${start}–${end}`
              : `from line ${start}`
            : undefined,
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
        meta: lines === undefined ? undefined : plural(lines, "line"),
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
        meta: (
          <>
            {edits > 1 ? <span>{plural(edits, "edit")} </span> : null}
            {added > 0 ? (
              <span className="text-emerald-600 dark:text-emerald-400">
                +{added}
              </span>
            ) : null}
            {added > 0 && deleted > 0 ? " " : null}
            {deleted > 0 ? (
              <span className="text-red-600 dark:text-red-400">−{deleted}</span>
            ) : null}
          </>
        ),
      };
    }
    case "glob":
      return {
        verb: "Glob",
        subject: str(args["pattern"]) ?? canonical?.file_search?.query ?? path,
        mono: true,
        meta:
          outputLines === undefined ? undefined : plural(outputLines, "file"),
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
          where || outputLines !== undefined ? (
            <>
              {where ? (
                <>
                  in <ShortPaths text={where} whole />
                </>
              ) : null}
              {where && outputLines !== undefined ? " · " : null}
              {outputLines === undefined
                ? null
                : plural(outputLines, content ? "line" : "file")}
            </>
          ) : undefined,
      };
    }
    case "list":
      return {
        verb: "List",
        subject: path ?? ".",
        mono: true,
        path: true,
        meta:
          outputLines === undefined
            ? undefined
            : plural(outputLines, "entry", "entries"),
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
            meta:
              loaded === undefined || loaded.length >= selected.length
                ? undefined
                : loaded.length === 0
                  ? "not found"
                  : `${loaded.length} of ${selected.length} loaded`,
          };
        }
        return {
          verb: "Find tools",
          subject: query === undefined ? undefined : `“${query}”`,
          meta:
            loaded === undefined
              ? undefined
              : loaded.length === 0
                ? "none found"
                : `${loaded.length} loaded`,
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
        meta: todos.length ? `${done} of ${todos.length} done` : undefined,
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
        meta: argOf(action, "subagent_type", "agent_type"),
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
            meta: session === undefined ? undefined : `session ${session}`,
          }
        : {
            verb: "Read terminal",
            meta: session === undefined ? undefined : `session ${session}`,
          };
    }
    case "timer": {
      const seconds = num(args["DurationSeconds"]);
      return {
        verb: "Timer",
        subject: argOf(action, "Prompt", "prompt")?.split("\n", 1)[0],
        meta:
          seconds === undefined ? undefined : formatDuration(seconds * 1000),
      };
    }
    case "background": {
      const verb = argOf(action, "Action", "action") || "list";
      const task = argOf(action, "TaskId", "task_id")?.split("/").at(-1);
      return verb === "list"
        ? {
            verb: "Background tasks",
            meta:
              outputLines === undefined ? undefined : output.split("\n").at(-1),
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
        meta:
          Array.isArray(questions) && questions.length > 1
            ? plural(questions.length, "question")
            : undefined,
      };
    }
    case "skill":
      return {
        verb: "Skill",
        subject: skillNameOf(action),
        mono: true,
        meta: argOf(action, "args"),
      };
    case "mcp": {
      const [, server = str(args["server"]), tool = action.name] =
        /^mcp__(.+?)__(.+)$/.exec(action.name ?? "") ?? [];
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
          ? { verb: "Message to", subject: to, meta: str(args["summary"]) }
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

const ROW =
  "hover:bg-foreground/[0.04] -mx-1.5 grid w-[calc(100%+12px)] grid-cols-[14px_minmax(0,1fr)] items-start gap-3 rounded-md px-1.5 py-[3px] text-start outline-none focus-visible:ring-1 focus-visible:ring-ring dark:hover:bg-foreground/[0.06]";

function ToolCall({
  action,
  entry,
  cwd,
}: {
  action: Action;
  entry: TrajectoryWithSteps;
  cwd: string | undefined;
}) {
  const { lineage, agents, fallback, notices, started } = useTranscript();
  const [expanded, setExpanded] = useState(false);
  const [opened, setOpened] = useState<"row" | "returned">();
  const row = useRef<HTMLButtonElement>(null);
  const returned = useRef<HTMLButtonElement>(null);
  const trigger = opened === "returned" ? returned : row;
  const anchor = useMemo(() => anchorAt(trigger), [trigger]);
  const kind = kindOf(action);
  const Icon = KIND_ICON[kind];
  useEffect(() => {
    if (
      shellCommandOf(action) !== undefined ||
      isSendMessage(action) ||
      isToolSearch(action) ||
      kind === "task" ||
      kind === "agents"
    )
      return;
    const name = action.name ?? "tool";
    const at = { action_id: action.action_id };
    if (kind === "other") fallback({ kind: "tool", name, ...at });
    fallback({ kind: "output", name, ...at }, () => isJson(outputOf(action)));
  }, [action, kind, fallback]);
  const label = labelOf(action, cwd, agents);
  const task =
    kind === "task"
      ? taskStateOf(
          action,
          notices.get(action.action_id)?.at(-1),
          started.get(action.action_id),
        )
      : undefined;
  const failed = trajectoryActionFailed(action);
  const error = failed
    ? (
        action.error?.message ??
        (kind === "shell" ? undefined : outputOf(action))
      )?.split("\n", 1)[0]
    : undefined;
  const children =
    lineage.byAction.get(
      trajectoryActionKey(entry.trajectory_id, action.action_id),
    ) ?? [];
  const todos = kind === "todo" ? todosOf(action) : [];
  const message = isSendMessage(action) ? messageOf(action) : undefined;
  const inlineDiff = useMemo(
    () => (failed ? [] : inlineDiffHunksOf(action, kind)),
    [action, kind, failed],
  );
  const nests = children.length > 0;

  const isRead =
    kind === "read" ||
    kind === "glob" ||
    kind === "grep" ||
    kind === "list" ||
    kind === "fetch" ||
    kind === "search";

  return (
    <div
      data-slot="trajectory-transcript-call"
      data-action-id={action.action_id}
      data-tool={kind}
      data-status={stateOf(action)}
      className={cn(
        "flex min-w-0 flex-col",
        isRead &&
          "opacity-[0.48] transition-opacity duration-150 focus-within:opacity-100 hover:opacity-100",
      )}
    >
      <button
        ref={row}
        type="button"
        aria-haspopup={nests ? undefined : "dialog"}
        aria-expanded={nests ? expanded : opened === "row"}
        onClick={() =>
          nests
            ? setExpanded((value) => !value)
            : setOpened(opened === "row" ? undefined : "row")
        }
        className={ROW}
      >
        <span
          className={cn(
            "flex h-[1lh] items-center",
            failed ? STATE_COLOR.failed : "text-muted-foreground",
          )}
        >
          <Icon className={ICON} strokeWidth={1.5} />
        </span>
        <span className="min-w-0 break-words">
          <span className="font-medium">{label.verb}</span>
          {label.subject ? (
            <>
              {" "}
              <span
                className={cn(
                  "text-foreground/80",
                  label.mono && "font-mono text-[12.5px] break-all",
                )}
              >
                {label.mono ? (
                  <ShortPaths
                    text={label.subject}
                    {...(label.path && { whole: true })}
                  />
                ) : (
                  label.subject
                )}
              </span>
            </>
          ) : null}
          {label.meta ? (
            <span className="text-muted-foreground ms-2 text-xs whitespace-nowrap">
              {label.meta}
            </span>
          ) : null}
          {task ? <TaskChip task={task} /> : null}
          {nests ? (
            <span className="text-muted-foreground ms-2 text-xs">
              {expanded ? "Hide steps" : "Show steps"}
            </span>
          ) : null}
          {error ? (
            <span
              className={cn(
                "block truncate font-mono text-xs",
                STATE_COLOR.failed,
              )}
            >
              {error}
            </span>
          ) : null}
        </span>
      </button>
      {todos.length > 0 ? <Todos todos={todos} /> : null}
      {message !== undefined ? (
        <div className="ms-[26px] mt-0.5 mb-1">
          <Folded text={message} lines={3} />
        </div>
      ) : null}
      {inlineDiff.length > 0 ? (
        <InlineDiff
          hunks={inlineDiff}
          language={languageOf(filePathOf(action))}
        />
      ) : null}
      {nests && expanded ? (
        <ol className="border-border ms-[6px] mt-1 mb-1.5 flex flex-col gap-3 border-s ps-[19px]">
          {children.map((child) => (
            <Turns key={child.trajectory_id} entry={child} nested />
          ))}
          <li>
            <button
              ref={returned}
              type="button"
              aria-haspopup="dialog"
              aria-expanded={opened === "returned"}
              onClick={() =>
                setOpened(opened === "returned" ? undefined : "returned")
              }
              className="text-muted-foreground hover:text-foreground focus-visible:ring-ring rounded-sm text-xs underline-offset-2 outline-none hover:underline focus-visible:ring-1"
            >
              What the task returned
            </button>
          </li>
        </ol>
      ) : null}
      <CallResponse
        response={{ action, cwd }}
        open={opened !== undefined}
        onClose={() => setOpened(undefined)}
        anchor={anchor}
        trigger={trigger}
      />
    </div>
  );
}

const INLINE_DIFF_COLLAPSE_AT = 16;
const INLINE_DIFF_PREVIEW_LINES = 8;

function InlineDiffHunk({
  lines,
  language,
}: {
  lines: DiffLine[];
  language: string;
}) {
  const code = useMemo(
    () => lines.map((line) => line.text).join("\n"),
    [lines],
  );
  const transformers = useMemo<Transformer[]>(
    () => [createDiffTransformer(lines, 2), NO_TAB_STOP],
    [lines],
  );
  return (
    <SyntaxHighlighter
      code={`${KEEP}${code}${KEEP}`}
      language={language}
      theme={THEME}
      transformers={transformers}
      className={COMMAND_CODE}
    />
  );
}

/**
 * Inline frameless diff under Edit/Write tool rows, matching the 1px
 * green/red guide style of heredoc diffs and collapsing long diffs behind a
 * toggle.
 */
function InlineDiff({
  hunks,
  language,
}: {
  hunks: DiffLine[][];
  language: string;
}) {
  const [expanded, setExpanded] = useState(false);
  const totalLines = useMemo(
    () => hunks.reduce((sum, hunk) => sum + hunk.length, 0),
    [hunks],
  );
  const collapsible = totalLines > INLINE_DIFF_COLLAPSE_AT;
  const shownHunks = useMemo(() => {
    if (!collapsible || expanded) return hunks;
    const out: DiffLine[][] = [];
    let left = INLINE_DIFF_PREVIEW_LINES;
    for (const hunk of hunks) {
      if (left <= 0) break;
      if (hunk.length <= left) {
        out.push(hunk);
        left -= hunk.length;
      } else {
        out.push(hunk.slice(0, left));
        left = 0;
      }
    }
    return out;
  }, [hunks, collapsible, expanded]);
  const hiddenLines = totalLines - INLINE_DIFF_PREVIEW_LINES;

  return (
    <div
      data-slot="trajectory-transcript-diff"
      onCopy={(event) => copyExact(event)}
      className="ms-[26px] mt-0.5 mb-1 min-w-0"
    >
      {shownHunks.map((hunk, index) => (
        <div key={index}>
          {index > 0 ? (
            <div
              aria-hidden
              data-no-copy
              className="text-muted-foreground/70 relative ps-[2ch] font-mono text-[12.5px] leading-5 select-none"
            >
              <span className="bg-muted-foreground/20 pointer-events-none absolute top-0 bottom-0 left-0 w-px" />
              …
            </div>
          ) : null}
          <InlineDiffHunk lines={hunk} language={language} />
        </div>
      ))}
      {collapsible ? (
        <button
          type="button"
          data-no-copy
          aria-expanded={expanded}
          onClick={() => setExpanded((value) => !value)}
          className="text-muted-foreground hover:text-foreground focus-visible:ring-ring relative block w-full ps-[2ch] text-start font-mono text-xs leading-5 transition-colors outline-none focus-visible:ring-1"
        >
          <span
            aria-hidden
            className="bg-muted-foreground/20 pointer-events-none absolute top-0 bottom-0 left-0 w-px"
          />
          {expanded ? "Show less" : `Show ${plural(hiddenLines, "more line")}`}
        </button>
      ) : null}
    </div>
  );
}

function Todos({ todos }: { todos: Todo[] }) {
  return (
    <ul aria-label="Todos" className="ms-[26px] flex flex-col gap-0.5 py-1">
      {todos.map((todo, index) => {
        const done = todo.status === "completed";
        const active = todo.status === "in_progress";
        const Mark = done
          ? CircleCheckIcon
          : active
            ? CircleDotIcon
            : CircleIcon;
        return (
          <li
            key={index}
            data-status={todo.status}
            className={cn(
              "grid grid-cols-[14px_minmax(0,1fr)] items-start gap-2 text-[13px]",
              done && "text-muted-foreground line-through",
              !done && !active && "text-muted-foreground",
            )}
          >
            <span className="flex h-[1lh] items-center">
              <Mark
                className={cn(
                  "size-3.5",
                  done && "text-emerald-600 dark:text-emerald-400",
                  active && "text-foreground",
                )}
                strokeWidth={1.5}
              />
            </span>
            <span className={cn(active && "font-medium")}>{todo.content}</span>
          </li>
        );
      })}
    </ul>
  );
}

/**
 * One line's indent guide at `column`, and whether a run starts or ends
 * there. `wraps`: the guide of the run nested under this line, drawn beside
 * its soft-wrapped rows only, so a pipeline's line runs unbroken from its
 * first command's wrapped rows through its last command.
 */
interface Guide {
  column: number;
  first: boolean;
  last: boolean;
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
        guides[i]!.push({ column, first: i === start, last: i === end });
      }
      let head = start - 1;
      while (head >= 0 && indents[head] === undefined) head--;
      if (start >= 0 && head >= 0 && indents[head] === column) {
        guides[head]!.push({ column, first: false, last: false, wraps: true });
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

const recordedCommands = (action: Action) => {
  const commands = action.extensions?.[BAKEOFF_NAMESPACE]?.["commands"];
  return Array.isArray(commands) ? (commands as BakeoffCommand[]) : undefined;
};

/**
 * A highlighted span's text made to wrap at spaces only, a long scratchpad or
 * home prefix drawn short (`…`, `~`) with the whole path on hover; the
 * prefix stays in the text, hidden, so columns and copies keep it.
 * `column` is where the span sits in `line`.
 */
function tidy(node: HastElement, line: string, column: number, short: boolean) {
  let at = column;
  // Where the line's text starts after its indentation: no row may break there, or a long first word (an
  // `X=…` assignment) wraps to a row of its own below an empty one.
  const start = line.length - line.trimStart().length;
  const visit = (parent: HastElement) => {
    parent.children = parent.children.flatMap((child): HastContent[] => {
      if (child.type === "element") {
        visit(child);
        return [child];
      }
      if (child.type !== "text") return [child];
      const text = child.value;
      const from = at;
      at += text.length;
      const k = start - from;
      if (start > 0 && k >= 0 && k < text.length) {
        const [head, tail] = [text.slice(0, k), text.slice(k)];
        return [
          ...(head ? runsOf(head, from) : []),
          { type: "text", value: "\u2060" },
          ...runsOf(tail, from + k),
        ];
      }
      return runsOf(text, from);
    });
  };
  const runsOf = (text: string, from: number): HastContent[] => {
    const before = (i: number) => line[from + i - 1] ?? " ";
    if (!short) return [{ type: "text", value: glued(text, before(0)) }];
    return shortRuns(text, line, from).map((run): HastContent => {
      if (!("path" in run))
        return { type: "text", value: glued(run.text, before(run.at)) };
      const rest = run.at + run.path.hidden.length;
      return {
        type: "element",
        tagName: "span",
        properties: {
          title: run.path.title,
          "data-short": run.path.shown,
          class: "before:content-[attr(data-short)]",
        },
        children: [
          {
            type: "element",
            tagName: "span",
            properties: { style: "display:none" },
            children: [{ type: "text", value: run.path.hidden }],
          },
          { type: "text", value: glued(run.rest, before(rest)) },
        ],
      };
    });
  };
  visit(node);
}

/** Glues each text in a span so it wraps at spaces only. */
function glueSpan(node: HastElement, line: string, column: number) {
  let at = column;
  const visit = (parent: HastElement) => {
    for (const child of parent.children) {
      if (child.type === "element") visit(child);
      else if (child.type === "text") {
        child.value = glued(child.value, line[at - 1] ?? " ");
        at += child.value.replace(HINTS, "").length;
      }
    }
  };
  visit(node);
}

/** A line's tokens with the columns `from` to `to` replaced by `insert`. */
function spliceTokens(
  row: ThemedToken[],
  from: number,
  to: number,
  insert: ThemedToken[],
): ThemedToken[] {
  const out: ThemedToken[] = [];
  let column = 0;
  let placed = false;
  const place = () => {
    if (placed) return;
    placed = true;
    let at = (row[0]?.offset ?? 0) + from;
    for (const token of insert) {
      out.push({ ...token, offset: at });
      at += token.content.length;
    }
  };
  for (const token of row) {
    const start = column;
    const end = column + token.content.length;
    column = end;
    if (end <= from) {
      out.push(token);
      continue;
    }
    if (start < from)
      out.push({ ...token, content: token.content.slice(0, from - start) });
    place();
    if (end > to) {
      const cut = Math.max(0, to - start);
      out.push({
        ...token,
        content: token.content.slice(cut),
        offset: token.offset + cut,
      });
    }
  }
  place();
  return out;
}

/** Copies a command exactly: the original when all its text is selected (and an original is given), else the selected text with its hidden prefixes and no wrap hints. */
function copyExact(event: ClipboardEvent<HTMLElement>, original?: string) {
  const selection = window.getSelection();
  if (!selection?.rangeCount) return;
  const range = selection.getRangeAt(0);
  const whole = document.createRange();
  whole.selectNodeContents(event.currentTarget);
  const text = selectedText(range);
  event.clipboardData.setData(
    "text/plain",
    original !== undefined && text === selectedText(whole) ? original : text,
  );
  event.preventDefault();
}

const LINE = "[data-command-line],[data-diff-line],[data-code-line],.line";

/** A selection's text, a line apiece (a blank one too), hidden text in; deleted diff lines, controls and the highlighter's brackets out. */
function selectedText(range: Range): string {
  const fragment = range.cloneContents();
  const walker = document.createTreeWalker(
    fragment,
    NodeFilter.SHOW_ELEMENT | NodeFilter.SHOW_TEXT,
  );
  let out = "";
  let current: Element | null | undefined;
  for (let node = walker.nextNode(); node; node = walker.nextNode()) {
    const element = node instanceof Element ? node : node.parentElement;
    if (node instanceof Element && !node.matches(LINE)) continue;
    if (element?.closest("[data-no-copy]")) continue;
    const line = element?.closest(LINE) ?? null;
    if (line?.getAttribute("data-diff-line") === "del") continue;
    if (!line && node.textContent === "\n") continue;
    if (current !== undefined && line !== current) out += "\n";
    current = line;
    if (!(node instanceof Element)) out += node.textContent ?? "";
  }
  return plain(out).replaceAll(KEEP, "");
}

type Box = { left: number; top: number; width: number; height: number };

/**
 * Each statement's boxes in the command's box, one per row its text takes,
 * measured from the drawn lines: again when the highlighter redraws them or
 * the command's width changes.
 */
function useStatementBoxes(
  ref: RefObject<HTMLSpanElement | null>,
  statements: Statement<BakeoffCommand>[] | undefined,
): Box[][] {
  const [boxes, setBoxes] = useState<Box[][]>([]);
  useEffect(() => {
    const box = ref.current;
    if (!box || !statements?.length) return;
    const at = (line: Element, column: number): [Node, number] => {
      const walker = document.createTreeWalker(line, NodeFilter.SHOW_TEXT);
      let last: Node = line;
      let left = column;
      for (let node = walker.nextNode(); node; node = walker.nextNode()) {
        const text = node.textContent ?? "";
        for (let i = 0; i < text.length; i++) {
          if (text[i] === "\u200B" || text[i] === "\u2060") continue;
          if (left === 0) return [node, i];
          left--;
        }
        last = node;
      }
      return [last, last.textContent?.length ?? 0];
    };
    const measure = () => {
      const origin = box.getBoundingClientRect();
      const out: Box[][] = [];
      for (const statement of statements) {
        const rects: Box[] = [];
        for (let g = statement.line; g <= statement.endLine; g++) {
          const bodyEl = box.querySelector<HTMLElement>(
            `[data-body-from="${g}"]`,
          );
          if (bodyEl) {
            const r = bodyEl.getBoundingClientRect();
            if (r.width && r.height) {
              rects.push({
                left: r.left - origin.left - 2,
                top: r.top - origin.top,
                width: r.width + 4,
                height: r.height,
              });
            }
            const span = Number(bodyEl.dataset["bodyLines"] ?? 1);
            g += span - 1;
            continue;
          }
          const line = box.querySelector(`[data-command-line="${g}"]`);
          if (!line) return;
          const text = plain(line.textContent ?? "");
          const from =
            g === statement.line
              ? statement.start
              : text.length - text.trimStart().length;
          const to =
            g === statement.endLine
              ? Math.min(statement.end, text.length)
              : text.length;
          if (to <= from) continue;
          const range = document.createRange();
          range.setStart(...at(line, from));
          range.setEnd(...at(line, to));
          if (typeof range.getClientRects !== "function") return;
          const rows = new Map<number, DOMRect[]>();
          for (const rect of range.getClientRects()) {
            if (!rect.width) continue;
            const row = Math.round(rect.top);
            rows.set(row, [...(rows.get(row) ?? []), rect]);
          }
          for (const row of rows.values()) {
            const left = Math.min(...row.map((r) => r.left));
            const right = Math.max(...row.map((r) => r.right));
            const top = Math.min(...row.map((r) => r.top));
            const bottom = Math.max(...row.map((r) => r.bottom));
            rects.push({
              left: left - origin.left - 2,
              top: top - origin.top,
              width: right - left + 4,
              height: bottom - top,
            });
          }
        }
        out.push(rects);
      }
      setBoxes((before) =>
        JSON.stringify(before) === JSON.stringify(out) ? before : out,
      );
    };
    measure();
    const resize = new ResizeObserver(measure);
    resize.observe(box);
    const mutations = new MutationObserver(measure);
    mutations.observe(box, { childList: true, subtree: true });
    return () => {
      resize.disconnect();
      mutations.disconnect();
    };
  }, [ref, statements]);
  return boxes;
}

const SKIPPED = "Didn't run: an earlier command failed";

const STATEMENT = {
  failed: "bg-red-600/[0.07] dark:bg-red-400/10",
  hover: "bg-foreground/[0.06] dark:bg-foreground/[0.09]",
  failedHover: "bg-red-600/[0.14] dark:bg-red-400/20",
};

/**
 * A shell command as its row draws it: its folded lines and pieces, their
 * indent guides, its statements (with a record of what ran), the row's role,
 * and which lines dim (by the statement they belong to).
 */
function shellLayout(
  command: string,
  recorded: BakeoffCommand[] | undefined,
  failed: boolean,
) {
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
  // A sed editing files in place, on the line its command starts: its scripts drawn as find → replace, unless it
  // failed or never ran (`sed -i ''` fails on GNU sed), as far as the record or the row's own status tells.
  const seds = new Map<number, SedSpan[]>();
  for (const { line } of folded.commands) {
    const statement = statements?.find((s) => s.line === line);
    const ran = statement ? statementState(statement) : "unknown";
    if (ran === "skipped" || ran === "failed" || (ran === "unknown" && failed))
      continue;
    const spans = sedSpansIn(lines[line]!);
    if (spans.length) seds.set(line, spans);
  }
  return {
    lines,
    pieces,
    guides: guidesOf(pieces, lines.length),
    statements,
    rowRole,
    readLines,
    seds,
  };
}

function ShellCommand({
  action,
  cwd,
}: {
  action: Action;
  cwd: string | undefined;
}) {
  const state = stateOf(action);
  const command = shellCommandOf(action)!;
  const recorded = recordedCommands(action);
  const { lines, pieces, guides, statements, rowRole, readLines, seds } =
    useMemo(
      () => shellLayout(command, recorded, state === "failed"),
      [command, recorded, state],
    );
  const skipped = useMemo(
    () =>
      new Set(
        statements?.filter((s) => s.ran === "skipped").map((s) => s.line) ?? [],
      ),
    [statements],
  );
  const box = useRef<HTMLSpanElement>(null);
  const boxes = useStatementBoxes(box, statements);
  const [hover, setHover] = useState<number>();
  const [markHover, setMarkHover] = useState(false);
  const [focused, setFocused] = useState(false);
  const [rowHover, setRowHover] = useState(false);
  const description = argOf(action, "description", "toolSummary");

  const under = (event: MouseEvent) => {
    const origin = box.current?.getBoundingClientRect();
    if (!origin) return undefined;
    const x = event.clientX - origin.left;
    const y = event.clientY - origin.top;
    const i = boxes.findIndex((rects) =>
      rects.some(
        (r) =>
          x >= r.left &&
          x <= r.left + r.width &&
          y >= r.top &&
          y <= r.top + r.height,
      ),
    );
    return i < 0 ? undefined : i;
  };

  // What's open: the command a click picked (one that ran), or the whole call
  // (-1: from the keyboard, or without a per-command record). A click on
  // what's open closes it.
  const [opened, setOpened] = useState<number>();
  const row = useRef<HTMLButtonElement>(null);
  const onClick = (event: MouseEvent) => {
    const i = !statements || event.detail === 0 ? -1 : (under(event) ?? -2);
    if (i === -2 || (i >= 0 && statements![i]!.ran === "skipped")) {
      return setOpened(undefined);
    }
    setOpened(opened === i ? undefined : i);
  };
  // It points at the open command's first box, else the row.
  const anchor = useMemo(
    () =>
      anchorAt(row, () => {
        const origin = box.current?.getBoundingClientRect();
        const first =
          opened !== undefined && opened >= 0 ? boxes[opened]?.[0] : undefined;
        return origin && first
          ? new DOMRect(
              origin.left + first.left,
              origin.top + first.top,
              first.width,
              first.height,
            )
          : undefined;
      }),
    [opened, boxes],
  );
  const pickedStmt =
    opened !== undefined && opened >= 0 ? statements?.[opened] : undefined;
  const picked = pickedStmt?.ran;
  const hovered = hover === undefined ? undefined : statements?.[hover];

  return (
    <>
      <button
        ref={row}
        type="button"
        data-slot="trajectory-transcript-command"
        data-action-id={action.action_id}
        data-status={state}
        aria-haspopup="dialog"
        aria-expanded={opened !== undefined}
        aria-label={`${description ?? lines[0]}: show the response`}
        title={
          hovered?.ran === "skipped"
            ? SKIPPED
            : hovered && hovered.ran.exit_code === undefined
              ? "Exit status not recorded"
              : undefined
        }
        onClick={onClick}
        onFocus={() => setFocused(true)}
        onBlur={() => setFocused(false)}
        onMouseMove={(event) => statements && setHover(under(event))}
        onMouseEnter={() => setRowHover(true)}
        onMouseLeave={() => {
          setHover(undefined);
          setMarkHover(false);
          setRowHover(false);
        }}
        className={cn(
          ROW,
          statements && "hover:bg-transparent dark:hover:bg-transparent",
          !statements &&
            rowRole === "read" &&
            "opacity-[0.48] transition-opacity duration-150 hover:opacity-100 focus-visible:opacity-100",
        )}
      >
        <span
          title={
            state === "failed"
              ? "Failed"
              : state === "done"
                ? "Done"
                : undefined
          }
          onMouseEnter={() => setMarkHover(true)}
          onMouseLeave={() => setMarkHover(false)}
          className={cn(
            "flex h-5 items-center transition-opacity duration-150",
            rowRole === "read" && state === "done"
              ? "text-muted-foreground"
              : STATE_COLOR[state],
            statements &&
              rowRole === "read" &&
              !markHover &&
              !focused &&
              hover === undefined &&
              "opacity-[0.48]",
          )}
        >
          <TerminalIcon className={ICON} strokeWidth={1.5} />
        </span>
        <span
          ref={box}
          onCopy={(event) => copyExact(event, command)}
          className="relative flex min-w-0 flex-col"
          style={
            (markHover || focused || (!statements && rowHover)
              ? { "--st-all": 1 }
              : hover !== undefined
                ? { [`--st-${hover}`]: 1 }
                : undefined) as CSSProperties | undefined
          }
        >
          {boxes.map((rects, i) =>
            rects.map((rect, j) => {
              const failed = statementState(statements![i]!) === "failed";
              return (
                <span
                  key={`${i}-${j}`}
                  aria-hidden
                  data-statement={statementState(statements![i]!)}
                  style={rect}
                  className={cn(
                    "pointer-events-none absolute rounded-[3px]",
                    markHover || hover === i
                      ? failed
                        ? STATEMENT.failedHover
                        : STATEMENT.hover
                      : failed && STATEMENT.failed,
                  )}
                />
              );
            }),
          )}
          {pieces.map((piece, i) => (
            <CommandPiece
              key={i}
              piece={piece}
              guides={guides}
              skipped={skipped}
              readLines={readLines}
              seds={seds}
            />
          ))}
        </span>
      </button>
      <CallResponse
        response={{
          action,
          cwd,
          ...(picked &&
            picked !== "skipped" && {
              command: picked,
              pipedTo: pickedStmt?.pipedTo,
            }),
        }}
        open={opened !== undefined}
        onClose={() => setOpened(undefined)}
        anchor={anchor}
        trigger={row}
      />
    </>
  );
}

type Transformer = NonNullable<SyntaxHighlighterProps["transformers"]>[number];
type HastElement = Parameters<NonNullable<Transformer["line"]>>[0];
type HastContent = HastElement["children"][number];

/**
 * Brackets the code so SyntaxHighlighter's trim keeps a piece's own leading
 * indentation and blank lines; the transformer takes the brackets off again.
 */
const KEEP = "\u2063";

/** Wrapped code never scrolls, so its `<pre>` needs no tab stop of its own (inside a row it would take the row's click focus). */
const NO_TAB_STOP: Transformer = {
  name: "trajectory-transcript:no-tab-stop",
  pre(node) {
    delete node.properties["tabindex"];
  },
};
const NO_PARTS: readonly CommandPart[] = [];

const COMMAND_CODE =
  "relative z-[1] [&_pre]:m-0! [&_pre]:rounded-none! [&_pre]:border-0! [&_pre]:bg-transparent! [&_pre]:p-0! [&_pre]:font-mono [&_pre]:text-[12.5px]! [&_pre]:leading-5! [&_pre]:whitespace-pre-wrap! [&_pre]:overflow-visible! [&_pre]:[overflow-wrap:anywhere] [&_pre]:[word-break:normal] [&_pre]:[hyphens:none]";

const STRUCK =
  "text-decoration:line-through;text-decoration-color:color-mix(in srgb,currentColor 60%,transparent)";

const element = (className: string, style: string): HastElement => ({
  type: "element",
  tagName: "span",
  properties: { class: className, style, "aria-hidden": "true" },
  children: [],
});

/**
 * A diff's lines (a heredoc overwrite's, an Edit's or Write's hunk), each
 * coloured by its kind with its green or red guide at column 0 and its text
 * from `indent`. `cut` is the indentation drawn away from every line (a
 * heredoc body's shared indentation; 0 for a hunk, drawn as written), and
 * `outerGuides` are the command's guides, at columns from the line's start.
 * The code's own indent guides are placed on the text as it is drawn: after
 * the cut, at the lines' shared indentation.
 */
function createDiffTransformer(
  diff: DiffLine[],
  indent: number,
  outerGuides: number[] = [],
  cut = 0,
): Transformer {
  const texts = diff.map((d) => d.text);
  const inner = codeGuidesOf(texts);
  // codeGuidesOf counts its columns from the lines' shared indentation; the cut takes that much away, or none of it.
  const shared = indent - cut + commonIndent(texts);
  return {
    name: "trajectory-transcript:diff",
    preprocess: (code) =>
      code.startsWith(KEEP) && code.endsWith(KEEP) ? code.slice(1, -1) : code,
    code(node) {
      node.children = node.children.filter(
        (child) => !(child.type === "text" && child.value === "\n"),
      );
    },
    line(node, number) {
      const entry = diff[number - 1];
      const lineText = entry?.text ?? "";
      const kind = entry?.kind ?? "context";
      const hang = indentOf(lineText) + 4;
      delete node.properties["class"];
      if (kind === "add") {
        this.addClassToHast(
          node,
          "bg-emerald-600/[0.14] dark:bg-emerald-400/[0.16]",
        );
      } else if (kind === "del") {
        this.addClassToHast(node, "bg-red-600/[0.14] dark:bg-red-400/[0.16]");
      }
      node.properties["data-diff-line"] = kind;
      node.properties["style"] =
        `display:block;position:relative;min-height:1lh;padding-inline-start:${Math.max(0, indent + hang - cut)}ch;text-indent:-${hang}ch`;
      const guideColor =
        kind === "add"
          ? "bg-emerald-600 dark:bg-emerald-400"
          : kind === "del"
            ? "bg-red-600 dark:bg-red-400"
            : "bg-muted-foreground/20";
      for (const offset of [
        ...outerGuides,
        ...(inner[number - 1] ?? []).map((column) => shared + column),
      ]) {
        node.children.push(
          element(
            "pointer-events-none absolute w-px bg-muted-foreground/20",
            `left:${offset}ch;top:0;bottom:0`,
          ),
        );
      }
      node.children.push(
        element(
          `pointer-events-none absolute w-px ${guideColor}`,
          "left:0;top:0;bottom:0",
        ),
      );
    },
    span(node, line, column) {
      glueSpan(node, diff[line - 1]?.text ?? "", column);
    },
  };
}

/** Text drawn by CSS, outside the line's text, so columns and copies keep the command as written. */
const drawn = (text: string, className: string): HastElement => ({
  type: "element",
  tagName: "span",
  properties: {
    "data-text": text,
    class: `before:content-[attr(data-text)] ${className}`,
  },
  children: [],
});

/**
 * A sed script drawn as its substitutions, each `find → replace` with its
 * flags small; a deletion is its find alone, struck. The script stays in the
 * text, hidden, and shows whole on hover.
 */
function substitutionNodes(
  script: string,
  substitutions: readonly Substitution[],
): HastContent[] {
  return [
    {
      type: "element",
      tagName: "span",
      properties: { style: "display:none" },
      children: [{ type: "text", value: script }],
    },
    {
      type: "element",
      tagName: "span",
      properties: { "data-sed": "", title: script },
      children: substitutions.flatMap((sub, k) => [
        ...(k > 0 ? [drawn(";", "text-muted-foreground pe-1")] : []),
        drawn(
          glued(sub.find),
          "rounded-[3px] bg-red-600/[0.10] px-0.5 text-red-700 line-through decoration-red-700/50 dark:bg-red-400/[0.12] dark:text-red-400 dark:decoration-red-400/50",
        ),
        ...(sub.replace === ""
          ? []
          : [
              drawn("→", "text-muted-foreground px-1"),
              drawn(
                glued(sub.replace),
                "rounded-[3px] bg-emerald-600/[0.14] px-0.5 text-emerald-700 dark:bg-emerald-400/[0.16] dark:text-emerald-400",
              ),
            ]),
        ...(sub.flags
          ? [drawn(sub.flags, "text-muted-foreground ms-0.5 text-[10px]")]
          : []),
      ]),
    },
  ];
}

/**
 * One piece of a command, highlighted: each line on the command's grid of
 * columns, its rows after the first hanging 4 columns in from its text, its
 * indent guides, a heredoc's delimiters muted, and a line that never ran
 * faded and struck through.
 */
function CommandPiece({
  piece,
  guides,
  skipped,
  readLines,
  seds,
}: {
  piece: Piece;
  guides: Guide[][];
  skipped: ReadonlySet<number>;
  readLines: ReadonlyMap<number, number>;
  seds: ReadonlyMap<number, SedSpan[]>;
}) {
  const diff = useMemo(() => {
    if (piece.before === undefined) return undefined;
    return diffLinesOf(piece.before, writtenText(piece));
  }, [piece]);
  const diffCode = useMemo(
    () => (diff ? diff.map((d) => d.text).join("\n") : piece.text),
    [diff, piece.text],
  );
  const outerCol = piece.body ? Math.max(0, piece.shift - 2) : 0;
  /** How far in a body's block draws its lines: its command's indentation and the block's padding. */
  const inBlock = piece.body || piece.quote ? (piece.under ?? 0) + 2 : 0;
  const cut = useMemo(
    () =>
      piece.body
        ? commonIndent(diff ? diff.map((d) => d.text) : piece.text.split("\n"))
        : 0,
    [piece, diff],
  );
  const parts = piece.parts ?? NO_PARTS;
  const languages = useMemo(
    () => [
      ...new Set(
        parts.flatMap((part) => (part.kind === "code" ? [part.language] : [])),
      ),
    ],
    [parts],
  );
  const transformers = useMemo<Transformer[]>(() => {
    if (diff) {
      const outerGuides = (guides[piece.from] ?? [])
        .filter((guide) => !guide.wraps)
        .map((guide) => guide.column - outerCol - inBlock);
      // Two columns for the diff's green and red guide, left of the body's own.
      return [
        createDiffTransformer(
          diff,
          piece.shift - outerCol + 2,
          outerGuides,
          cut,
        ),
        NO_TAB_STOP,
      ];
    }
    const lines = piece.text.split("\n");
    const inner = piece.body ? codeGuidesOf(lines) : [];
    const baseIndent = piece.body
      ? piece.shift - outerCol
      : piece.shift + (piece.quote ? 0 : (piece.under ?? 0));
    const starts = lines.map((_, i) =>
      lines.slice(0, i).reduce((n, l) => n + l.length + 1, 0),
    );
    const sedAt = (row: number) =>
      piece.body ? undefined : seds.get(piece.from + row);
    const plumbing = parts.filter((part) => part.kind === "plumbing");
    const isPlumbing = (at: number) =>
      plumbing.some((part) => at >= part.start && at < part.end);
    // The quotes around inline code, muted as a heredoc's delimiters are.
    const quotes = new Set([
      ...parts.flatMap((part) =>
        part.kind === "code" ? [part.start - 1, part.end] : [],
      ),
      ...(piece.quote === undefined ? [] : [piece.quote]),
    ]);
    return [
      {
        name: "trajectory-transcript:command",
        preprocess: (code) =>
          code.startsWith(KEEP) && code.endsWith(KEEP)
            ? code.slice(1, -1)
            : code,
        // Inline code (`python3 -c "…"`) in its own language, its quotes still the shell's.
        tokens(rows) {
          // The line an inline script closes on starts inside its quote: the shell after the quote, read on its own.
          if (piece.quote !== undefined && rows[0]) {
            const from = piece.quote + 1;
            const line = piece.text.split("\n", 1)[0]!;
            let tail: ThemedToken[] | undefined;
            try {
              [tail] = this.codeToTokens(line.slice(from), {
                ...this.options,
                lang: "bash",
              }).tokens;
            } catch {
              tail = undefined;
            }
            if (tail) rows[0] = spliceTokens(rows[0], from, line.length, tail);
          }
          for (const part of parts) {
            if (part.kind !== "code") continue;
            let embedded: ThemedToken[][];
            try {
              embedded = this.codeToTokens(
                piece.text.slice(part.start, part.end),
                { ...this.options, lang: part.language },
              ).tokens;
            } catch {
              continue;
            }
            const line = starts.findLastIndex((start) => start <= part.start);
            embedded.forEach((row, k) => {
              const from = k === 0 ? part.start - starts[line]! : 0;
              const to = from + row.reduce((n, t) => n + t.content.length, 0);
              const at = line + k;
              if (rows[at]) rows[at] = spliceTokens(rows[at], from, to, row);
            });
          }
          // Each quote a token of its own, to be muted alone.
          for (const at of quotes) {
            const line = starts.findLastIndex((start) => start <= at);
            const column = at - (starts[line] ?? 0);
            const char = lines[line]?.[column];
            if (!rows[line] || (char !== "'" && char !== '"')) continue;
            rows[line] = spliceTokens(rows[line], column, column + 1, [
              { content: char, offset: 0 },
            ]);
          }
          // Each sed option and script a token of its own, to be drawn alone.
          rows.forEach((_, at) => {
            for (const span of sedAt(at) ?? []) {
              rows[at] = spliceTokens(rows[at]!, span.start, span.end, [
                {
                  content: lines[at]!.slice(span.start, span.end),
                  offset: 0,
                },
              ]);
            }
          });
          return rows;
        },
        code(node) {
          node.children = node.children.filter(
            (child) => !(child.type === "text" && child.value === "\n"),
          );
        },
        line(node, number) {
          const lineText = lines[number - 1] ?? "";
          const hang = indentOf(lineText) + 4;
          // A body's lines start `cut` columns left, into its block's padding: its common indentation, drawn away
          // but kept in the text.
          const start = Math.max(0, baseIndent + hang - cut);
          // Not `.line`: SyntaxHighlighter zeroes a line's inline padding, which carries the columns here.
          delete node.properties["class"];
          const index = piece.from + number - 1;
          const readIdx = readLines.get(index);
          node.properties["data-command-line"] = String(index);
          node.properties["style"] =
            `display:block;position:relative;min-height:1lh;padding-inline-start:${start}ch;text-indent:-${hang}ch` +
            (skipped.has(index)
              ? ";opacity:0.45"
              : readIdx !== undefined
                ? `;opacity:var(--st-all,var(--st-${readIdx},0.48));transition:opacity 120ms ease`
                : "");
          node.children.push(
            ...(guides[index] ?? []).map((guide) =>
              element(
                "pointer-events-none absolute w-px bg-muted-foreground/20",
                `left:${guide.column - outerCol - inBlock}ch;top:${guide.wraps ? "1lh" : "0"};bottom:0`,
              ),
            ),
            // The code's own indent guides, one at each indent step.
            ...(inner[number - 1] ?? []).map((column) =>
              element(
                "pointer-events-none absolute w-px bg-muted-foreground/20",
                `left:${baseIndent + column}ch;top:0;bottom:0`,
              ),
            ),
          );
        },
        span(node, line, column) {
          const text = node.children
            .map((child) => (child.type === "text" ? child.value : ""))
            .join("");
          const sed = sedAt(line - 1)?.find(
            (span) =>
              span.start === column && span.end - span.start === text.length,
          );
          if (sed?.kind === "option") {
            this.addClassToHast(node, "text-muted-foreground!");
          }
          // Plumbing (`|`, `;`, `2>&1`, `>/dev/null`) only connects what acts: drawn muted.
          const offset = (starts[line - 1] ?? 0) + column;
          if (
            text.trim() &&
            [...text].every((c, i) => !c.trim() || isPlumbing(offset + i))
          ) {
            this.addClassToHast(node, "text-muted-foreground!");
          }
          const opens = piece.opens;
          if (
            piece.closes ||
            (/^['"]$/.test(text) && quotes.has(offset)) ||
            (opens &&
              line === lines.length &&
              text.trim() &&
              opens.some(
                (open) =>
                  column < open.at + open.length &&
                  column + text.length > open.at,
              ))
          ) {
            this.addClassToHast(node, "text-muted-foreground!");
          }
          const indent = indentOf(lines[line - 1] ?? "");
          if (
            skipped.has(piece.from + line - 1) &&
            column + text.length > indent
          ) {
            const lead = Math.max(0, indent - column);
            if (lead > 0) {
              node.children = [
                { type: "text", value: text.slice(0, lead) },
                {
                  type: "element",
                  tagName: "span",
                  properties: { style: STRUCK },
                  children: [{ type: "text", value: text.slice(lead) }],
                },
              ];
            } else {
              node.properties["style"] =
                `${String(node.properties["style"] ?? "")};${STRUCK}`;
            }
          }
          // github-light leaves `$k` in the text color: give a shell variable outside a string the theme's
          // variable orange.
          const muted = String(node.properties["class"] ?? "").includes(
            "text-muted-foreground",
          );
          if (
            piece.language === "bash" &&
            !muted &&
            /#24292e/i.test(String(node.properties["style"] ?? ""))
          ) {
            node.children = node.children.flatMap(withVariables);
            for (const child of node.children) {
              if (
                child.type === "element" &&
                !("data-var" in child.properties)
              ) {
                child.children = child.children.flatMap(withVariables);
              }
            }
          }
          if (sed?.kind === "script") {
            node.children = substitutionNodes(text, sed.substitutions);
            return;
          }
          tidy(node, lines[line - 1] ?? "", column, !piece.body);
        },
      },
      NO_TAB_STOP,
    ];
  }, [
    piece,
    guides,
    skipped,
    readLines,
    seds,
    diff,
    outerCol,
    inBlock,
    parts,
    cut,
  ]);

  const highlighted = (
    <SyntaxHighlighter
      code={`${KEEP}${diffCode}${KEEP}`}
      language={piece.language}
      theme={THEME}
      transformers={transformers}
      {...(languages.length && { preloadLanguages: languages })}
      className={COMMAND_CODE}
    />
  );
  if (piece.body || piece.quote) {
    return (
      <span
        {...(piece.body && {
          "data-body-from": piece.from,
          "data-body-lines": piece.text.split("\n").length,
        })}
        className="border-muted-foreground/20 block border-s"
        // One level under its command, a rule on its left.
        style={{
          marginInlineStart: `${outerCol + (piece.under ?? 0)}ch`,
          paddingInlineStart: "calc(2ch - 1px)",
        }}
      >
        {highlighted}
      </span>
    );
  }
  return highlighted;
}

/** A virtual anchor in `trigger`'s row: `rect` when it gives one, else the row itself. */
const anchorAt = (
  trigger: RefObject<HTMLElement | null>,
  rect?: () => DOMRect | undefined,
): ResponseAnchor => ({
  get contextElement() {
    return trigger.current ?? undefined;
  },
  getBoundingClientRect: () =>
    rect?.() ?? trigger.current?.getBoundingClientRect() ?? new DOMRect(),
});

function CallResponse({
  response,
  open,
  onClose,
  anchor,
  trigger,
}: {
  response: Response;
  open: boolean;
  onClose: () => void;
  anchor: ResponseAnchor;
  trigger: RefObject<HTMLElement | null>;
}) {
  const { scroller, agents } = useTranscript();
  const { action, command, cwd } = response;
  const label = labelOf(action, cwd, agents);
  const title = (
    command?.text ??
    shellCommandOf(action) ??
    [label.verb, label.subject].filter(Boolean).join(" ")
  ).split("\n", 1)[0];
  return (
    <ResponsePopover
      open={open}
      onClose={onClose}
      anchor={anchor}
      trigger={trigger}
      boundary={scroller}
      label={`Response: ${title}`}
    >
      {open ? <ResponseBody response={response} /> : null}
    </ResponsePopover>
  );
}

/** Bytes as people read them: "5 bytes", "1.2 KB", "3.4 MB". */
const sizeOf = (n: number) =>
  n === 1
    ? "1 byte"
    : n < 1024
      ? `${n} bytes`
      : n < 1024 * 1024
        ? `${Math.round(n / 102.4) / 10} KB`
        : `${Math.round(n / (1024 * 102.4)) / 10} MB`;

const STDERR = "text-red-700/90 dark:text-red-400/90";

/**
 * A shell command's response as a terminal shows it: a prompt and the
 * command, what it printed (stderr in a muted red), the files it redirected
 * to, what it sent to /dev/null under a "discarded" divider, and a red exit
 * pill when it exited non-zero.
 */
function TerminalResponse({
  command,
  stdout,
  stderr,
  exit,
  truncated,
  discarded,
  redirects,
  pipedTo,
}: {
  command: string;
  stdout: string | undefined;
  stderr: string | undefined;
  exit: number | undefined;
  truncated: boolean;
  discarded?: BakeoffCommand["discarded"] | undefined;
  redirects?: BakeoffCommand["redirects"] | undefined;
  pipedTo?: string | undefined;
}) {
  const folded = fold(command.replace(/\n$/, "")).text;
  const glue = useMemo<Transformer[]>(() => {
    const lines = folded.split("\n");
    return [
      {
        name: "trajectory-transcript:glue",
        span(node, line, column) {
          glueSpan(node, lines[line - 1] ?? "", column);
        },
      },
      NO_TAB_STOP,
    ];
  }, [folded]);
  const cut = truncated ? "\n…" : "";
  const shown = (text: string | undefined) =>
    text?.replace(/\n$/, "") ? `${text.replace(/\n$/, "")}${cut}` : undefined;
  const out = shown(stdout);
  const err = shown(stderr);
  const kept = (text: string | undefined) =>
    text?.replace(/\n$/, "")
      ? `${text.replace(/\n$/, "")}${discarded?.truncated ? "\n…" : ""}`
      : undefined;
  const goneOut = kept(discarded?.stdout);
  const goneErr = kept(discarded?.stderr);
  const gone = Boolean(goneOut || goneErr || discarded?.truncated);
  const pre =
    "w-full font-mono text-xs leading-relaxed break-words whitespace-pre-wrap";
  return (
    <div
      data-slot="trajectory-transcript-terminal"
      className="flex flex-col items-start gap-1.5 p-4"
    >
      <div className="grid w-full grid-cols-[2ch_minmax(0,1fr)] font-mono">
        <span aria-hidden className="text-muted-foreground text-xs leading-5">
          $
        </span>
        <div onCopy={(event) => copyExact(event, command)}>
          <SyntaxHighlighter
            code={folded}
            language="bash"
            theme={THEME}
            transformers={glue}
            className={COMMAND_CODE}
          />
        </div>
      </div>
      {out ? <pre className={cn(pre, "text-foreground/90")}>{out}</pre> : null}
      {err ? <pre className={cn(pre, STDERR)}>{err}</pre> : null}
      {redirects?.map((redirect, i) => (
        <p key={i} className="text-muted-foreground text-xs">
          {redirect.fd === "stderr"
            ? "Sent stderr"
            : redirect.mode === "append"
              ? "Appended"
              : "Wrote"}
          {redirect.fd === "stdout" && redirect.bytes !== undefined
            ? ` ${sizeOf(redirect.bytes)}`
            : ""}{" "}
          to <span className="font-mono">{redirect.path}</span>
          {redirect.fd === "stderr" && redirect.bytes
            ? ` (${sizeOf(redirect.bytes)})`
            : ""}
        </p>
      ))}
      {!out && !err && !gone && !redirects?.length ? (
        <p className="text-muted-foreground text-xs">
          {pipedTo ? (
            <>
              Piped to <span className="font-mono">{pipedTo}</span>
            </>
          ) : truncated ? (
            "Its output wasn't kept."
          ) : (
            "No output"
          )}
        </p>
      ) : null}
      {gone ? (
        <div
          data-slot="trajectory-transcript-discarded"
          className="flex w-full flex-col gap-1.5"
        >
          <p className="text-muted-foreground flex items-center gap-2 text-[11px] after:flex-1 after:border-t after:border-dashed after:border-current after:opacity-40">
            discarded
          </p>
          {goneOut ? (
            <pre className={cn(pre, "text-muted-foreground")}>{goneOut}</pre>
          ) : null}
          {goneErr ? <pre className={cn(pre, STDERR)}>{goneErr}</pre> : null}
          {!goneOut && !goneErr ? (
            <p className="text-muted-foreground text-xs">
              discarded output wasn't text
            </p>
          ) : null}
        </div>
      ) : null}
      {exit ? (
        <span className="rounded-full bg-red-600/10 px-[7px] py-px text-[11px] leading-4 text-red-600 dark:bg-red-400/15 dark:text-red-400">
          exit {exit}
        </span>
      ) : null}
    </div>
  );
}

function ResponseBody({ response }: { response: Response }) {
  const { action, command } = response;
  const kind = kindOf(action);
  const shell = shellCommandOf(action);

  if (shell !== undefined) {
    const split =
      command?.stdout !== undefined || command?.stderr !== undefined;
    return command ? (
      <TerminalResponse
        command={command.text}
        stdout={split ? command.stdout : command.output}
        stderr={split ? command.stderr : undefined}
        exit={command.exit_code}
        truncated={command.truncated === true}
        discarded={command.discarded}
        redirects={command.redirects}
        pipedTo={response.pipedTo}
      />
    ) : (
      <TerminalResponse
        command={shell}
        stdout={outputOf(action)}
        stderr={action.error?.message}
        exit={action.canonical?.shell_command?.exit_code}
        truncated={false}
      />
    );
  }

  if (isSendMessage(action)) return <MessageResponse action={action} />;
  if (isToolSearch(action)) return <ToolSearchResponse action={action} />;
  if (kind === "skill") return <SkillResponse action={action} />;

  const output = outputOf(action);
  if (kind === "task") return <TaskResponse action={action} />;
  return (
    <div className="flex flex-col gap-4 p-4">
      <Input action={action} kind={kind} />
      <Section label="Output">
        {output && kind === "agents" ? (
          <p className="text-foreground/90 text-xs leading-relaxed break-words">
            {agentsOutputOf(output)}
          </p>
        ) : output ? (
          <pre
            className={cn(
              "font-mono text-xs leading-relaxed break-words whitespace-pre-wrap",
              trajectoryActionFailed(action)
                ? STATE_COLOR.failed
                : "text-foreground/90",
            )}
          >
            {output}
          </pre>
        ) : (
          <p className="text-muted-foreground text-xs">No output.</p>
        )}
        {action.error?.message ? (
          <p className={cn("mt-2 font-mono text-xs", STATE_COLOR.failed)}>
            {action.error.message}
          </p>
        ) : null}
      </Section>
    </div>
  );
}

const SMALL_TEXT = "text-foreground/90 text-xs leading-relaxed";

/** A skill call: the skill, what it is for, its arguments, and the instructions it loaded (else what the call said). */
function SkillResponse({ action }: { action: Action }) {
  const { skills } = useTranscript();
  const load = skills.loads.get(action.action_id);
  const args = argOf(action, "args");
  const output = outputOf(action);
  const failed = trajectoryActionFailed(action);
  return (
    <div className="flex flex-col gap-4 p-4">
      <div className="flex flex-col gap-0.5">
        <p className="font-mono text-sm font-medium">
          {skillNameOf(action) ?? "Skill"}
        </p>
        {load?.description ? (
          <p className="text-muted-foreground text-xs leading-relaxed">
            {load.description}
          </p>
        ) : null}
      </div>
      {args ? (
        <Section label="Arguments">
          <p className={cn(SMALL_TEXT, "font-mono break-words")}>{args}</p>
        </Section>
      ) : null}
      {failed ? (
        <p className={cn("font-mono text-xs", STATE_COLOR.failed)}>
          {action.error?.message ?? output}
        </p>
      ) : load?.instructions ? (
        <Section label="Instructions">
          <Folded text={load.instructions} lines={10} />
        </Section>
      ) : output ? (
        <p className="text-muted-foreground text-xs">{output}</p>
      ) : null}
    </div>
  );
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

/**
 * A subagent call: what it came back with first (a background launch's
 * result from the notification that it finished, never the launch receipt;
 * else its own words), or while it runs, how long so far and the last thing
 * it said; then its brief, folded.
 */
function TaskResponse({ action }: { action: Action }) {
  const { notices, started, lineage } = useTranscript();
  const all = notices.get(action.action_id) ?? [];
  const notice = all.at(-1);
  // A subagent notifies again each time it stops: the latest says where it stands, the earlier ones what it said then.
  const earlier = all.slice(0, -1).filter((n) => n.result);
  const output = outputOf(action);
  const task = taskStateOf(action, notice, started.get(action.action_id));
  const result =
    notice?.result ??
    (!isBackground(action) && output ? resultOf(output) : undefined);
  const args = action.arguments ?? {};
  const title =
    str(args["description"]) ?? action.canonical?.subagent?.agent_name;
  const brief =
    argOf(action, "prompt", "Prompt", "message") ??
    action.canonical?.subagent?.prompt;
  // While it runs, the last thing it said, from its own steps when the trace holds them.
  const progress = useMemo(() => {
    if (task.state !== "running") return undefined;
    for (const [key, children] of lineage.byAction) {
      if ((JSON.parse(key) as string[])[1] !== action.action_id) continue;
      for (const child of [...children].reverse()) {
        const steps = lineage.ownSteps.get(child.trajectory_id) ?? child.steps;
        for (const step of [...steps].reverse()) {
          const text = step.source === "agent" ? said(step) : "";
          if (text) return text;
        }
      }
    }
    return undefined;
  }, [task.state, lineage, action.action_id]);
  return (
    <div className="flex flex-col gap-4 p-4">
      <div className="flex flex-wrap items-center gap-y-1">
        {title ? <p className="text-sm font-medium">{title}</p> : null}
        <TaskChip task={task} />
      </div>
      <Section
        label={
          task.state === "running" && (result || progress)
            ? "Latest update"
            : "Result"
        }
      >
        {task.state === "failed" && !result ? (
          <TaskOutput text={action.error?.message ?? output} failed />
        ) : result ? (
          <Folded text={result} lines={12} />
        ) : task.state === "running" ? (
          progress ? (
            <Folded text={progress} lines={6} />
          ) : (
            <p className="text-muted-foreground text-xs">
              Still running: its result shows here when it ends.
            </p>
          )
        ) : (
          <p className="text-muted-foreground text-xs">No result recorded.</p>
        )}
      </Section>
      {earlier.length ? (
        <Section label="Earlier updates">
          <div className="flex flex-col gap-3">
            {earlier.map((n, i) => (
              <Folded key={i} text={n.result!} lines={3} />
            ))}
          </div>
        </Section>
      ) : null}
      {brief !== undefined ? (
        <Section label="Brief">
          <Folded text={brief} lines={4} />
        </Section>
      ) : null}
    </div>
  );
}

/**
 * A subagent call's output, mostly its harness's boilerplate ("Async agent
 * launched…", its id, its output file): the first line, the rest on a click.
 */
function TaskOutput({ text, failed }: { text: string; failed: boolean }) {
  const [open, setOpen] = useState(false);
  const [first = "", ...rest] = text.split("\n");
  const more = rest.join("\n").trim();
  // The text stays passive, so it can be selected and copied; a small control beside it folds and unfolds it.
  return (
    <div className="flex flex-col items-start gap-0.5">
      <pre
        className={cn(
          "font-mono text-xs leading-relaxed break-words whitespace-pre-wrap",
          failed ? STATE_COLOR.failed : "text-foreground/90",
        )}
      >
        {open ? text : first}
      </pre>
      {more ? (
        <button
          type="button"
          aria-expanded={open}
          aria-label={open ? "Fold the output" : "Show the rest of the output"}
          onClick={() => setOpen((value) => !value)}
          className="text-muted-foreground hover:text-foreground focus-visible:ring-ring rounded-sm px-0.5 font-mono text-xs leading-4 outline-none focus-visible:ring-1"
        >
          {open ? "less" : "…"}
        </button>
      ) : null}
    </div>
  );
}

/**
 * Markdown at the popover's small size, folded to its first `lines` when
 * long, faded at its clamp. A click on it (or Enter or Space) unfolds it and
 * folds it again, as a thinking summary does. `toggle` false: it only fades
 * out at its clamp (a subagent's prompt, a task's result).
 */
function Folded({
  text,
  lines = 8,
  toggle = true,
}: {
  text: string;
  lines?: number;
  toggle?: boolean;
}) {
  const [open, setOpen] = useState(false);
  const long = countLines(text) > lines || text.length > lines * 75;
  const expandable = long && toggle;
  return (
    <div
      {...(expandable && unfolds(open, setOpen))}
      className={cn(
        SMALL_TEXT,
        "w-full text-start",
        expandable && cn("rounded-sm", UNFOLDS),
        long &&
          !open &&
          "overflow-hidden [mask-image:linear-gradient(to_bottom,black_60%,transparent)]",
      )}
      style={long && !open ? { maxHeight: `${lines}lh` } : undefined}
    >
      <Markdown text={text} />
    </div>
  );
}

/** A message to another agent: who it went to, its gist, its words, and what became of it. */
function MessageResponse({ action }: { action: Action }) {
  const { agents } = useTranscript();
  const args = action.arguments ?? {};
  const to = recipientOf(action, agents);
  const summary = str(args["summary"]);
  const message = args["message"] ?? args["content"];
  const delivery = deliveryOf(action);
  return (
    <div className="flex flex-col gap-3 p-4">
      <div className="flex flex-col gap-0.5">
        <p className="text-sm font-medium">
          {to
            ? `Message to ${to}`
            : str(args["type"]) === "broadcast"
              ? "Broadcast"
              : "Message"}
        </p>
        {summary ? (
          <p className="text-muted-foreground text-xs">{summary}</p>
        ) : null}
      </div>
      {typeof message === "string" ? (
        <Folded text={message} />
      ) : message !== undefined ? (
        <SyntaxHighlighter
          code={JSON.stringify(message, null, 2)}
          language="json"
          theme={THEME}
          className={BOXED_CODE}
        />
      ) : null}
      <p
        className={cn(
          "text-xs",
          delivery.failed ? STATE_COLOR.failed : "text-muted-foreground",
        )}
      >
        {delivery.text}
      </p>
      <details className="group text-xs">
        <summary className="text-muted-foreground hover:text-foreground select-none">
          Raw call
        </summary>
        <div className="mt-2 flex flex-col gap-2">
          <SyntaxHighlighter
            code={JSON.stringify(args, null, 2)}
            language="json"
            theme={THEME}
            className={BOXED_CODE}
          />
          {outputOf(action) ? (
            <pre className="text-foreground/90 font-mono text-xs leading-relaxed break-words whitespace-pre-wrap">
              {outputOf(action)}
            </pre>
          ) : null}
        </div>
      </details>
    </div>
  );
}

/** A ToolSearch call: what it asked for and the tools it loaded, by name. */
function ToolSearchResponse({ action }: { action: Action }) {
  const query = str(action.arguments?.["query"]);
  const loaded = loadedToolsOf(action);
  const said = (action.output ?? [])
    .map((part) => part.text ?? "")
    .join("\n")
    .trim();
  return (
    <div className="flex flex-col gap-4 p-4">
      {query !== undefined ? (
        <Section label="Query">
          <p className="text-foreground/90 font-mono text-xs break-words">
            {query}
          </p>
        </Section>
      ) : null}
      <Section label="Loaded">
        {loaded?.length ? (
          <ul className="text-foreground/90 flex flex-col gap-0.5 font-mono text-xs break-all">
            {loaded.map((name, i) => (
              <li key={i}>{name}</li>
            ))}
          </ul>
        ) : (
          <p className="text-muted-foreground text-xs">
            {loaded === undefined ? "No result recorded." : "No tools."}
          </p>
        )}
        {said && !action.error?.message ? (
          <p className="text-muted-foreground mt-1 text-xs break-words whitespace-pre-wrap">
            {said}
          </p>
        ) : null}
        {action.error?.message ? (
          <p className={cn("mt-1 font-mono text-xs", STATE_COLOR.failed)}>
            {action.error.message}
          </p>
        ) : null}
      </Section>
    </div>
  );
}

/** Past this many characters a line (a minified bundle, say) leaves its view scrolling sideways, where wrapped it would fill screens. */
const WRAP_LIMIT = 1_000;

const WRAPPED_CODE = `${BOXED_CODE} [&_pre]:whitespace-pre-wrap! [&_pre]:[overflow-wrap:anywhere] [&_pre]:[word-break:normal] [&_pre]:[hyphens:none]`;

/**
 * Each line on its own row, wrapped at spaces, its later rows hanging 4
 * columns in from its text: past its indentation, and past a diff line's
 * `+`, `-` or space, which stays on its first row alone.
 */
function wrapTransformer(lines: string[], diff: boolean): Transformer {
  return {
    name: "trajectory-transcript:wrap",
    preprocess: (code) =>
      code.startsWith(KEEP) && code.endsWith(KEEP) ? code.slice(1, -1) : code,
    code(node) {
      node.children = node.children.filter(
        (child) => !(child.type === "text" && child.value === "\n"),
      );
    },
    line(node, number) {
      const text = lines[number - 1] ?? "";
      // A diff's marker takes a column, as a space would.
      const lead = diff && /^[+-]/.test(text) ? ` ${text.slice(1)}` : text;
      const hang = widthOf(lead) + 4;
      // Not `.line`: SyntaxHighlighter zeroes a line's inline padding, which carries the hang.
      delete node.properties["class"];
      node.properties["data-code-line"] = String(number);
      node.properties["style"] =
        `display:block;min-height:1lh;padding-inline-start:${hang}ch;text-indent:-${hang}ch`;
      fixLeadingTabs(node, lead.length - lead.trimStart().length);
    },
    span(node, line, column) {
      glueSpan(node, lines[line - 1] ?? "", column);
    },
  };
}

/**
 * The tabs in a line's first `lead` characters, each drawn as wide as it
 * steps from where it sits in the line. CSS counts tab stops from the
 * padded edge, which the hang moves, so a tab left to it lands off the
 * columns the hang was counted in.
 */
function fixLeadingTabs(node: HastElement, lead: number) {
  let at = 0;
  let column = 0;
  const visit = (parent: HastElement) => {
    parent.children = parent.children.flatMap((child): HastContent[] => {
      if (at >= lead) return [child];
      if (child.type === "element") {
        visit(child);
        return [child];
      }
      if (child.type !== "text") return [child];
      const out: HastContent[] = [];
      let run = "";
      for (const c of child.value) {
        if (at < lead && c === "\t") {
          if (run) out.push({ type: "text", value: run });
          run = "";
          const width = TAB_SIZE - (column % TAB_SIZE);
          out.push({
            type: "element",
            tagName: "span",
            properties: {
              style: `display:inline-block;width:${width}ch;overflow:hidden;text-indent:0;vertical-align:top`,
            },
            children: [{ type: "text", value: c }],
          });
          column += width;
          at++;
          continue;
        }
        run += c;
        if (c !== "\u200B" && c !== "\u2060") {
          column++;
          at++;
        }
      }
      if (run) out.push({ type: "text", value: run });
      return out;
    });
  };
  visit(node);
}

/** A view left scrolling: only the brackets that keep its leading blank lines come off. */
const UNWRAPPED: Transformer[] = [
  {
    name: "trajectory-transcript:unwrapped",
    preprocess: (code) =>
      code.startsWith(KEEP) && code.endsWith(KEEP) ? code.slice(1, -1) : code,
  },
];

/** A file's content or a diff in a response, wrapped to the popover's width and copied as written. */
function WrappedCode({
  code,
  language,
  diff = false,
}: {
  code: string;
  language: string;
  diff?: boolean;
}) {
  const shown = code.replace(/\n$/, "");
  const lines = useMemo(() => shown.split("\n"), [shown]);
  const wraps = lines.every((line) => line.length <= WRAP_LIMIT);
  const transformers = useMemo<Transformer[]>(
    () => [wrapTransformer(lines, diff), NO_TAB_STOP],
    [lines, diff],
  );
  return (
    <div onCopy={(event) => copyExact(event, code)}>
      <SyntaxHighlighter
        code={`${KEEP}${shown}${KEEP}`}
        language={language}
        theme={THEME}
        transformers={wraps ? transformers : UNWRAPPED}
        className={wraps ? WRAPPED_CODE : BOXED_CODE}
      />
    </div>
  );
}

function Section({ label, children }: { label: string; children: ReactNode }) {
  return (
    <section className="flex min-w-0 flex-col gap-1.5">
      <h3 className="text-muted-foreground text-xs">{label}</h3>
      {children}
    </section>
  );
}

/** Argument types shown as label: value rows; any other (an object, a list) keeps the input as JSON. */
const FLAT = new Set(["string", "number", "boolean"]);

function Input({ action, kind }: { action: Action; kind: ToolKind }) {
  const args = action.arguments ?? {};
  if (kind === "edit") {
    const diff = diffOf(action);
    if (diff) {
      return (
        <Section label="Change">
          <WrappedCode code={diff} language="diff" diff />
        </Section>
      );
    }
  }
  const content = argOf(action, "content", "Content");
  if (kind === "write" && content !== undefined) {
    return (
      <Section label="Content">
        <WrappedCode code={content} language={languageOf(filePathOf(action))} />
      </Section>
    );
  }
  const prompt =
    argOf(action, "prompt", "Prompt", "message") ??
    action.canonical?.subagent?.prompt;
  if ((kind === "task" || kind === "timer") && prompt !== undefined) {
    const description =
      str(args["description"]) ?? action.canonical?.subagent?.agent_name;
    return (
      <>
        {description ? (
          <p className="text-sm font-medium">{description}</p>
        ) : null}
        <Section label="Prompt">
          <Folded text={prompt} lines={4} />
        </Section>
      </>
    );
  }
  const entries = Object.entries(args);
  if (entries.length === 0) return null;
  if (entries.every(([, value]) => FLAT.has(typeof value))) {
    return (
      <Section label="Input">
        <dl className="grid grid-cols-[auto_minmax(0,1fr)] gap-x-3 gap-y-1 text-xs leading-relaxed">
          {entries.map(([key, value]) => (
            <Fragment key={key}>
              <dt className="text-muted-foreground">{key}</dt>
              <dd className="text-foreground/90 min-w-0 break-words whitespace-pre-wrap">
                {String(value)}
              </dd>
            </Fragment>
          ))}
        </dl>
      </Section>
    );
  }
  return (
    <Section label="Input">
      <SyntaxHighlighter
        code={JSON.stringify(args, null, 2)}
        language="json"
        theme={THEME}
        className={BOXED_CODE}
      />
    </Section>
  );
}
