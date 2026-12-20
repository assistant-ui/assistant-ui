"use client";

import {
  createContext,
  Fragment,
  useCallback,
  useContext,
  useEffect,
  useInsertionEffect,
  useMemo,
  useRef,
  useState,
  type ClipboardEvent,
  type ComponentProps,
  type CSSProperties,
  type KeyboardEvent,
  type MouseEvent,
  type ReactNode,
  type RefObject,
} from "react";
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
import type { TrajectoryDocument } from "../types.ts";
import { glued, plain, shortRuns } from "./command-text.ts";
import {
  formatDuration,
  formatTokenCount,
  plural,
  totalsLine,
} from "../format.ts";
import {
  DIFF_COLLAPSE_AT,
  DIFF_PREVIEW_LINES,
  taskState,
  textOf,
  tokenRuns,
  type CallNode,
  type CallStatus,
  type Code,
  type Hunk,
  type Input,
  type Line,
  type Meta,
  type Notice,
  type NoticePart,
  type Part,
  type Piece,
  type Prose as ProseNode,
  type ResultNode,
  type Shell,
  type StepNode,
  type SubagentNode,
  type TaskState,
  type Terminal,
  type ToolKind,
  type TrajectoryNode,
} from "../tree/nodes.ts";
import {
  cn,
  CodeBlock,
  CodeView,
  linesOf,
  Prose,
  TokenSpan,
  type Token,
} from "./content.tsx";
import { ResponsePopover, type ResponseAnchor } from "./response-popover.tsx";
import { sedSpansIn, type SedSpan, type Substitution } from "./sed.ts";

type Run = TrajectoryNode | SubagentNode;

type Turn = { id: string; steps: string[] } & (
  | { who: "user"; part: Part }
  | { who: "system"; step: StepNode }
  | { who: "agent"; parts: (Part | CallNode[])[] }
);

/** A run's steps as turns: a person's, a system's, or the agent's steps in a row, its consecutive calls of one tool grouped. */
function turnsOf(run: Run, nested: boolean): Turn[] {
  const turns: Turn[] = [];
  for (const step of run.children) {
    if (step.type !== "step" || step.hiddenBy !== undefined) continue;
    const id = step.id;
    if (step.source === "user") {
      const part = step.children[0];
      if (part && part.type === "root")
        turns.push({ id, steps: [id], who: "user", part });
      continue;
    }
    if (step.source === "system") {
      if (!nested && step.children.length)
        turns.push({ id, steps: [id], who: "system", step });
      continue;
    }
    if (step.source !== "agent") continue;
    let turn = turns.at(-1);
    if (turn?.who !== "agent") {
      turn = { id, steps: [], who: "agent", parts: [] };
      turns.push(turn);
    }
    turn.steps.push(id);
    for (const child of step.children) {
      if (child.type === "root") {
        turn.parts.push(child);
        continue;
      }
      const last = turn.parts.at(-1);
      if (Array.isArray(last) && last[0]!.tool === child.tool) last.push(child);
      else turn.parts.push([child]);
    }
  }
  return turns;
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

const STATE_COLOR: Record<CallStatus, string> = {
  done: "text-emerald-600 dark:text-emerald-400",
  failed: "text-red-600 dark:text-red-400",
  unknown: "text-muted-foreground",
};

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
  /** Says a generic view drew something (TrajectoryFallback), once per kind and name per transcript. */
  fallback: (fallback: TrajectoryFallback) => void;
  /** The subagents each call started, by the call's id. */
  subagents: ReadonlyMap<string, SubagentNode[]>;
  /** The calls the tree holds: a notification points back at one only when it is here (a page may hold some steps). */
  calls: ReadonlySet<string>;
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
  run,
  header,
  nested = false,
}: {
  run: Run;
  header?: ReactNode;
  nested?: boolean;
}) {
  const turns = useMemo(() => turnsOf(run, nested), [run, nested]);
  // A turn keeps the key its steps had: earlier agent steps that load above join the first turn without remounting it.
  const keyOf = useRef(new Map<string, string>());
  const keys = turns.map((turn) => {
    const key =
      turn.steps.map((id) => keyOf.current.get(id)).find(Boolean) ?? turn.id;
    for (const id of turn.steps) keyOf.current.set(id, key);
    return key;
  });
  const firstAgent = turns.findIndex((turn) => turn.who === "agent");

  return turns.map((turn, i) => {
    if (turn.who === "system") {
      return <SystemRow key={`system-${keys[i]}`} step={turn.step} />;
    }
    if (turn.who === "user") {
      if (nested) return null;
      const { part } = turn;
      return part.data.part === "message" ? (
        <li
          key={keys[i]}
          aria-label="Message"
          className="border-border max-w-[85%] min-w-0 self-end rounded-2xl border px-3.5 py-2.5"
        >
          <p className="text-muted-foreground mb-1 flex min-w-0 items-center gap-1.5 text-[12.5px]">
            {part.data.via.channel === "board" ? (
              <SquareKanbanIcon className={ICON} strokeWidth={1.5} />
            ) : (
              <InboxIcon className={ICON} strokeWidth={1.5} />
            )}
            <span className="truncate">{part.data.via.label}</span>
          </p>
          <Prose root={part} />
        </li>
      ) : part.data.part === "prompt" ? (
        <li
          key={keys[i]}
          aria-label="Prompt"
          className="bg-muted max-w-[85%] min-w-0 self-end rounded-2xl px-3.5 py-2.5"
        >
          <Prose root={part} />
        </li>
      ) : null;
    }
    return (
      <li
        key={keys[i]}
        aria-label="Agent"
        className="flex min-w-0 flex-col gap-1.5"
      >
        {i === firstAgent ? header : null}
        {turn.parts.map((part, j) =>
          Array.isArray(part) ? (
            <Calls key={j} calls={part} />
          ) : part.data.part === "thought" ? (
            <Block
              key={j}
              quiet
              icon={<BrainIcon className={ICON} strokeWidth={1.5} />}
            >
              <Thought root={part as ProseNode} />
            </Block>
          ) : (
            <Block
              key={j}
              quiet
              icon={<MessageSquareIcon className={ICON} strokeWidth={1.5} />}
            >
              <Prose root={part} />
            </Block>
          ),
        )}
      </li>
    );
  });
}

const ICON = "size-3.5 shrink-0";

