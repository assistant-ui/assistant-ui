"use client";

import {
  createContext,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ComponentProps,
  type MouseEvent,
  type ReactElement,
  type ReactNode,
  type RefObject,
} from "react";
import ReactMarkdown, { type Components } from "react-markdown";
import remarkGfm from "remark-gfm";
import { fold } from "cmdfold";
import {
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
  ListTodoIcon,
  MessageSquareIcon,
  PlugIcon,
  SearchIcon,
  TerminalIcon,
  TextSearchIcon,
  WrenchIcon,
  XIcon,
  type LucideIcon,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { Dialog, DialogContent, DialogTitle } from "@/components/ui/dialog";
import {
  SyntaxHighlighter,
  type SyntaxHighlighterProps,
} from "../elements/shiki-highlighter";
import {
  atifActionFailed,
  atifActionKey,
  atifActionSummary,
  atifCwd,
  atifLineage,
  atifTokenSides,
  atifTotals,
  formatCostUsd,
  type Action,
  type AtifLineage,
  type AtifTrajectoriesDocument,
  type Step,
  type TrajectoryWithSteps,
} from "./atif";
import { formatDuration } from "../utils/duration";

/**
 * The namespace of the per-command record a Bakeoff run puts on a shell
 * call: `extensions["com.assistant-ui.bakeoff"].commands`, one entry per
 * simple command bash ran, in the order they started.
 */
export const BAKEOFF_NAMESPACE = "com.assistant-ui.bakeoff";

export interface BakeoffCommand {
  text: string;
  exit_code?: number;
  output?: string;
  truncated?: true;
  start_time?: string;
  end_time?: string;
}

const THEME = { light: "github-light", dark: "github-dark-dimmed" } as const;

type Part =
  | { kind: "text"; text: string }
  | { kind: "thought"; text: string }
  | { kind: "calls"; calls: Action[] };

type Turn = { who: "user"; text: string } | { who: "agent"; parts: Part[] };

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

function turnsOf(steps: Step[]): Turn[] {
  const turns: Turn[] = [];
  for (const step of steps) {
    if (step.source === "user") {
      const text = said(step);
      if (text) turns.push({ who: "user", text });
      continue;
    }
    if (step.source !== "agent") continue;
    let turn = turns.at(-1);
    if (turn?.who !== "agent") {
      turn = { who: "agent", parts: [] };
      turns.push(turn);
    }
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

type CallState = "done" | "failed" | "unknown";

const stateOf = (action: Action): CallState =>
  atifActionFailed(action)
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
  cwd?: string | undefined;
}

interface TranscriptContextValue {
  lineage: AtifLineage;
  open: (response: Response) => void;
}

const TranscriptContext = createContext<TranscriptContextValue | null>(null);

const useTranscript = () => {
  const value = useContext(TranscriptContext);
  if (!value) {
    throw new Error("AtifTranscript parts render inside AtifTranscript");
  }
  return value;
};

/**
 * A recorded run as a chat: the person's prompt, then the agent's turn as a
 * timeline of icons beside one text column (what it said, what it thought,
 * and each tool call), closed by the run's totals. A click on a call opens
 * what came back.
 */
export function AtifTranscript({
  document,
  className,
  ...props
}: Omit<ComponentProps<"div">, "children"> & {
  document: AtifTrajectoriesDocument;
}) {
  const lineage = useMemo(() => atifLineage(document), [document]);
  const [response, setResponse] = useState<Response>();
  const [dialogOpen, setDialogOpen] = useState(false);
  const context = useMemo<TranscriptContextValue>(
    () => ({
      lineage,
      open: (next) => {
        setResponse(next);
        setDialogOpen(true);
      },
    }),
    [lineage],
  );
  const root = lineage.roots[0];
  const model =
    root?.trajectory.agent?.model ??
    root?.steps.find((step) => step.model)?.model;
  const totals = useMemo(() => atifTotals(document), [document]);
  const status = root?.trajectory.status;
  const scroller = useRef<HTMLDivElement>(null);
  useEdgeFades(scroller);

  return (
    <TranscriptContext.Provider value={context}>
      <div
        ref={scroller}
        data-slot="atif-transcript"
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
      <ResponseDialog
        response={response}
        open={dialogOpen}
        onOpenChange={setDialogOpen}
      />
    </TranscriptContext.Provider>
  );
}

function useEdgeFades(ref: RefObject<HTMLDivElement | null>) {
  useEffect(() => {
    const node = ref.current;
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
  }, [ref]);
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
  const { lineage } = useTranscript();
  const steps = lineage.ownSteps.get(entry.trajectory_id) ?? entry.steps;
  const turns = useMemo(() => turnsOf(steps), [steps]);
  const cwd = atifCwd(entry);
  const firstAgent = turns.findIndex((turn) => turn.who === "agent");

  return turns.map((turn, i) =>
    turn.who === "user" ? (
      nested ? null : (
        <li
          key={i}
          aria-label="Prompt"
          className="bg-muted max-w-[85%] min-w-0 self-end rounded-2xl px-3.5 py-2.5"
        >
          <Markdown text={turn.text} />
        </li>
      )
    ) : (
      <li key={i} aria-label="Agent" className="flex min-w-0 flex-col gap-1.5">
        {i === firstAgent ? header : null}
        {turn.parts.map((part, j) =>
          part.kind === "text" ? (
            <Block
              key={j}
              icon={<MessageSquareIcon className={ICON} strokeWidth={1.5} />}
            >
              <Markdown
                text={part.text}
                muted={!(i === turns.length - 1 && j === turn.parts.length - 1)}
              />
            </Block>
          ) : part.kind === "thought" ? (
            <Block
              key={j}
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

function ModelHeader({
  name,
  effort,
}: {
  name: string;
  effort: string | undefined;
}) {
  return (
    <p className="flex items-center gap-2 @min-[40rem]:-ms-8">
      <span
        aria-hidden
        className="bg-muted grid size-6 shrink-0 place-items-center rounded-full text-sm text-orange-700 dark:text-orange-300"
      >
        ✳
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

function Block({ icon, children }: { icon: ReactNode; children: ReactNode }) {
  return (
    <div className="grid grid-cols-[14px_minmax(0,1fr)] items-start gap-3">
      <span className="text-muted-foreground flex h-[1lh] items-center">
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
  totals: ReturnType<typeof atifTotals>;
  status: string | undefined;
}) {
  const line = [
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
      className="text-muted-foreground text-xs"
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

function Thought({ text }: { text: string }) {
  const [open, setOpen] = useState(false);
  return (
    <button
      type="button"
      aria-expanded={open}
      onClick={() => setOpen((value) => !value)}
      className={cn(
        "text-muted-foreground focus-visible:ring-ring/50 w-full rounded-sm text-start text-[0.92em] whitespace-pre-wrap italic outline-none focus-visible:ring-2",
        !open && "line-clamp-2",
      )}
    >
      {text}
    </button>
  );
}

const MARKDOWN =
  "min-w-0 break-words [&_a]:underline [&_a]:underline-offset-2 [&_blockquote]:border-s-2 [&_blockquote]:ps-3 [&_h1]:font-semibold [&_h2]:font-semibold [&_h3]:font-semibold [&_hr]:border-border [&_li+li]:mt-1 [&_ol]:list-decimal [&_ol]:ps-5 [&_ul]:list-disc [&_ul]:ps-5 [&>*+*]:mt-2.5 [&_:not(pre)>code]:bg-foreground/[0.06] [&_:not(pre)>code]:rounded-sm [&_:not(pre)>code]:px-1 [&_:not(pre)>code]:py-px [&_:not(pre)>code]:font-mono [&_:not(pre)>code]:text-[0.9em]";

const markdownComponents: Components = {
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

function Markdown({ text, muted = false }: { text: string; muted?: boolean }) {
  return (
    <div className={cn(MARKDOWN, muted && "text-muted-foreground")}>
      <ReactMarkdown
        remarkPlugins={[remarkGfm]}
        components={markdownComponents}
      >
        {text}
      </ReactMarkdown>
    </div>
  );
}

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
  | "mcp"
  | "other";

const TOOL_NAMES: Record<string, ToolKind> = {
  bash: "shell",
  shell: "shell",
  run_shell_command: "shell",
  exec_command: "shell",
  read: "read",
  read_file: "read",
  read_many_files: "read",
  notebookread: "read",
  write: "write",
  write_file: "write",
  edit: "edit",
  multiedit: "edit",
  replace: "edit",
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
  task: "task",
  agent: "task",
};

function kindOf(action: Action): ToolKind {
  const canonical = action.canonical;
  const name = action.name ?? "";
  if (canonical?.shell_command) return "shell";
  if (canonical?.subagent) return "task";
  if (canonical?.mcp || name.startsWith("mcp__")) return "mcp";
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
  const command =
    action.canonical?.shell_command?.command ??
    (kindOf(action) === "shell" ? action.arguments?.["command"] : undefined);
  return typeof command === "string" ? command : undefined;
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
  mcp: PlugIcon,
  other: WrenchIcon,
};

const str = (value: unknown) => (typeof value === "string" ? value : undefined);
const num = (value: unknown) => (typeof value === "number" ? value : undefined);

const relative = (path: string | undefined, cwd: string | undefined) =>
  path === undefined || !cwd
    ? path
    : path === cwd
      ? "."
      : path.startsWith(`${cwd}/`)
        ? path.slice(cwd.length + 1)
        : path;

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
  const list = Array.isArray(args["edits"]) ? args["edits"] : [args];
  return list.flatMap((edit) => {
    if (typeof edit !== "object" || edit === null) return [];
    const record = edit as Record<string, unknown>;
    const before = str(record["old_string"]) ?? str(record["old_str"]);
    const after = str(record["new_string"]) ?? str(record["new_str"]);
    return before === undefined && after === undefined
      ? []
      : [{ old: before ?? "", new: after ?? "" }];
  });
}

/** An edit as lines: those both sides share at its ends, and what it changed between them. */
function linesOf(edit: Edit) {
  const before = edit.old === "" ? [] : edit.old.replace(/\n$/, "").split("\n");
  const after = edit.new === "" ? [] : edit.new.replace(/\n$/, "").split("\n");
  let head = 0;
  while (
    head < before.length &&
    head < after.length &&
    before[head] === after[head]
  ) {
    head++;
  }
  let tail = 0;
  while (
    tail < before.length - head &&
    tail < after.length - head &&
    before[before.length - 1 - tail] === after[after.length - 1 - tail]
  ) {
    tail++;
  }
  return {
    head: before.slice(0, head),
    removed: before.slice(head, before.length - tail),
    added: after.slice(head, after.length - tail),
    tail: before.slice(before.length - tail),
  };
}

function diffOf(action: Action): string | undefined {
  const recorded = action.canonical?.file_write?.diff;
  if (recorded) return recorded;
  const edits = editsOf(action);
  if (edits.length === 0) return undefined;
  return edits
    .map((edit) => {
      const { head, removed, added, tail } = linesOf(edit);
      return [
        ...head.map((line) => ` ${line}`),
        ...removed.map((line) => `-${line}`),
        ...added.map((line) => `+${line}`),
        ...tail.map((line) => ` ${line}`),
      ].join("\n");
    })
    .join("\n@@\n");
}

function changeOf(action: Action): { added: number; deleted: number } {
  const write = action.canonical?.file_write;
  if (write?.lines_added !== undefined || write?.lines_deleted !== undefined) {
    return { added: write.lines_added ?? 0, deleted: write.lines_deleted ?? 0 };
  }
  return editsOf(action).reduce(
    (sum, edit) => {
      const { removed, added } = linesOf(edit);
      return {
        added: sum.added + added.length,
        deleted: sum.deleted + removed.length,
      };
    },
    { added: 0, deleted: 0 },
  );
}

interface Todo {
  content: string;
  status: string;
}

function todosOf(action: Action): Todo[] {
  const list = action.arguments?.["todos"] ?? action.arguments?.["plan"];
  if (!Array.isArray(list)) return [];
  return list.flatMap((item) => {
    if (typeof item !== "object" || item === null) return [];
    const record = item as Record<string, unknown>;
    const content =
      str(record["content"]) ??
      str(record["step"]) ??
      str(record["description"]);
    return content === undefined
      ? []
      : [{ content, status: str(record["status"]) ?? "pending" }];
  });
}

interface ToolLabel {
  verb: string;
  subject?: string | undefined;
  mono?: boolean;
  meta?: ReactNode;
}

function labelOf(action: Action, cwd: string | undefined): ToolLabel {
  const args = action.arguments ?? {};
  const canonical = action.canonical;
  const kind = kindOf(action);
  const path = relative(
    canonical?.file_write?.path ??
      canonical?.file_read?.path ??
      str(args["file_path"]) ??
      str(args["path"]) ??
      str(args["absolute_path"]),
    cwd,
  );
  const output = outputOf(action);
  const outputLines = output ? countLines(output) : undefined;
  switch (kind) {
    case "read": {
      const start = canonical?.file_read?.line_start ?? num(args["offset"]);
      const end =
        canonical?.file_read?.line_end ??
        (start !== undefined && num(args["limit"]) !== undefined
          ? start + num(args["limit"])! - 1
          : undefined);
      return {
        verb: "Read",
        subject: path,
        mono: true,
        meta:
          start !== undefined
            ? end !== undefined
              ? `lines ${start}–${end}`
              : `from line ${start}`
            : undefined,
      };
    }
    case "write": {
      const content = str(args["content"]);
      const lines =
        content !== undefined
          ? countLines(content)
          : canonical?.file_write?.lines_added;
      return {
        verb: "Write",
        subject: path,
        mono: true,
        meta: lines === undefined ? undefined : plural(lines, "line"),
      };
    }
    case "edit": {
      const { added, deleted } = changeOf(action);
      const edits = editsOf(action).length;
      return {
        verb: "Edit",
        subject: path,
        mono: true,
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
        meta: [
          where ? `in ${where}` : undefined,
          outputLines === undefined
            ? undefined
            : plural(outputLines, content ? "line" : "file"),
        ]
          .filter(Boolean)
          .join(" · "),
      };
    }
    case "list":
      return {
        verb: "List",
        subject: path ?? ".",
        mono: true,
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
      return {
        verb: "Search",
        subject: query === undefined ? undefined : `“${query}”`,
      };
    }
    case "todo": {
      const todos = todosOf(action);
      const done = todos.filter((todo) => todo.status === "completed").length;
      return {
        verb: "Todos",
        meta: todos.length ? `${done} of ${todos.length} done` : undefined,
      };
    }
    case "task":
      return {
        verb: "Task",
        subject:
          str(args["description"]) ??
          canonical?.subagent?.agent_name ??
          canonical?.subagent?.prompt?.split("\n", 1)[0],
        meta: str(args["subagent_type"]),
      };
    case "mcp": {
      const [, server, tool] =
        /^mcp__(.+?)__(.+)$/.exec(action.name ?? "") ?? [];
      const summary = atifActionSummary(action);
      return {
        verb: `${canonical?.mcp?.server_name ?? server ?? "MCP"} · ${canonical?.mcp?.tool_name ?? tool ?? action.name ?? "tool"}`,
        subject: summary?.split("\n", 1)[0],
      };
    }
    default: {
      const summary = atifActionSummary(action);
      return {
        verb: action.name ?? "Tool",
        subject: relative(summary, cwd)?.split("\n", 1)[0],
      };
    }
  }
}

const ROW =
  "hover:bg-foreground/[0.04] focus-visible:ring-ring/50 -mx-1.5 grid w-[calc(100%+12px)] grid-cols-[14px_minmax(0,1fr)] items-start gap-3 rounded-md px-1.5 py-[3px] text-start outline-none focus-visible:ring-2 dark:hover:bg-foreground/[0.06]";

function ToolCall({
  action,
  entry,
  cwd,
}: {
  action: Action;
  entry: TrajectoryWithSteps;
  cwd: string | undefined;
}) {
  const { lineage, open } = useTranscript();
  const [expanded, setExpanded] = useState(false);
  const kind = kindOf(action);
  const Icon = KIND_ICON[kind];
  const label = labelOf(action, cwd);
  const failed = atifActionFailed(action);
  const error = failed
    ? (
        action.error?.message ??
        (kind === "shell" ? undefined : outputOf(action))
      )?.split("\n", 1)[0]
    : undefined;
  const children =
    lineage.byAction.get(
      atifActionKey(entry.trajectory_id, action.action_id),
    ) ?? [];
  const todos = kind === "todo" ? todosOf(action) : [];
  const nests = children.length > 0;

  return (
    <div
      data-slot="atif-transcript-call"
      data-tool={kind}
      data-status={stateOf(action)}
      className="flex min-w-0 flex-col"
    >
      <button
        type="button"
        aria-haspopup={nests ? undefined : "dialog"}
        aria-expanded={nests ? expanded : undefined}
        onClick={() =>
          nests ? setExpanded((value) => !value) : open({ action, cwd })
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
                {label.subject}
              </span>
            </>
          ) : null}
          {label.meta ? (
            <span className="text-muted-foreground ms-2 text-xs whitespace-nowrap">
              {label.meta}
            </span>
          ) : null}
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
      {nests && expanded ? (
        <ol className="border-border ms-[6px] mt-1 mb-1.5 flex flex-col gap-3 border-s ps-[19px]">
          {children.map((child) => (
            <Turns key={child.trajectory_id} entry={child} nested />
          ))}
          <li>
            <button
              type="button"
              aria-haspopup="dialog"
              onClick={() => open({ action, cwd })}
              className="text-muted-foreground hover:text-foreground text-xs underline-offset-2 hover:underline"
            >
              What the task returned
            </button>
          </li>
        </ol>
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

const HEREDOC = /<<-?\s*(['"]?)([A-Za-z_][\w-]*)\1/;
const TARGET = /(?:>>?|\btee\s+(?:-a\s+)?)\s*(['"]?)([^\s'";&|<>]+)\1/;

/**
 * A piece of a folded command, highlighted on its own: bash, or a heredoc's
 * body in the language of the file it writes. All pieces share one grid of
 * columns; `shift` moves a piece right by that many.
 */
interface Piece {
  text: string;
  language: string;
  shift: number;
  body?: true;
  /** Where `<<'EOF'` sits on the piece's last line. */
  opens?: { at: number; length: number };
  /** The line that closes a heredoc, the word alone. */
  closes?: true;
  /** Its first line's index in the folded command. */
  from: number;
}

const LANGUAGES: Record<string, string> = {
  ts: "typescript",
  mts: "typescript",
  cts: "typescript",
  tsx: "tsx",
  js: "javascript",
  mjs: "javascript",
  cjs: "javascript",
  jsx: "jsx",
  json: "json",
  jsonc: "jsonc",
  md: "markdown",
  mdx: "mdx",
  css: "css",
  scss: "scss",
  html: "html",
  vue: "vue",
  svelte: "svelte",
  py: "python",
  rb: "ruby",
  rs: "rust",
  go: "go",
  java: "java",
  kt: "kotlin",
  swift: "swift",
  c: "c",
  h: "c",
  cpp: "cpp",
  sh: "bash",
  bash: "bash",
  zsh: "bash",
  yml: "yaml",
  yaml: "yaml",
  toml: "toml",
  sql: "sql",
  xml: "xml",
  svg: "xml",
  dockerfile: "docker",
};

const languageOf = (path: string | undefined) => {
  const name = path?.split("/").pop()?.toLowerCase() ?? "";
  if (name === "dockerfile") return "docker";
  return LANGUAGES[name.split(".").pop() ?? ""] ?? "text";
};

function piecesOf(command: string): Piece[] {
  const out: Piece[] = [];
  const lines = command.split("\n");
  let bash: string[] = [];
  let from = 0;
  for (let i = 0; i < lines.length; i++) {
    if (!bash.length) from = i;
    const line = lines[i]!;
    bash.push(line);
    const open = HEREDOC.exec(line);
    if (!open) continue;
    const end = lines.findIndex(
      (l, j) => j > i && l.replace(/^\t+/, "") === open[2],
    );
    if (end < 0) continue;
    out.push({
      text: bash.join("\n"),
      language: "bash",
      shift: 0,
      opens: { at: open.index, length: open[0].length },
      from,
    });
    bash = [];
    const indent = /^ */.exec(line)![0].length;
    const target =
      TARGET.exec(line.slice(0, open.index))?.[2] ?? TARGET.exec(line)?.[2];
    if (end > i + 1) {
      out.push({
        text: lines.slice(i + 1, end).join("\n"),
        language: languageOf(target),
        shift: indent + 2,
        body: true,
        from: i + 1,
      });
    }
    out.push({
      text: lines[end]!,
      language: "bash",
      shift: indent,
      closes: true,
      from: end,
    });
    i = end;
  }
  if (bash.length) {
    out.push({ text: bash.join("\n"), language: "bash", shift: 0, from });
  }
  return out.filter(
    (piece) =>
      piece.language !== "bash" || piece.text !== "" || out.length === 1,
  );
}

/** One line's indent guide at `column`, and whether a run starts or ends there. */
interface Guide {
  column: number;
  first: boolean;
  last: boolean;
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
      if (line.trim() === "") return;
      indents[piece.from + i] = piece.shift + /^ */.exec(line)![0].length;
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

/**
 * A command's text as a line of the folded command holds it, to match with
 * what bash ran: no `if`/`then`/`do` around it, no `&&` or `;` after it,
 * bash's `1>&2` as `>&2`, and no spaces.
 */
function bare(text: string): string {
  let t = text.split("\n", 1)[0]!.trim();
  for (let was = ""; was !== t;) {
    was = t;
    t = t
      .replace(/^(?:[({!]|(?:if|elif|while|until|then|do|else)\s)\s*/, "")
      .replace(/\s*(?:&&|\|\||\|&|\||;|&)$/, "")
      .replace(/;\s*(?:then|do)$/, "")
      .trim();
  }
  return t.replace(/(^|\s)1>&/g, "$1>&").replace(/\s+/g, "");
}

type LineCommand = BakeoffCommand | "skipped" | undefined;

/**
 * Each line of the folded command with the command it ran (the last time,
 * for a loop's body), "skipped" for a command line that never ran, and
 * undefined for a line that is no command (a heredoc's body, `done`).
 * Commands match lines in order, from the top again when a loop goes round.
 */
function lineCommands(
  lines: string[],
  pieces: Piece[],
  recorded: BakeoffCommand[],
): LineCommand[] {
  const keys = lines.map(bare);
  const commandLine = lines.map(() => true);
  for (const piece of pieces) {
    if (!piece.body && !piece.closes) continue;
    const count = piece.text.split("\n").length;
    for (let i = piece.from; i < piece.from + count; i++)
      commandLine[i] = false;
  }
  const out: LineCommand[] = lines.map((line, i) =>
    commandLine[i] &&
    /^(?!(?:done|fi|esac|\}|\)|else|then|do)\W*$)/.test(line.trim())
      ? "skipped"
      : undefined,
  );
  let at = 0;
  for (const command of recorded) {
    const key = bare(command.text);
    const match = (i: number) =>
      commandLine[i] &&
      (keys[i] === key || keys[i]!.replace(/\)+$/, "") === key);
    let i = keys.findIndex((_, j) => j >= at && match(j));
    if (i < 0) i = keys.findIndex((_, j) => match(j));
    if (i < 0) continue;
    out[i] = command;
    at = i + 1;
  }
  return out;
}

const commandState = (command: LineCommand) =>
  command === "skipped"
    ? "skipped"
    : command?.exit_code === undefined
      ? "unknown"
      : command.exit_code === 0
        ? "done"
        : "failed";

const recordedCommands = (action: Action) => {
  const commands = action.extensions?.[BAKEOFF_NAMESPACE]?.["commands"];
  return Array.isArray(commands) ? (commands as BakeoffCommand[]) : undefined;
};

function ShellCommand({
  action,
  cwd,
}: {
  action: Action;
  cwd: string | undefined;
}) {
  const { open } = useTranscript();
  const state = stateOf(action);
  const command = shellCommandOf(action)!;
  const folded = useMemo(() => fold(command), [command]);
  const lines = useMemo(() => folded.split("\n"), [folded]);
  const pieces = useMemo(() => piecesOf(folded), [folded]);
  const guides = useMemo(
    () => guidesOf(pieces, lines.length),
    [pieces, lines.length],
  );
  const recorded = recordedCommands(action);
  const commands = useMemo(
    () => (recorded ? lineCommands(lines, pieces, recorded) : undefined),
    [lines, pieces, recorded],
  );
  const description = str(action.arguments?.["description"]);

  const onClick = (event: MouseEvent) => {
    const line = (event.target as Element).closest?.("[data-command-line]");
    const index = Number(line?.getAttribute("data-command-line"));
    const picked = line ? commands?.[index] : undefined;
    open({
      action,
      cwd,
      ...(typeof picked === "object" ? { command: picked } : {}),
    });
  };

  return (
    <button
      type="button"
      data-slot="atif-transcript-command"
      data-status={state}
      aria-haspopup="dialog"
      aria-label={`${description ?? lines[0]}: show the response`}
      onClick={onClick}
      className={ROW}
    >
      <span
        title={
          state === "failed" ? "Failed" : state === "done" ? "Done" : undefined
        }
        className={cn("flex h-5 items-center", STATE_COLOR[state])}
      >
        <TerminalIcon className={ICON} strokeWidth={1.5} />
      </span>
      <span className="flex min-w-0 flex-col">
        {pieces.map((piece, i) => (
          <CommandPiece
            key={i}
            piece={piece}
            guides={guides}
            commands={commands}
          />
        ))}
      </span>
    </button>
  );
}

type Transformer = NonNullable<SyntaxHighlighterProps["transformers"]>[number];
type HastElement = Parameters<NonNullable<Transformer["line"]>>[0];

/**
 * Brackets the code so SyntaxHighlighter's trim keeps a piece's own leading
 * indentation and blank lines; the transformer takes the brackets off again.
 */
const KEEP = "\u2063";

const COMMAND_CODE =
  "[&_pre]:m-0! [&_pre]:rounded-none! [&_pre]:border-0! [&_pre]:bg-transparent! [&_pre]:p-0! [&_pre]:font-mono [&_pre]:text-[12.5px]! [&_pre]:leading-5! [&_pre]:whitespace-pre-wrap! [&_pre]:overflow-visible! [&_pre]:[overflow-wrap:anywhere]";

const DOT_COLOR: Record<string, string> = {
  done: "bg-emerald-600 dark:bg-emerald-400",
  failed: "bg-red-600 dark:bg-red-400",
  unknown: "ring-1 ring-inset ring-muted-foreground/70",
};

const element = (
  className: string,
  style: string,
  children: HastElement["children"] = [],
): HastElement => ({
  type: "element",
  tagName: "span",
  properties: { class: className, style, "aria-hidden": "true" },
  children,
});

function CommandPiece({
  piece,
  guides,
  commands,
}: {
  piece: Piece;
  guides: Guide[][];
  commands: LineCommand[] | undefined;
}) {
  const marked = commands !== undefined;
  const transformers = useMemo<Transformer[]>(() => {
    const lastLine = piece.text.split("\n").length;
    const gutter = marked ? "1.5ch" : "0ch";
    return [
      {
        name: "atif-transcript:command",
        preprocess: (code) =>
          code.startsWith(KEEP) && code.endsWith(KEEP)
            ? code.slice(1, -1)
            : code,
        code(node) {
          node.children = node.children.filter(
            (child) => !(child.type === "text" && child.value === "\n"),
          );
        },
        line(node, number) {
          const index = piece.from + number - 1;
          const command = commands?.[index];
          const state = commands ? commandState(command) : undefined;
          // Not `.line`: SyntaxHighlighter zeroes a line's inline padding, which carries the columns here.
          delete node.properties["class"];
          node.properties["data-command-line"] = String(index);
          node.properties["style"] =
            `display:block;position:relative;min-height:1lh;padding-inline-start:calc(${gutter} + ${piece.shift}ch)` +
            (state === "skipped" ? ";opacity:0.45" : "");
          const extra: HastElement[] = (guides[index] ?? []).map((guide) =>
            element(
              "pointer-events-none absolute w-px bg-muted-foreground/20",
              `left:calc(${gutter} + ${guide.column}ch);top:${guide.first ? 4 : 0}px;bottom:${guide.last ? 4 : 0}px`,
            ),
          );
          if (command !== undefined && state !== "skipped") {
            extra.push(
              element(
                cn("absolute size-1.5 rounded-full", DOT_COLOR[state!]),
                "left:0.2ch;top:7px",
              ),
            );
          }
          node.children.push(...extra);
        },
        span(node, line, column) {
          if (piece.closes) {
            this.addClassToHast(node, "text-muted-foreground!");
            return;
          }
          const opens = piece.opens;
          if (!opens || line !== lastLine) return;
          const text = node.children
            .map((child) => (child.type === "text" ? child.value : ""))
            .join("");
          if (
            text.trim() &&
            column < opens.at + opens.length &&
            column + text.length > opens.at
          ) {
            this.addClassToHast(node, "text-muted-foreground!");
          }
        },
      },
    ];
  }, [piece, guides, commands, marked]);

  return (
    <SyntaxHighlighter
      code={`${KEEP}${piece.text}${KEEP}`}
      language={piece.language}
      theme={THEME}
      transformers={transformers}
      className={COMMAND_CODE}
    />
  );
}

function ResponseDialog({
  response,
  open,
  onOpenChange,
}: {
  response: Response | undefined;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  return (
    <Dialog open={open} onOpenChange={(next: boolean) => onOpenChange(next)}>
      <DialogContent className="flex max-h-[85vh] flex-col gap-0 overflow-hidden p-0 sm:max-w-3xl">
        {response ? <ResponseBody response={response} /> : null}
      </DialogContent>
    </Dialog>
  );
}

function ResponseBody({ response }: { response: Response }) {
  const { action, command, cwd } = response;
  const kind = kindOf(action);
  const label = labelOf(action, cwd);
  const shell = shellCommandOf(action);
  const title = command
    ? command.text.split("\n", 1)[0]!
    : shell !== undefined
      ? (str(action.arguments?.["description"]) ?? shell.split("\n", 1)[0]!)
      : label.subject;
  const exit = command
    ? command.exit_code
    : action.canonical?.shell_command?.exit_code;
  const output = command
    ? [
        command.output?.trimEnd(),
        command.truncated
          ? command.output
            ? "…"
            : "Its output wasn't kept."
          : undefined,
      ]
        .filter(Boolean)
        .join("\n")
    : outputOf(action);

  return (
    <>
      <DialogTitle className="border-border flex min-w-0 items-baseline gap-2 border-b py-3 ps-4 pe-12 text-[13px] font-normal">
        <span className="shrink-0 font-medium">
          {shell !== undefined ? (action.name ?? "Shell") : label.verb}
        </span>
        {title ? (
          <span className="text-muted-foreground min-w-0 truncate font-mono text-xs">
            {title}
          </span>
        ) : null}
      </DialogTitle>
      <div className="flex min-h-0 flex-col gap-4 overflow-y-auto p-4">
        {shell === undefined ? <Input action={action} kind={kind} /> : null}
        <Section
          label={exit === undefined ? "Output" : `Output · exit status ${exit}`}
        >
          {output ? (
            <pre
              className={cn(
                "font-mono text-xs leading-relaxed break-words whitespace-pre-wrap",
                atifActionFailed(action) && !command && kind !== "shell"
                  ? STATE_COLOR.failed
                  : "text-foreground/90",
              )}
            >
              {output}
            </pre>
          ) : (
            <p className="text-muted-foreground text-xs">No output.</p>
          )}
          {action.error?.message && !command ? (
            <p className={cn("mt-2 font-mono text-xs", STATE_COLOR.failed)}>
              {action.error.message}
            </p>
          ) : null}
        </Section>
      </div>
    </>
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

function Input({ action, kind }: { action: Action; kind: ToolKind }) {
  const args = action.arguments ?? {};
  if (kind === "edit") {
    const diff = diffOf(action);
    if (diff) {
      return (
        <Section label="Change">
          <SyntaxHighlighter
            code={diff}
            language="diff"
            theme={THEME}
            className={BOXED_CODE}
          />
        </Section>
      );
    }
  }
  if (kind === "write" && typeof args["content"] === "string") {
    return (
      <Section label="Content">
        <SyntaxHighlighter
          code={args["content"]}
          language={languageOf(
            str(args["file_path"]) ?? action.canonical?.file_write?.path,
          )}
          theme={THEME}
          className={BOXED_CODE}
        />
      </Section>
    );
  }
  if (kind === "task" && typeof args["prompt"] === "string") {
    return (
      <Section label="Prompt">
        <Markdown text={args["prompt"]} />
      </Section>
    );
  }
  if (Object.keys(args).length === 0) return null;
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
