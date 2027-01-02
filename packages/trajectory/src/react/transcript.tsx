"use client";

import {
  Fragment,
  memo,
  useCallback,
  useEffect,
  useInsertionEffect,
  useMemo,
  useRef,
  useState,
  type ComponentProps,
  type ReactNode,
} from "react";
import {
  BellIcon,
  BookOpenTextIcon,
  BotIcon,
  BrainIcon,
  CircleAlertIcon,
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
  type LucideIcon,
} from "lucide-react";
import { totalsLine } from "../format.ts";
import { stopsOf, type Stops } from "../tree/background.ts";
import {
  taskState,
  textOf,
  type CallNode,
  type Meta,
  type NoticePart,
  type Part,
  type Prose as ProseNode,
  type StepNode,
  type SubagentNode,
  type ToolKind,
  type TrajectoryNode,
} from "../tree/nodes.ts";
import { anchorAt, CallResponse } from "./call-response.tsx";
import { ShortPaths } from "./command-lines.tsx";
import { cn, Prose } from "./content.tsx";
import { InlineDiff } from "./file-diff.tsx";
import { TaskChip, Todos, Totals } from "./progress.tsx";
import {
  Block,
  Folded,
  ICON,
  QUIET_OPACITY,
  ROW,
  RUNNING,
  STATE_COLOR,
  Thought,
} from "./rows.tsx";
import { ShellCommand } from "./shell-command.tsx";
import { TaskNoticeRow } from "./tasks.tsx";
import {
  TranscriptContext,
  useTranscript,
  type TrajectoryFallback,
  type TranscriptContextValue,
} from "./transcript-context.ts";

export type { TrajectoryFallback } from "./transcript-context.ts";

type Run = TrajectoryNode | SubagentNode;

type Turn = { id: string; steps: string[] } & (
  | { who: "user"; part: Part }
  | { who: "system"; step: StepNode }
  | { who: "agent"; parts: ({ key: string; part: Part } | CallNode[])[] }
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
    for (const [i, child] of step.children.entries()) {
      if (child.type === "root") {
        turn.parts.push({ key: `${id}:${i}`, part: child });
        continue;
      }
      const last = turn.parts.at(-1);
      if (Array.isArray(last) && last[0]!.tool === child.tool) last.push(child);
      else turn.parts.push([child]);
    }
  }
  return turns;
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
  run,
  index,
  header,
  nested = false,
}: {
  run: Run;
  index: TreeIndex;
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
  // A group can grow at either end. Keep one surviving call as its key.
  const previousGroups = useRef(new Set<string>());
  const groups = new Set<string>();
  useInsertionEffect(() => {
    previousGroups.current = groups;
  });
  const groupKey = (calls: CallNode[]) => {
    const anchor =
      calls.find((call) => previousGroups.current.has(call.id)) ?? calls[0]!;
    groups.add(anchor.id);
    return `call:${anchor.id}`;
  };
  const firstAgent = turns.findIndex((turn) => turn.who === "agent");

  return turns.map((turn, i) => {
    if (turn.who === "system") {
      return (
        <SystemRow
          key={`system-${keys[i]}`}
          step={turn.step}
          calls={index.calls}
        />
      );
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
        {turn.parts.map((item) =>
          Array.isArray(item) ? (
            <Calls key={groupKey(item)} calls={item} index={index} />
          ) : item.part.data.part === "thought" ? (
            <Block
              key={item.key}
              quiet
              icon={<BrainIcon className={ICON} strokeWidth={1.5} />}
            >
              <Thought root={item.part as ProseNode} />
            </Block>
          ) : (
            <Block
              key={item.key}
              quiet
              icon={<MessageSquareIcon className={ICON} strokeWidth={1.5} />}
            >
              <Prose root={item.part} />
            </Block>
          ),
        )}
      </li>
    );
  });
}