/** A notification's usage in a few words: `3m 05s · 41.2k tokens · 6 tool uses`. */
const usageLine = (
  notice: Pick<Notice, "ms" | "tokens" | "toolUses" | "usage">,
) =>
  notice.usage ??
  [
    notice.ms === undefined ? undefined : formatDuration(notice.ms),
    notice.tokens === undefined
      ? undefined
      : `${formatTokenCount(notice.tokens)} tokens`,
    notice.toolUses === undefined
      ? undefined
      : plural(notice.toolUses, "tool use"),
  ]
    .filter((fact) => fact !== undefined)
    .join(" · ");

function TaskNoticeRow({
  notice,
}: {
  notice: ProseNode & { data: NoticePart };
}) {
  const { scroller, calls } = useTranscript();
  const { data } = notice;
  const id = data.toolUseId;
  // Its call, or the outermost call that holds it, is on the page.
  const holder = data.linked?.[0] ?? id;
  const linked =
    data.linked !== undefined && holder !== undefined && calls.has(holder);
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
    open(data.linked ?? []);
  };
  const usage = usageLine(data);
  return (
    <li aria-label="Task notification" className="min-w-0">
      <Block quiet icon={<BotIcon className={ICON} strokeWidth={1.5} />}>
        <p className="text-[12.5px] break-words">
          {data.summary ?? `Task ${data.status ?? "finished"}`}
          {data.failed ? (
            <span
              data-slot="trajectory-transcript-notice-status"
              className={cn("ms-1.5", STATE_COLOR.failed)}
            >
              {data.status}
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
        {notice.children.length && !linked ? (
          <div className="mt-1">
            <Folded node={notice} toggle={false} />
          </div>
        ) : null}
        {usage && !linked ? (
          <p className="text-muted-foreground mt-1 text-[11.5px]">{usage}</p>
        ) : null}
      </Block>
    </li>
  );
}

function SystemRow({ step }: { step: StepNode }) {
  return step.children.map((child, i) =>
    child.type !== "root" ? null : child.data.part === "system" ? (
      <SystemText
        key={i}
        text={textOf(child)}
        tag={child.data.tag}
        stepId={step.stepId}
      />
    ) : child.data.part === "reminder" ? (
      <ReminderRow key={i} text={textOf(child)} />
    ) : child.data.part === "notice" ? (
      <TaskNoticeRow
        key={i}
        notice={child as ProseNode & { data: NoticePart }}
      />
    ) : null,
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
  tag,
  stepId,
}: {
  text: string;
  tag: string | undefined;
  stepId: number | undefined;
}) {
  const [open, setOpen] = useState(false);
  const { fallback } = useTranscript();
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
  line,
  status,
}: {
  line: string[];
  status: string | undefined;
}) {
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
 * or Space while it has focus: a thinking summary, long folded prose. A
 * click on a link in it opens the link, and the click that ends a
 * drag-select in it leaves it as it is.
 */
const unfolds = (open: boolean, setOpen: (open: boolean) => void) => ({
  role: "button",
  tabIndex: 0,
  "aria-expanded": open,
  onClick: (event: MouseEvent) => {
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
function Thought({ root }: { root: ProseNode }) {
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
  }, [open, root]);
  const expandable = cut || open;
  return (
    <div
      ref={ref}
      data-open={open || undefined}
      {...(expandable && unfolds(open, setOpen))}
      className={cn(
        "text-foreground w-full rounded-sm text-start text-[0.92em] italic",
        expandable && UNFOLDS,
        !open && "line-clamp-2",
      )}
    >
      <Prose root={root} />
    </div>
  );
}

function Calls({ calls }: { calls: CallNode[] }) {
  return (
    <div className="flex flex-col gap-0.5">
      {calls.map((call) =>
        call.shell ? (
          <ShellCommand key={call.id} call={call} shell={call.shell} />
        ) : (
          <ToolCall key={call.id} call={call} />
        ),
      )}
    </div>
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

function MetaView({ meta }: { meta: Meta[] }) {
  return meta.map((item, i) =>
    typeof item === "string" ? (
      <Fragment key={i}>{item}</Fragment>
    ) : "path" in item ? (
      <ShortPaths key={i} text={item.path} whole />
    ) : (
      <Fragment key={i}>
        {item.added > 0 ? (
          <span className="text-emerald-600 dark:text-emerald-400">
            +{item.added}
          </span>
        ) : null}
        {item.added > 0 && item.deleted > 0 ? " " : null}
        {item.deleted > 0 ? (
          <span className="text-red-600 dark:text-red-400">
            −{item.deleted}
          </span>
        ) : null}
      </Fragment>
    ),
  );
}

/** Every call a tree holds, and the subagents each call started. */
function indexOf(tree: TrajectoryNode) {
  const calls = new Set<string>();
  const subagents = new Map<string, SubagentNode[]>();
  const walk = (run: Run) => {
    for (const node of run.children) {
      if (node.type === "subagent") {
        subagents.set(node.call, [...(subagents.get(node.call) ?? []), node]);
        walk(node);
        continue;
      }
      for (const child of node.children)
        if (child.type === "call") calls.add(child.id);
    }
  };
  walk(tree);
  return { calls, subagents };
}

type TranscriptProps = Omit<ComponentProps<"div">, "children"> & {
  /** Hears each step drawn with a generic view (TrajectoryFallback), once per kind and name per transcript. */
  onFallback?: (fallback: TrajectoryFallback) => void;
} & (
    | {
        /** A tree toTree made (`@assistant-ui/trajectory/tree`), highlighted where it was made. */
        tree: TrajectoryNode | undefined;
        document?: never;
      }
    | {
        /** A trajectory document, converted here: the converter and highlighter load on first use. */
        document: TrajectoryDocument;
        tree?: never;
      }
  );

/**
 * A recorded run as a chat: the person's prompt, then the agent's turn as a
 * timeline of icons beside one text column (what it said, what it thought,
 * and each tool call), closed by the run's totals. A click on a call opens
 * what came back in a popover under it.
 *
 * It draws a tree (toTree's, made on a server) and decides nothing of its
 * own. Given a document instead, it loads the converter and highlighter
 * (`@assistant-ui/trajectory/tree`) on first use, draws the converted tree,
 * then its code colored once the highlighter has read it.
 */
export function TrajectoryTranscript(props: TranscriptProps) {
  if (props.document === undefined) {
    const { tree, document: _document, ...rest } = props;
    return <TreeTranscript tree={tree} {...rest} />;
  }
  const { document, tree: _tree, ...rest } = props;
  return <DocumentTranscript document={document} {...rest} />;
}

type RestProps = Omit<ComponentProps<"div">, "children"> & {
  onFallback?: (fallback: TrajectoryFallback) => void;
};

function DocumentTranscript({
  document,
  className,
  onFallback,
  ...props
}: RestProps & { document: TrajectoryDocument }) {
  const [loaded, setLoaded] = useState(converter);
  useEffect(() => {
    if (loaded) return;
    let active = true;
    preloadTrajectoryTranscript().then(
      () => active && setLoaded(converter),
      (error: unknown) =>
        console.error(
          "[trajectory-transcript] the converter failed to load",
          error,
        ),
    );
    return () => {
      active = false;
    };
  }, [loaded]);
  const plainTree = useMemo(
    () => (loaded ? { tree: loaded.toTree(document) } : undefined),
    [loaded, document],
  );
  const [colored, setColored] = useState<{
    from: typeof plainTree;
    tree: TrajectoryNode | undefined;
  }>();
  useEffect(() => {
    if (!loaded || !plainTree?.tree) return;
    let active = true;
    loaded.highlight(structuredClone(plainTree.tree)).then(
      (tree) => active && setColored({ from: plainTree, tree }),
      (error: unknown) =>
        console.error("[trajectory-transcript] highlighting failed", error),
    );
    return () => {
      active = false;
    };
  }, [loaded, plainTree]);
  if (!plainTree) {
    return (
      <div
        data-slot="trajectory-transcript"
        className={cn("min-h-0 overflow-y-auto", className)}
        {...props}
      />
    );
  }
  return (
    <TreeTranscript
      tree={colored?.from === plainTree ? colored.tree : plainTree.tree}
      className={className}
      {...(onFallback && { onFallback })}
      {...props}
    />
  );
}

function TreeTranscript({
  tree,
  className,
  onFallback,
  ...props
}: RestProps & { tree: TrajectoryNode | undefined }) {
  const [scroller, setScroller] = useState<HTMLDivElement | null>(null);
  const { calls, subagents } = useMemo(
    () =>
      tree ? indexOf(tree) : { calls: new Set<string>(), subagents: new Map() },
    [tree],
  );
  const heard = useRef(onFallback);
  useInsertionEffect(() => {
    heard.current = onFallback;
  }, [onFallback]);
  const reported = useRef(new Set<string>());
  const fallback = useCallback((f: TrajectoryFallback) => {
    const key = `${f.kind}\0${f.name}`;
    if (!heard.current || reported.current.has(key)) return;
    reported.current.add(key);
    heard.current(f);
  }, []);
  const context = useMemo<TranscriptContextValue>(
    () => ({ subagents, calls, scroller, fallback }),
    [subagents, calls, scroller, fallback],
  );
  const model = tree?.model;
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
          {tree ? (
            <Turns
              run={tree}
              header={
                model ? (
                  <ModelHeader
                    claude={model.claude}
                    name={model.name}
                    effort={model.effort}
                  />
                ) : undefined
              }
            />
          ) : (
            <li className="text-muted-foreground">No steps recorded.</li>
          )}
          {tree ? (
            <Totals line={totalsLine(tree.totals)} status={tree.status} />
          ) : null}
        </ol>
      </div>
    </TranscriptContext.Provider>
  );
}

interface Converter {
  toTree: (document: TrajectoryDocument) => TrajectoryNode | undefined;
  highlight: (tree: TrajectoryNode) => Promise<TrajectoryNode>;
}

let converter: Converter | undefined;
let loading: Promise<Converter> | undefined;

/**
 * Loads what TrajectoryTranscript converts a document with (the converter
 * and the highlighter), which it otherwise loads on its first draw: once it
 * has, a transcript draws in the same render.
 */
export function preloadTrajectoryTranscript(): Promise<void> {
  loading ??= import("../tree.ts").then(
    ({ toTree, highlight }) => (converter = { toTree, highlight }),
  );
  loading.catch(() => {
    loading = undefined;
  });
  return loading.then(() => undefined);
}

const ROW_BASE =
  "-mx-1.5 grid w-[calc(100%+12px)] grid-cols-[14px_minmax(0,1fr)] items-start gap-3 rounded-md px-1.5 py-[3px] text-start outline-none focus-visible:ring-1 focus-visible:ring-ring";
const ROW_HOVER = "hover:bg-foreground/[0.04] dark:hover:bg-foreground/[0.06]";
const ROW = cn(ROW_HOVER, ROW_BASE);

function useCallFallback(call: CallNode) {
  const { fallback } = useTranscript();
  const f = call.fallback;
  useEffect(() => {
    if (!f) return;
    const name = call.tool || "tool";
    const at = { action_id: call.id };
    if (f.tool) fallback({ kind: "tool", name, ...at });
    if (f.output) fallback({ kind: "output", name, ...at });
  }, [call, f, fallback]);
}

function ToolCall({ call }: { call: CallNode }) {
  const { subagents } = useTranscript();
  const [expanded, setExpanded] = useState(false);
  const [opened, setOpened] = useState<"row" | "returned">();
  const row = useRef<HTMLButtonElement>(null);
  const returned = useRef<HTMLButtonElement>(null);
  const trigger = opened === "returned" ? returned : row;
  const anchor = useMemo(() => anchorAt(trigger), [trigger]);
  useCallFallback(call);
  const Icon = KIND_ICON[call.kind];
  const { label, error } = call;
  const failed = call.status === "failed";
  const task = call.task ? taskState({ ...call, task: call.task }) : undefined;
  const children = subagents.get(call.id) ?? [];
  const nests = children.length > 0;

  return (
    <div
      data-slot="trajectory-transcript-call"
      data-action-id={call.id}
      data-tool={call.kind}
      data-status={call.status}
      className={cn(
        "flex min-w-0 flex-col",
        call.read &&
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
                    {...(label.whole && { whole: true })}
                  />
                ) : (
                  label.subject
                )}
              </span>
            </>
          ) : null}
          {label.meta && hasMeta(label.meta) ? (
            <span className="text-muted-foreground ms-2 text-xs whitespace-nowrap">
              <MetaView meta={label.meta} />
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
      {call.todos ? <Todos todos={call.todos} /> : null}
      {call.message ? (
        <div className="ms-[26px] mt-0.5 mb-1">
          <Folded node={call.message} lines={3} />
        </div>
      ) : null}
      {call.diff ? <InlineDiff hunks={call.diff.hunks} /> : null}
      {nests && expanded ? (
        <ol className="border-border ms-[6px] mt-1 mb-1.5 flex flex-col gap-3 border-s ps-[19px]">
          {children.map((child) => (
            <Turns key={child.id} run={child} nested />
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
        call={call}
        open={opened !== undefined}
        onClose={() => setOpened(undefined)}
        anchor={anchor}
        trigger={trigger}
      />
    </div>
  );
}

/** Whether a label's facts draw anything: an Edit of no lines added or deleted has none. */
const hasMeta = (meta: Meta[]) =>
  meta.some((item) =>
    typeof item === "string"
      ? item !== ""
      : "path" in item
        ? true
        : item.added > 0 || item.deleted > 0,
  );

function InlineDiffHunk({ hunk }: { hunk: Hunk }) {
  const text = textOf(hunk.code);
  const lines = useMemo(
    () => linesOf(text, hunk.code.data?.tokens),
    [text, hunk],
  );
  const texts = text.split("\n");
  return (
    <CodeBlock className={COMMAND_CODE} tabStop={false}>
      {lines.map((tokens, i) => (
        <DiffLineRow
          key={i}
          tokens={tokens}
          line={hunk.lines[i] ?? [0, 4, []]}
          kind={hunk.kinds[i] ?? " "}
          text={texts[i] ?? ""}
        />
      ))}
    </CodeBlock>
  );
}

/**
 * An inline frameless diff under an Edit or Write row, matching the 1px
 * green and red guides of heredoc diffs, a long one collapsed behind a
 * toggle.
 */
function InlineDiff({ hunks }: { hunks: Hunk[] }) {
  const [expanded, setExpanded] = useState(false);
  const totalLines = hunks.reduce((sum, hunk) => sum + hunk.kinds.length, 0);
  const collapsible = totalLines > DIFF_COLLAPSE_AT;
  const shownHunks = useMemo(() => {
    if (!collapsible || expanded) return hunks;
    const out: Hunk[] = [];
    let left = DIFF_PREVIEW_LINES;
    for (const hunk of hunks) {
      if (left <= 0) break;
      const length = hunk.kinds.length;
      if (length <= left) {
        out.push(hunk);
        left -= length;
      } else {
        out.push(sliceHunk(hunk, left));
        left = 0;
      }
    }
    return out;
  }, [hunks, collapsible, expanded]);
  const hiddenLines = totalLines - DIFF_PREVIEW_LINES;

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
          <InlineDiffHunk hunk={hunk} />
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

/** A hunk's first `count` lines, its tokens cut where its text is. */
function sliceHunk(hunk: Hunk, count: number): Hunk {
  const value = textOf(hunk.code).split("\n").slice(0, count).join("\n");
  const tokens: number[] = [];
  let end = 0;
  for (const [start, stop, cls] of tokenRuns(hunk.code.data?.tokens)) {
    if (start >= value.length) break;
    tokens.push(start - end, Math.min(stop, value.length) - start, cls);
    end = Math.min(stop, value.length);
  }
  return {
    code: {
      ...hunk.code,
      children: [{ type: "text", value }],
      data: { tokens },
    },
    kinds: hunk.kinds.slice(0, count),
    lines: hunk.preview ?? hunk.lines.slice(0, count),
  };
}

function Todos({ todos }: { todos: NonNullable<CallNode["todos"]> }) {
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
            <span className={cn(active && "font-medium")}>{todo.text}</span>
          </li>
        );
      })}
    </ul>
  );
}

/** A token's text glued so it wraps at spaces only, a long scratchpad or home prefix drawn short when `short`. */
function tidy(token: Token, line: string, short: boolean): ReactNode {
  const before = (i: number) => line[token.column + i - 1] ?? " ";
  if (!short) return glued(token.text, before(0));
  const runs = shortRuns(token.text, line, token.column);
  if (runs.length === 1 && !("path" in runs[0]!))
    return glued(token.text, before(0));
  return runs.map((run) => {
    if (!("path" in run)) return glued(run.text, before(run.at));
    const rest = run.at + run.path.hidden.length;
    return (
      <span
        key={run.at}
        title={run.path.title}
        data-short={run.path.shown}
        className="before:content-[attr(data-short)]"
      >
        <span style={{ display: "none" }}>{run.path.hidden}</span>
        {glued(run.rest, before(rest))}
      </span>
    );
  });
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

/** A selection's text, a line apiece (a blank one too), hidden text in; deleted diff lines and controls out. */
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
  return plain(out);
}

type Box = { left: number; top: number; width: number; height: number };

/**
 * Each statement's boxes in the command's box, one per row its text takes,
 * measured from the drawn lines: again when the lines are drawn again or the
 * command's width changes.
 */
function useStatementBoxes(
  ref: RefObject<HTMLSpanElement | null>,
  statements: Shell["statements"],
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

function ShellCommand({ call, shell }: { call: CallNode; shell: Shell }) {
  const state = call.status;
  const { statements, role: rowRole } = shell;
  const skipped = useMemo(() => new Set(shell.skipped), [shell.skipped]);
  const readLines = useMemo(() => new Map(shell.quiet), [shell.quiet]);
  const seds = useMemo(() => sedsOf(shell, state === "failed"), [shell, state]);
  const box = useRef<HTMLSpanElement>(null);
  const boxes = useStatementBoxes(box, statements);
  const [hover, setHover] = useState<number>();
  const [markHover, setMarkHover] = useState(false);
  const [focused, setFocused] = useState(false);
  const [rowHover, setRowHover] = useState(false);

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
    if (i === -2 || (i >= 0 && statements![i]!.state === "skipped")) {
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
  const hovered = hover === undefined ? undefined : statements?.[hover];
  const first = shell.pieces[0] ? textOf(shell.pieces[0].code) : "";

  return (
    <>
      <button
        ref={row}
        type="button"
        data-slot="trajectory-transcript-command"
        data-action-id={call.id}
        data-status={state}
        aria-haspopup="dialog"
        aria-expanded={opened !== undefined}
        aria-label={`${shell.description ?? first.split("\n", 1)[0] ?? ""}: show the response`}
        title={
          hovered?.state === "skipped"
            ? SKIPPED
            : hovered?.noExit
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
          statements ? ROW_BASE : ROW,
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
          onCopy={(event) => copyExact(event, shell.command)}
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
              const failed = statements![i]!.state === "failed";
              return (
                <span
                  key={`${i}-${j}`}
                  aria-hidden
                  data-statement={statements![i]!.state}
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
          {shell.pieces.map((piece, i) => (
            <CommandPiece
              key={i}
              piece={piece}
              skipped={skipped}
              readLines={readLines}
              seds={seds}
            />
          ))}
        </span>
      </button>
      <CallResponse
        call={call}
        {...(opened !== undefined && opened >= 0 && { statement: opened })}
        open={opened !== undefined}
        onClose={() => setOpened(undefined)}
        anchor={anchor}
        trigger={row}
      />
    </>
  );
}

const COMMAND_CODE =
  "relative z-[1] [&_pre]:m-0! [&_pre]:rounded-none! [&_pre]:border-0! [&_pre]:bg-transparent! [&_pre]:p-0! [&_pre]:font-mono [&_pre]:text-[12.5px]! [&_pre]:leading-5! [&_pre]:whitespace-pre-wrap! [&_pre]:overflow-visible! [&_pre]:[overflow-wrap:anywhere] [&_pre]:[word-break:normal] [&_pre]:[hyphens:none]";

const GUIDE = "pointer-events-none absolute w-px bg-muted-foreground/20";

/**
 * Each line's spans of a sed editing files in place, by line in the folded
 * command: in bash outside a heredoc's body, unless the sed failed or never
 * ran (`sed -i ''` fails on GNU sed), as far as its statement's record or the
 * row's own status tells.
 */
function sedsOf(shell: Shell, failed: boolean): Map<number, SedSpan[]> {
  const seds = new Map<number, SedSpan[]>();
  for (const piece of shell.pieces) {
    const classes = piece.code.properties["className"];
    const bash = Array.isArray(classes) && classes.includes("language-bash");
    if (!bash || piece.block?.body || piece.kinds !== undefined) continue;
    textOf(piece.code)
      .split("\n")
      .forEach((text, i) => {
        const line = piece.from + i;
        const state =
          shell.statements?.find((s) => s.line <= line && line <= s.endLine)
            ?.state ?? "unknown";
        if (
          state === "skipped" ||
          state === "failed" ||
          (state === "unknown" && failed)
        )
          return;
        const spans = sedSpansIn(text);
        if (spans.length) seds.set(line, spans);
      });
  }
  return seds;
}

/** A line's tokens cut at each sed span's ends, and each span's tokens grouped: an option's muted, a script's as one. */
function withSeds(
  tokens: Token[],
  spans: readonly SedSpan[] | undefined,
): (Token | { sed: Extract<SedSpan, { kind: "script" }>; text: string })[] {
  if (!spans?.length) return tokens;
  const cuts = spans.flatMap((span) => [span.start, span.end]);
  const pieces = tokens.flatMap((token) => {
    const out: Token[] = [];
    let from = 0;
    for (const cut of cuts) {
      const at = cut - token.column;
      if (at > from && at < token.text.length) {
        out.push({
          ...token,
          text: token.text.slice(from, at),
          column: token.column + from,
        });
        from = at;
      }
    }
    out.push({
      ...token,
      text: token.text.slice(from),
      column: token.column + from,
    });
    return out;
  });
  const out: ReturnType<typeof withSeds> = [];
  for (const token of pieces) {
    const span = spans.find(
      (s) => token.column >= s.start && token.column < s.end,
    );
    if (!span) out.push(token);
    else if (span.kind === "option") out.push({ ...token, muted: true });
    else {
      const last = out.at(-1);
      if (last && "sed" in last && last.sed === span) last.text += token.text;
      else out.push({ sed: span, text: token.text });
    }
  }
  return out;
}

/** Text drawn by CSS, outside the line's text, so columns and copies keep the command as written. */
function Drawn({ text, className }: { text: string; className: string }) {
  return (
    <span
      data-text={text}
      className={cn("before:content-[attr(data-text)]", className)}
    />
  );
}

/**
 * A sed script drawn as its substitutions, each `find → replace` with its
 * flags small; a deletion is its find alone, struck. The script stays in the
 * text, hidden, and shows whole on hover.
 */
function SedScript({
  script,
  substitutions,
}: {
  script: string;
  substitutions: readonly Substitution[];
}) {
  return (
    <>
      <span style={{ display: "none" }}>{script}</span>
      <span data-sed="" title={script}>
        {substitutions.map((sub, k) => (
          <Fragment key={k}>
            {k > 0 && <Drawn text=";" className="text-muted-foreground pe-1" />}
            <Drawn
              text={glued(sub.find)}
              className="rounded-[3px] bg-red-600/[0.10] px-0.5 text-red-700 line-through decoration-red-700/50 dark:bg-red-400/[0.12] dark:text-red-400 dark:decoration-red-400/50"
            />
            {sub.replace !== "" && (
              <>
                <Drawn text="→" className="text-muted-foreground px-1" />
                <Drawn
                  text={glued(sub.replace)}
                  className="rounded-[3px] bg-emerald-600/[0.14] px-0.5 text-emerald-700 dark:bg-emerald-400/[0.16] dark:text-emerald-400"
                />
              </>
            )}
            {sub.flags && (
              <Drawn
                text={sub.flags}
                className="text-muted-foreground ms-0.5 text-[10px]"
              />
            )}
          </Fragment>
        ))}
      </span>
    </>
  );
}

const STRUCK: CSSProperties = {
  textDecoration: "line-through",
  textDecorationColor: "color-mix(in srgb,currentColor 60%,transparent)",
};

const DIFF_BG = {
  "+": "bg-emerald-600/[0.14] dark:bg-emerald-400/[0.16]",
  "-": "bg-red-600/[0.14] dark:bg-red-400/[0.16]",
} as Record<string, string>;
const DIFF_GUIDE = {
  "+": "bg-emerald-600 dark:bg-emerald-400",
  "-": "bg-red-600 dark:bg-red-400",
} as Record<string, string>;

/** A diff's line: coloured by its kind, its green or red guide at column 0, its text glued to wrap at spaces. */
function DiffLineRow({
  tokens,
  line,
  kind,
  text,
}: {
  tokens: Token[];
  line: Line;
  kind: string;
  text: string;
}) {
  const [start, hang, guides] = line;
  return (
    <span
      data-diff-line={kind === "+" ? "add" : kind === "-" ? "del" : "context"}
      className={DIFF_BG[kind]}
      style={{
        display: "block",
        position: "relative",
        minHeight: "1lh",
        paddingInlineStart: `${start}ch`,
        textIndent: `-${hang}ch`,
      }}
    >
      {tokens.map((token, j) => (
        <TokenSpan key={j} token={token}>
          {glued(token.text, text[token.column - 1] ?? " ")}
        </TokenSpan>
      ))}
      {guides.map(([column], g) => (
        <span
          key={g}
          aria-hidden="true"
          className={GUIDE}
          style={{ left: `${column}ch`, top: 0, bottom: 0 }}
        />
      ))}
      <span
        aria-hidden="true"
        className={cn(
          "pointer-events-none absolute w-px",
          DIFF_GUIDE[kind] ?? "bg-muted-foreground/20",
        )}
        style={{ left: 0, top: 0, bottom: 0 }}
      />
    </span>
  );
}

/**
 * One piece of a command: each line on the command's grid of columns, its
 * rows after the first hanging 4 columns in from its text, its indent guides,
 * what only connects muted, and a line that never ran faded and struck
 * through.
 */
function CommandPiece({
  piece,
  skipped,
  readLines,
  seds,
}: {
  piece: Piece;
  skipped: ReadonlySet<number>;
  readLines: ReadonlyMap<number, number>;
  seds: ReadonlyMap<number, SedSpan[]>;
}) {
  const value = textOf(piece.code);
  const lines = useMemo(
    () => linesOf(value, piece.code.data?.tokens, piece.muted),
    [value, piece],
  );
  const texts = value.split("\n");
  const { kinds, block } = piece;
  const drawn = (
    <CodeBlock className={COMMAND_CODE} tabStop={false}>
      {lines.map((tokens, i) => {
        const line = piece.lines[i] ?? [0, 4, []];
        if (kinds !== undefined) {
          return (
            <DiffLineRow
              key={i}
              tokens={tokens}
              line={line}
              kind={kinds[i] ?? " "}
              text={texts[i] ?? ""}
            />
          );
        }
        const [start, hang, guides] = line;
        const index = piece.from + i;
        const readIdx = readLines.get(index);
        const text = texts[i] ?? "";
        const indent = hang - 4;
        const struck = skipped.has(index);
        return (
          <span
            key={i}
            data-command-line={index}
            style={{
              display: "block",
              position: "relative",
              minHeight: "1lh",
              paddingInlineStart: `${start}ch`,
              textIndent: `-${hang}ch`,
              ...(struck
                ? { opacity: 0.45 }
                : readIdx !== undefined
                  ? {
                      opacity: `var(--st-all,var(--st-${readIdx},0.48))`,
                      transition: "opacity 120ms ease",
                    }
                  : {}),
            }}
          >
            {withSeds(tokens, seds.get(index)).map((token, j) => {
              if ("sed" in token) {
                return (
                  <SedScript
                    key={j}
                    script={token.text}
                    substitutions={token.sed.substitutions}
                  />
                );
              }
              const content = tidy(token, text, !block?.body);
              if (!struck || token.column + token.text.length <= indent) {
                return (
                  <TokenSpan key={j} token={token}>
                    {content}
                  </TokenSpan>
                );
              }
              const lead = Math.max(0, indent - token.column);
              if (lead === 0) {
                return (
                  <TokenSpan key={j} token={token} style={STRUCK}>
                    {content}
                  </TokenSpan>
                );
              }
              return (
                <TokenSpan key={j} token={token}>
                  {token.text.slice(0, lead)}
                  <span style={STRUCK}>{token.text.slice(lead)}</span>
                </TokenSpan>
              );
            })}
            {guides.map(([column, wraps], g) => (
              <span
                key={g}
                aria-hidden="true"
                className={GUIDE}
                style={{
                  left: `${column}ch`,
                  top: wraps ? "1lh" : 0,
                  bottom: 0,
                }}
              />
            ))}
          </span>
        );
      })}
    </CodeBlock>
  );
  if (!block) return drawn;
  return (
    <span
      {...(block.body && {
        "data-body-from": piece.from,
        "data-body-lines": piece.count,
      })}
      className="border-muted-foreground/20 block border-s"
      // One level under its command, a rule on its left.
      style={{
        marginInlineStart: `${block.at}ch`,
        paddingInlineStart: "calc(2ch - 1px)",
      }}
    >
      {drawn}
    </span>
  );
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

const resultOf = (call: CallNode) => call.children[0];

function CallResponse({
  call,
  statement,
  open,
  onClose,
  anchor,
  trigger,
}: {
  call: CallNode;
  statement?: number;
  open: boolean;
  onClose: () => void;
  anchor: ResponseAnchor;
  trigger: RefObject<HTMLElement | null>;
}) {
  const { scroller } = useTranscript();
  const result = resultOf(call);
  const terminal =
    result.kind === "terminal" && statement !== undefined
      ? result.terminals[statement + 1]
      : undefined;
  const title = (
    terminal?.text ??
    call.shell?.command ??
    [call.label.verb, call.label.subject].filter(Boolean).join(" ")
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
      {open ? (
        <ResponseBody
          call={call}
          result={result}
          {...(statement !== undefined && { statement })}
        />
      ) : null}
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

/** The command a terminal shows: its own, else its call's pieces' text and tokens. */
function commandOf(terminal: Terminal, shell: Shell): Code {
  if (terminal.command) return terminal.command;
  const tokens: number[] = [];
  let at = 0;
  let end = 0;
  const texts = shell.pieces.map((piece) => textOf(piece.code));
  shell.pieces.forEach((piece, i) => {
    for (const [start, stop, cls] of tokenRuns(piece.code.data?.tokens)) {
      tokens.push(at + start - end, stop - start, cls);
      end = at + stop;
    }
    at += texts[i]!.length + 1;
  });
  return {
    type: "element",
    tagName: "code",
    properties: {},
    children: [{ type: "text", value: texts.join("\n") }],
    data: { tokens },
  };
}

/**
 * A shell command's response as a terminal shows it: a prompt and the
 * command, what it printed (stderr in a muted red), the files it redirected
 * to, what it sent to /dev/null under a "discarded" divider, and a red exit
 * pill when it exited non-zero.
 */
function TerminalResponse({
  terminal,
  code,
  command,
}: {
  terminal: Terminal;
  code: Code;
  command: string;
}) {
  const { exit, truncated, discarded, redirects, pipedTo } = terminal;
  const value = textOf(code);
  const lines = useMemo(() => linesOf(value, code.data?.tokens), [value, code]);
  const texts = value.split("\n");
  const cut = truncated ? "\n…" : "";
  const shown = (text: string | undefined) =>
    text?.replace(/\n$/, "") ? `${text.replace(/\n$/, "")}${cut}` : undefined;
  const out = shown(terminal.stdout && textOf(terminal.stdout));
  const err = shown(terminal.stderr && textOf(terminal.stderr));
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
          <CodeBlock className={COMMAND_CODE} tabStop={false}>
            {lines.map((tokens, i) => (
              <Fragment key={i}>
                {i > 0 ? "\n" : null}
                <span className="line">
                  {tokens.map((token, j) => (
                    <TokenSpan key={j} token={token}>
                      {glued(token.text, texts[i]?.[token.column - 1] ?? " ")}
                    </TokenSpan>
                  ))}
                </span>
              </Fragment>
            ))}
          </CodeBlock>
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

function ResponseBody({
  call,
  result,
  statement,
}: {
  call: CallNode;
  result: ResultNode;
  statement?: number;
}) {
  switch (result.kind) {
    case "terminal": {
      const shell = call.shell!;
      const picked =
        statement === undefined ? undefined : result.terminals[statement + 1];
      const terminal = picked ?? result.terminals[0]!;
      const code = commandOf(terminal, shell);
      return (
        <TerminalResponse
          terminal={terminal}
          code={code}
          command={picked ? (picked.text ?? textOf(code)) : shell.command}
        />
      );
    }
    case "message":
      return <MessageResponse result={result} />;
    case "toolSearch":
      return <ToolSearchResponse result={result} />;
    case "skill":
      return <SkillResponse call={call} result={result} />;
    case "task":
      return <TaskResponse call={call} />;
    case "output": {
      const output = result.output ? textOf(result.output) : "";
      return (
        <div className="flex flex-col gap-4 p-4">
          {result.input ? <InputView input={result.input} /> : null}
          <Section label="Output">
            {output && result.agents ? (
              <p className="text-foreground/90 text-xs leading-relaxed break-words">
                {output}
              </p>
            ) : output ? (
              <pre
                className={cn(
                  "font-mono text-xs leading-relaxed break-words whitespace-pre-wrap",
                  call.status === "failed"
                    ? STATE_COLOR.failed
                    : "text-foreground/90",
                )}
              >
                {output}
              </pre>
            ) : (
              <p className="text-muted-foreground text-xs">No output.</p>
            )}
            {result.error ? (
              <p className={cn("mt-2 font-mono text-xs", STATE_COLOR.failed)}>
                {result.error}
              </p>
            ) : null}
          </Section>
        </div>
      );
    }
  }
}

type Result<K extends ResultNode["kind"]> = Extract<ResultNode, { kind: K }>;

const SMALL_TEXT = "text-foreground/90 text-xs leading-relaxed";

/** A skill call: the skill, what it is for, its arguments, and the instructions it loaded (else what the call said). */
function SkillResponse({
  call,
  result,
}: {
  call: CallNode;
  result: Result<"skill">;
}) {
  const { instructions } = call;
  return (
    <div className="flex flex-col gap-4 p-4">
      <div className="flex flex-col gap-0.5">
        <p className="font-mono text-sm font-medium">{result.name}</p>
        {result.description ? (
          <p className="text-muted-foreground text-xs leading-relaxed">
            {result.description}
          </p>
        ) : null}
      </div>
      {result.args ? (
        <Section label="Arguments">
          <p className={cn(SMALL_TEXT, "font-mono break-words")}>
            {result.args}
          </p>
        </Section>
      ) : null}
      {result.failure !== undefined ? (
        <p className={cn("font-mono text-xs", STATE_COLOR.failed)}>
          {result.failure}
        </p>
      ) : instructions ? (
        <Section label="Instructions">
          <Folded node={instructions} lines={10} />
        </Section>
      ) : result.output ? (
        <p className="text-muted-foreground text-xs">{result.output}</p>
      ) : null}
    </div>
  );
}

/**
 * A subagent call: what it came back with first (a background launch's
 * result from the notification that it finished, never the launch receipt;
 * else its own words), or while it runs, how long so far and the last thing
 * it said; then its brief, folded.
 */
function TaskResponse({ call }: { call: CallNode }) {
  const all = call.notices ?? [];
  const notice = all.at(-1);
  // A subagent notifies again each time it stops: the latest says where it stands, the earlier ones what it said then.
  const earlier = all.slice(0, -1).filter((n) => n.result);
  const facts = call.task!;
  const task = taskState({ ...call, task: facts });
  const result = notice?.result ?? facts.result;
  const progress = task.state === "running" ? call.progress : undefined;
  return (
    <div className="flex flex-col gap-4 p-4">
      <div className="flex flex-wrap items-center gap-y-1">
        {facts.title ? (
          <p className="text-sm font-medium">{facts.title}</p>
        ) : null}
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
          <TaskOutput text={facts.failure ?? ""} failed />
        ) : result ? (
          <Folded node={result} lines={12} />
        ) : task.state === "running" ? (
          progress ? (
            <Folded node={progress} lines={6} />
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
              <Folded key={i} node={n.result!} lines={3} />
            ))}
          </div>
        </Section>
      ) : null}
      {facts.brief ? (
        <Section label="Brief">
          <Folded node={facts.brief} lines={4} />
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
 * Prose at the popover's small size, folded to its first `lines` when long,
 * faded at its clamp. A click on it (or Enter or Space) unfolds it and folds
 * it again, as a thinking summary does. `toggle` false: it only fades out at
 * its clamp (a subagent's prompt, a task's result).
 */
function Folded({
  node,
  lines = 8,
  toggle = true,
}: {
  node: ProseNode;
  lines?: number;
  toggle?: boolean;
}) {
  const [open, setOpen] = useState(false);
  const long = node.data.lines > lines || node.data.chars > lines * 75;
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
      <Prose root={node} />
    </div>
  );
}

/** A message to another agent: who it went to, its gist, its words, and what became of it. */
function MessageResponse({ result }: { result: Result<"message"> }) {
  return (
    <div className="flex flex-col gap-3 p-4">
      <div className="flex flex-col gap-0.5">
        <p className="text-sm font-medium">
          {result.to
            ? `Message to ${result.to}`
            : result.broadcast
              ? "Broadcast"
              : "Message"}
        </p>
        {result.summary ? (
          <p className="text-muted-foreground text-xs">{result.summary}</p>
        ) : null}
      </div>
      {result.message?.type === "root" ? (
        <Folded node={result.message} />
      ) : result.message ? (
        <CodeView code={result.message} />
      ) : null}
      <p
        className={cn(
          "text-xs",
          result.delivery.failed ? STATE_COLOR.failed : "text-muted-foreground",
        )}
      >
        {result.delivery.text}
      </p>
      <details className="group text-xs">
        <summary className="text-muted-foreground hover:text-foreground select-none">
          Raw call
        </summary>
        <div className="mt-2 flex flex-col gap-2">
          <CodeView code={result.args} />
          {result.output ? (
            <pre className="text-foreground/90 font-mono text-xs leading-relaxed break-words whitespace-pre-wrap">
              {result.output}
            </pre>
          ) : null}
        </div>
      </details>
    </div>
  );
}

/** A ToolSearch call: what it asked for and the tools it loaded, by name. */
function ToolSearchResponse({ result }: { result: Result<"toolSearch"> }) {
  return (
    <div className="flex flex-col gap-4 p-4">
      {result.query !== undefined ? (
        <Section label="Query">
          <p className="text-foreground/90 font-mono text-xs break-words">
            {result.query}
          </p>
        </Section>
      ) : null}
      <Section label="Loaded">
        {result.loaded?.length ? (
          <ul className="text-foreground/90 flex flex-col gap-0.5 font-mono text-xs break-all">
            {result.loaded.map((name, i) => (
              <li key={i}>{name}</li>
            ))}
          </ul>
        ) : (
          <p className="text-muted-foreground text-xs">
            {result.loaded === undefined ? "No result recorded." : "No tools."}
          </p>
        )}
        {result.said && !result.error ? (
          <p className="text-muted-foreground mt-1 text-xs break-words whitespace-pre-wrap">
            {result.said}
          </p>
        ) : null}
        {result.error ? (
          <p className={cn("mt-1 font-mono text-xs", STATE_COLOR.failed)}>
            {result.error}
          </p>
        ) : null}
      </Section>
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

/** The columns a tab steps to, as a `<pre>` draws it (CSS `tab-size`'s default). */
const TAB_SIZE = 8;

/** How many columns a line's leading spaces and tabs take. */
function widthOf(line: string): number {
  let width = 0;
  for (const c of line) {
    if (c === " ") width++;
    else if (c === "\t") width += TAB_SIZE - (width % TAB_SIZE);
    else break;
  }
  return width;
}

/** Past this many characters a line (a minified bundle, say) leaves its view scrolling sideways, where wrapped it would fill screens. */
const WRAP_LIMIT = 1_000;

const WRAPPED_CODE =
  "[&_pre]:rounded-md! [&_pre]:border-t! [&_pre]:px-3! [&_pre]:py-2.5! [&_pre]:text-[12.5px]! [&_pre]:whitespace-pre-wrap! [&_pre]:[overflow-wrap:anywhere] [&_pre]:[word-break:normal] [&_pre]:[hyphens:none]";

/**
 * A token of a wrapped line, glued to wrap at spaces only, each tab in the
 * line's indentation (its first `indent` characters) drawn as wide as it
 * steps from where it sits: CSS counts tab stops from the padded edge, which
 * the hang moves.
 */
function wrappedText(
  token: Token,
  text: string,
  lead: string,
  indent: number,
): ReactNode {
  const out: ReactNode[] = [];
  let run = "";
  let runAt = token.column;
  const flush = () => {
    if (run) out.push(glued(run, text[runAt - 1] ?? " "));
    run = "";
  };
  [...token.text].forEach((c, k) => {
    const at = token.column + k;
    if (at < indent && c === "\t") {
      flush();
      const width = TAB_SIZE - (widthOf(lead.slice(0, at)) % TAB_SIZE);
      out.push(
        <span
          key={at}
          style={{
            display: "inline-block",
            width: `${width}ch`,
            overflow: "hidden",
            textIndent: 0,
            verticalAlign: "top",
          }}
        >
          {c}
        </span>,
      );
      return;
    }
    if (!run) runAt = at;
    run += c;
  });
  flush();
  return out;
}

/** The lines to draw of a file or a diff: from its first line with text through its last, else its first. */
function drawnRows(texts: readonly string[]): [from: number, to: number] {
  const from = texts.findIndex((text) => text.trim());
  return from < 0
    ? [0, 1]
    : [from, texts.findLastIndex((text) => text.trim()) + 1];
}

/**
 * A file's content or a diff in a response, wrapped to the popover's width:
 * each line on its own row, wrapped at spaces, its later rows hanging 4
 * columns in from its text, past its indentation and past a diff line's
 * `+`, `-` or space. Blank lines before and after its text aren't drawn;
 * copying it all gives it as written. A line past WRAP_LIMIT leaves it
 * scrolling.
 */
function WrappedCode({ code, diff = false }: { code: Code; diff?: boolean }) {
  const value = textOf(code);
  const lines = useMemo(() => linesOf(value, code.data?.tokens), [value, code]);
  const texts = value.split("\n");
  const rows = drawnRows(texts);
  if (texts.some((line) => line.length > WRAP_LIMIT))
    return (
      <div onCopy={(event) => copyExact(event, value)}>
        <CodeView code={code} rows={rows} />
      </div>
    );
  return (
    <div onCopy={(event) => copyExact(event, value)}>
      <CodeBlock className={WRAPPED_CODE} tabStop={false}>
        {lines.slice(...rows).map((tokens, k) => {
          const i = rows[0] + k;
          const text = texts[i] ?? "";
          // A diff's marker takes a column, as a space would.
          const lead = diff && /^[+-]/.test(text) ? ` ${text.slice(1)}` : text;
          const hang = widthOf(lead) + 4;
          const indent = lead.length - lead.trimStart().length;
          return (
            <span
              key={i}
              data-code-line={i + 1}
              style={{
                display: "block",
                minHeight: "1lh",
                paddingInlineStart: `${hang}ch`,
                textIndent: `-${hang}ch`,
              }}
            >
              {tokens.map((token, j) => (
                <TokenSpan key={j} token={token}>
                  {wrappedText(token, text, lead, indent)}
                </TokenSpan>
              ))}
            </span>
          );
        })}
      </CodeBlock>
    </div>
  );
}

function InputView({ input }: { input: Input }) {
  if ("change" in input) {
    return (
      <Section label="Change">
        <WrappedCode code={input.change} diff />
      </Section>
    );
  }
  if ("content" in input) {
    return (
      <Section label="Content">
        <WrappedCode code={input.content} />
      </Section>
    );
  }
  if ("prompt" in input) {
    return (
      <>
        {input.description ? (
          <p className="text-sm font-medium">{input.description}</p>
        ) : null}
        <Section label="Prompt">
          <Folded node={input.prompt} lines={4} />
        </Section>
      </>
    );
  }
  if ("fields" in input) {
    return (
      <Section label="Input">
        <dl className="grid grid-cols-[auto_minmax(0,1fr)] gap-x-3 gap-y-1 text-xs leading-relaxed">
          {input.fields.map(([key, value]) => (
            <Fragment key={key}>
              <dt className="text-muted-foreground">{key}</dt>
              <dd className="text-foreground/90 min-w-0 break-words whitespace-pre-wrap">
                {value}
              </dd>
            </Fragment>
          ))}
        </dl>
      </Section>
    );
  }
  return (
    <Section label="Input">
      <CodeView code={input.json} />
    </Section>
  );
}