export function SystemRow({
  step,
  calls,
}: {
  step: Pick<StepNode, "children" | "stepId">;
  calls: ReadonlySet<string>;
}) {
  return step.children.map((child, i) =>
    child.type !== "root" ? null : child.data.part === "system" ? (
      <SystemText
        key={i}
        text={textOf(child)}
        tag={child.data.tag}
        failed={child.data.failed}
        stepId={step.stepId}
      />
    ) : child.data.part === "reminder" ? (
      <ReminderRow key={i} text={textOf(child)} />
    ) : child.data.part === "notice" ? (
      <TaskNoticeRow
        key={i}
        notice={child as ProseNode & { data: NoticePart }}
        calls={calls}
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
  failed,
  stepId,
}: {
  text: string;
  tag: string | undefined;
  failed: true | undefined;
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
    <li aria-label={failed ? "System error" : "System"} className="min-w-0">
      <Block
        quiet={!failed}
        icon={
          failed ? (
            <CircleAlertIcon
              className={cn(ICON, STATE_COLOR.failed)}
              strokeWidth={1.5}
            />
          ) : (
            <BellIcon className={ICON} strokeWidth={1.5} />
          )
        }
      >
        {more.length === 0 ? (
          <p
            className={cn(
              "text-[12.5px] break-words",
              failed && STATE_COLOR.failed,
            )}
          >
            {first}
          </p>
        ) : (
          <>
            <button
              type="button"
              aria-expanded={open}
              {...(open && { "data-open": "" })}
              onClick={() => setOpen((was) => !was)}
              className={cn(
                "focus-visible:ring-ring block w-full min-w-0 rounded-sm text-start text-[12.5px] break-words outline-none focus-visible:ring-1",
                failed && STATE_COLOR.failed,
              )}
            >
              {/* Safari doesn't clamp a button's own lines. */}
              <span className={open ? "block" : "line-clamp-2"}>{first}</span>
            </button>
            {open ? (
              <p
                className={cn(
                  "mt-1 text-[12.5px] break-words whitespace-pre-wrap",
                  failed ? STATE_COLOR.failed : "text-muted-foreground",
                )}
              >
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

/** Claude's mark, in its own color. */
const ClaudeMark = () => (
  <svg width="16" height="16" viewBox="0 0 24 24" fill="#D97757">
    <path d="m4.7144 15.9555 4.7174-2.6471.079-.2307-.079-.1275h-.2307l-.7893-.0486-2.6956-.0729-2.3375-.0971-2.2646-.1214-.5707-.1215-.5343-.7042.0546-.3522.4797-.3218.686.0608 1.5179.1032 2.2767.1578 1.6514.0972 2.4468.255h.3886l.0546-.1579-.1336-.0971-.1032-.0972L6.973 9.8356l-2.55-1.6879-1.3356-.9714-.7225-.4918-.3643-.4614-.1578-1.0078.6557-.7225.8803.0607.2246.0607.8925.686 1.9064 1.4754 2.4893 1.8336.3643.3035.1457-.1032.0182-.0728-.164-.2733-1.3539-2.4467-1.445-2.4893-.6435-1.032-.17-.6194c-.0607-.255-.1032-.4674-.1032-.7285L6.287.1335 6.6997 0l.9957.1336.419.3642.6192 1.4147 1.0018 2.2282 1.5543 3.0296.4553.8985.2429.8318.091.255h.1579v-.1457l.1275-1.706.2368-2.0947.2307-2.6957.0789-.7589.3764-.9107.7468-.4918.5828.2793.4797.686-.0668.4433-.2853 1.8517-.5586 2.9021-.3643 1.9429h.2125l.2429-.2429.9835-1.3053 1.6514-2.0643.7286-.8196.85-.9046.5464-.4311h1.0321l.759 1.1293-.34 1.1657-1.0625 1.3478-.8804 1.1414-1.2628 1.7-.7893 1.36.0729.1093.1882-.0183 2.8535-.607 1.5421-.2794 1.8396-.3157.8318.3886.091.3946-.3278.8075-1.967.4857-2.3072.4614-3.4364.8136-.0425.0304.0486.0607 1.5482.1457.6618.0364h1.621l3.0175.2247.7892.522.4736.6376-.079.4857-1.2142.6193-1.6393-.3886-3.825-.9107-1.3113-.3279h-.1822v.1093l1.0929 1.0686 2.0035 1.8092 2.5075 2.3314.1275.5768-.3218.4554-.34-.0486-2.2039-1.6575-.85-.7468-1.9246-1.621h-.1275v.17l.4432.6496 2.3436 3.5214.1214 1.0807-.17.3521-.6071.2125-.6679-.1214-1.3721-1.9246L14.38 17.959l-1.1414-1.9428-.1397.079-.674 7.2552-.3156.3703-.7286.2793-.6071-.4614-.3218-.7468.3218-1.4753.3886-1.9246.3157-1.53.2853-1.9004.17-.6314-.0121-.0425-.1397.0182-1.4328 1.9672-2.1796 2.9446-1.7243 1.8456-.4128.164-.7164-.3704.0667-.6618.4008-.5889 2.386-3.0357 1.4389-1.882.929-1.0868-.0062-.1579h-.0546l-6.3385 4.1164-1.1293.1457-.4857-.4554.0608-.7467.2307-.2429 1.9064-1.3114Z" />
  </svg>
);

function Calls({ calls, index }: { calls: CallNode[]; index: TreeIndex }) {
  return (
    <div className="flex flex-col gap-0.5">
      {calls.map((call) =>
        call.shell ? (
          <ShellCommand
            key={call.id}
            call={call}
            shell={call.shell}
            stops={index.stops}
          />
        ) : (
          <ToolCall key={call.id} call={call}>
            {index.subagents.get(call.id)?.map((run) => (
              <Turns key={run.id} run={run} index={index} nested />
            ))}
          </ToolCall>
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

interface TreeIndex {
  /** The calls the tree holds: a notification points back at one only when it is here (a page may hold some steps). */
  calls: ReadonlySet<string>;
  /** The subagents each call started, by the call's id. */
  subagents: ReadonlyMap<string, SubagentNode[]>;
  stops: Stops;
}

function indexOf(tree: TrajectoryNode, last: Stops | undefined): TreeIndex {
  const calls = new Set<string>();
  const subagents = new Map<string, SubagentNode[]>();
  const parts: StepNode["children"] = [];
  const walk = (run: Run) => {
    for (const node of run.children) {
      if (node.type === "subagent") {
        subagents.set(node.call, [...(subagents.get(node.call) ?? []), node]);
        walk(node);
        continue;
      }
      for (const child of node.children)
        if (child.type === "call") calls.add(child.id);
      parts.push(...node.children);
    }
  };
  walk(tree);
  return { calls, subagents, stops: stopsOf(parts, last) };
}

export type TrajectoryTreeTranscriptProps = Omit<
  ComponentProps<"div">,
  "children"
> & {
  /** Hears each step drawn with a generic view (TrajectoryFallback), once per kind and name per transcript. */
  onFallback?: (fallback: TrajectoryFallback) => void;
  /** A tree toTree made (`@assistant-ui/trajectory/tree`), highlighted where it was made. */
  tree: TrajectoryNode | undefined;
};

/**
 * A recorded run as a chat, drawn from a tree toTree made: the person's
 * prompt, then the agent's turn as a timeline of icons beside one text column
 * (what it said, what it thought, and each tool call), closed by the run's
 * totals. A click on a call opens what came back in a popover under it. It
 * never loads the converter or the highlighter, so a bundle that imports it
 * carries neither.
 */
export function TrajectoryTreeTranscript({
  tree,
  className,
  onFallback,
  ...props
}: TrajectoryTreeTranscriptProps) {
  const [scroller, setScroller] = useState<HTMLDivElement | null>(null);
  const stops = useRef<Stops>(undefined);
  const index = useMemo(() => tree && indexOf(tree, stops.current), [tree]);
  useInsertionEffect(() => {
    stops.current = index?.stops;
  }, [index]);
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
    () => ({ scroller, fallback }),
    [scroller, fallback],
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
          {tree && index ? (
            <Turns
              key={tree.id}
              run={tree}
              index={index}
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

/**
 * A tool call's row, `children` the steps of the subagents it started. Memoized, as ShellCommand is: a growing run
 * makes a new tree on every step, sharing each node that didn't change.
 */
export const ToolCall = memo(function ToolCall({
  call,
  children,
}: {
  call: CallNode;
  children?: ReactNode;
}) {
  const [expanded, setExpanded] = useState(false);
  const [opened, setOpened] = useState<"row" | "returned">();
  const row = useRef<HTMLButtonElement>(null);
  const returned = useRef<HTMLButtonElement>(null);
  const trigger = opened === "returned" ? returned : row;
  const anchor = useMemo(() => anchorAt(trigger), [trigger]);
  useCallFallback(call);
  // A newer host can name a kind this page has no icon for.
  const Icon = Object.hasOwn(KIND_ICON, call.kind)
    ? KIND_ICON[call.kind]
    : KIND_ICON.other;
  const { label, error } = call;
  const failed = call.status === "failed";
  const task = call.task ? taskState({ ...call, task: call.task }) : undefined;
  const nests = children !== undefined;

  return (
    <div
      data-slot="trajectory-transcript-call"
      data-action-id={call.id}
      data-tool={call.kind}
      data-status={call.status}
      className={cn(
        "flex min-w-0 flex-col",
        call.read &&
          cn(
            QUIET_OPACITY,
            "transition-opacity duration-150 focus-within:opacity-100 hover:opacity-100",
          ),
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
            call.status === "running" && RUNNING,
          )}
        >
          <Icon className={ICON} strokeWidth={1.5} />
        </span>
        <span className="min-w-0 break-words">
          {call.status === "running" && !task ? (
            <>
              <span className="sr-only">Running:</span>{" "}
            </>
          ) : null}
          <span className="font-medium">{label.verb}</span>
          {label.subject ? (
            <>
              {" "}
              <span
                className={cn(
                  "text-foreground/80",
                  label.mono && "font-mono text-[12.5px]",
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
            <>
              {" "}
              <span className="text-muted-foreground ms-1 text-xs">
                <MetaView meta={label.meta} />
              </span>
            </>
          ) : null}
          {failed && !task ? <span className="sr-only">, failed</span> : null}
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
          {children}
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
});

/** Whether a label's facts draw anything: an Edit of no lines added or deleted has none. */
const hasMeta = (meta: Meta[]) =>
  meta.some((item) =>
    typeof item === "string"
      ? item !== ""
      : "path" in item
        ? true
        : item.added > 0 || item.deleted > 0,
  );
