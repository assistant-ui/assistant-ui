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
import { cn } from "@/lib/utils";
import {
  atastTaskState,
  INLINE_DIFF_COLLAPSE_AT,
  INLINE_DIFF_PREVIEW_LINES,
  MUTED,
  spanRuns,
  TOKEN_CLASSES,
  TOKEN_STYLES,
  type AtastCall,
  type AtastCode,
  type AtastDiff,
  type AtastHunk,
  type AtastInput,
  type AtastLabel,
  type AtastLine,
  type AtastMarkdown,
  type AtastMeta,
  type AtastPiece,
  type AtastResponse,
  type AtastRoot,
  type AtastShell,
  type AtastStep,
  type AtastStepChild,
  type AtastTaskNotice,
  type AtastTaskState,
  type AtastTerminal,
  type AtastTodos,
  type AtastTrajectory,
  type CallState,
  type MdastNode,
  type ToolKind,
} from "./atast";
import { formatDuration } from "../utils/duration";
import { ResponsePopover, type ResponseAnchor } from "./response-popover";
import { glued, plain, shortRuns } from "./command-text";

/**
 * A step the transcript draws with its generic view, for its host to notice
 * what it has no view for: a tool it doesn't know (`tool`), a tool output it
 * shows as raw JSON (`output`), or a system row that is raw markup (`system`,
 * named by its tag). Each kind and name is reported once per transcript.
 */
export interface AtifFallback {
  kind: "tool" | "output" | "system";
  name: string;
  action_id?: string;
  step_id?: number;
}

interface TranscriptContextValue {
  /** Says a generic view drew something (AtifFallback), once per kind and name per transcript. */
  fallback: (fallback: AtifFallback) => void;
  trajectories: ReadonlyMap<string, AtastTrajectory>;
  /** The calls `view` holds: a notification points back at one only when it is here (a page may hold some steps). */
  calls: ReadonlySet<string>;
  /** The element that scrolls: a response stays inside it. */
  scroller: HTMLDivElement | null;
}

const TranscriptContext = createContext<TranscriptContextValue | null>(null);

const useTranscript = () => {
  const value = useContext(TranscriptContext);
  if (!value) {
    throw new Error("AtastTranscript parts render inside AtastTranscript");
  }
  return value;
};

const ICON = "size-3.5 shrink-0";

const STATE_COLOR: Record<CallState, string> = {
  done: "text-emerald-600 dark:text-emerald-400",
  failed: "text-red-600 dark:text-red-400",
  unknown: "text-muted-foreground",
};

const plural = (count: number, one: string, many = `${one}s`) =>
  `${count} ${count === 1 ? one : many}`;

/**
 * An atast document (atast.ts) as a chat: the person's prompt, then the
 * agent's turn as a timeline of icons beside one text column (what it said,
 * what it thought, and each tool call), closed by the run's totals. A click on
 * a call opens what came back in a popover under it. It draws what `view`
 * says and decides nothing of its own: fromAtif (from-atif.ts) made every
 * decision, where the document was.
 */
export function AtastTranscript({
  view,
  className,
  onFallback,
  ...props
}: Omit<ComponentProps<"div">, "children"> & {
  view: AtastRoot;
  /** Hears each step drawn with a generic view (AtifFallback), once per kind and name per transcript. */
  onFallback?: (fallback: AtifFallback) => void;
}) {
  const [scroller, setScroller] = useState<HTMLDivElement | null>(null);
  const trajectories = useMemo(
    () => new Map(view.children.map((t) => [t.data.id, t])),
    [view],
  );
  const calls = useMemo(() => {
    const out = new Set<string>();
    for (const t of view.children)
      for (const step of t.children)
        for (const child of step.children)
          if (child.type === "call") out.add(child.data.id);
    return out;
  }, [view]);
  const heard = useRef(onFallback);
  useInsertionEffect(() => {
    heard.current = onFallback;
  }, [onFallback]);
  const reported = useRef(new Set<string>());
  const fallback = useCallback((f: AtifFallback) => {
    const key = `${f.kind}\0${f.name}`;
    if (!heard.current || reported.current.has(key)) return;
    reported.current.add(key);
    heard.current(f);
  }, []);
  const context = useMemo<TranscriptContextValue>(
    () => ({ trajectories, calls, scroller, fallback }),
    [trajectories, calls, scroller, fallback],
  );
  const root = view.children[0];
  const model = root?.data.model;
  useEdgeFades(scroller);

  return (
    <TranscriptContext.Provider value={context}>
      <div
        ref={setScroller}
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
              trajectory={root}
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
          {root ? (
            <Totals line={root.data.totals} status={root.data.status} />
          ) : null}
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

type Part =
  | { kind: "text"; node: AtastMarkdown }
  | { kind: "thought"; text: string }
  | { kind: "calls"; calls: AtastCall[] };

/** A turn of the run; `id` is its first step's, `steps` all of its steps' keys. */
type Turn = { id: string; steps: string[] } & (
  | { who: "user"; step: AtastStep }
  | { who: "system"; step: AtastStep }
  | { who: "agent"; parts: Part[] }
);

function turnsOf(steps: readonly AtastStep[], nested: boolean): Turn[] {
  const turns: Turn[] = [];
  for (const step of steps) {
    if (step.data.hiddenBy !== undefined) continue;
    const id = step.data.key;
    if (step.data.source === "user") {
      if (step.children.length)
        turns.push({ id, steps: [id], who: "user", step });
      continue;
    }
    if (step.data.source === "system") {
      if (!nested && step.children.length)
        turns.push({ id, steps: [id], who: "system", step });
      continue;
    }
    if (step.data.source !== "agent") continue;
    let turn = turns.at(-1);
    if (turn?.who !== "agent") {
      turn = { id, steps: [], who: "agent", parts: [] };
      turns.push(turn);
    }
    turn.steps.push(id);
    for (const child of step.children) {
      if (child.type === "text") {
        turn.parts.push({ kind: "text", node: child.children[0] });
      } else if (child.type === "thought") {
        turn.parts.push({ kind: "thought", text: child.value });
      } else if (child.type === "call") {
        const last = turn.parts.at(-1);
        if (last?.kind === "calls" && last.calls[0]!.name === child.name) {
          last.calls.push(child);
        } else {
          turn.parts.push({ kind: "calls", calls: [child] });
        }
      }
    }
  }
  return turns;
}

function Turns({
  trajectory,
  header,
  nested = false,
}: {
  trajectory: AtastTrajectory;
  header?: ReactNode;
  nested?: boolean;
}) {
  const turns = useMemo(
    () => turnsOf(trajectory.children, nested),
    [trajectory.children, nested],
  );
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
      const child = turn.step.children[0]!;
      return child.type === "message" ? (
        <li
          key={keys[i]}
          aria-label="Message"
          className="border-border max-w-[85%] min-w-0 self-end rounded-2xl border px-3.5 py-2.5"
        >
          <p className="text-muted-foreground mb-1 flex min-w-0 items-center gap-1.5 text-[12.5px]">
            {child.data.via.channel === "board" ? (
              <SquareKanbanIcon className={ICON} strokeWidth={1.5} />
            ) : (
              <InboxIcon className={ICON} strokeWidth={1.5} />
            )}
            <span className="truncate">{child.data.via.label}</span>
          </p>
          <Markdown node={child.children[0]} />
        </li>
      ) : child.type === "prompt" ? (
        <li
          key={keys[i]}
          aria-label="Prompt"
          className="bg-muted max-w-[85%] min-w-0 self-end rounded-2xl px-3.5 py-2.5"
        >
          <Markdown node={child.children[0]} />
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
          part.kind === "text" ? (
            <Block
              key={j}
              quiet
              icon={<MessageSquareIcon className={ICON} strokeWidth={1.5} />}
            >
              <Markdown node={part.node} />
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
            <Calls key={j} calls={part.calls} />
          ),
        )}
      </li>
    );
  });
}

function SystemRow({ step }: { step: AtastStep }) {
  return step.children.map((child: AtastStepChild, i) =>
    child.type === "systemText" ? (
      <SystemText
        key={i}
        text={child.value}
        tag={child.data.tag}
        stepId={step.data.stepId}
      />
    ) : child.type === "reminder" ? (
      <ReminderRow key={i} text={child.value} />
    ) : child.type === "taskNotice" ? (
      <TaskNoticeRow key={i} notice={child} />
    ) : null,
  );
}

function TaskNoticeRow({ notice }: { notice: AtastTaskNotice }) {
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
  return (
    <li aria-label="Task notification" className="min-w-0">
      <Block quiet icon={<BotIcon className={ICON} strokeWidth={1.5} />}>
        <p className="text-[12.5px] break-words">
          {data.summary ?? `Task ${data.status ?? "finished"}`}
          {data.failed ? (
            <span
              data-slot="atif-transcript-notice-status"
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
        {data.result && !linked ? (
          <div className="mt-1">
            <Folded node={data.result} toggle={false} />
          </div>
        ) : null}
        {data.usage && !linked ? (
          <p className="text-muted-foreground mt-1 text-[11.5px]">
            {data.usage}
          </p>
        ) : null}
      </Block>
    </li>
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

// ---------------------------------------------------------------- code

/** A token class's color: github-light's and github-dark-dimmed's, unless the page sets `--aui-tok-<class>`. */
const tokenStyle = (cls: number): CSSProperties => {
  const [light, dark] = TOKEN_STYLES[cls] ?? TOKEN_STYLES[0]!;
  return {
    color: `var(--aui-tok-${TOKEN_CLASSES[cls]}, light-dark(${light}, ${dark}))`,
  };
};

interface Token {
  text: string;
  /** Its column in its line. */
  column: number;
  cls: number;
  muted: boolean;
}

/** `value`'s lines, each as its tokens. */
function linesOf(value: string, spans: readonly number[] | undefined) {
  const runs = spanRuns(spans);
  const lines: Token[][] = [];
  let r = 0;
  let at = 0;
  for (const line of value.split("\n")) {
    const end = at + line.length;
    const tokens: Token[] = [];
    let i = at;
    const push = (to: number, cls: number) => {
      if (to <= i) return;
      tokens.push({
        text: value.slice(i, to),
        column: i - at,
        cls: cls & ~MUTED,
        muted: (cls & MUTED) !== 0,
      });
      i = to;
    };
    while (i < end) {
      while (r < runs.length && runs[r]![1] <= i) r++;
      const run = runs[r];
      if (!run || run[0] >= end) {
        push(end, 0);
        break;
      }
      if (run[0] > i) push(run[0], 0);
      else push(Math.min(run[1], end), run[2]);
    }
    lines.push(tokens);
    at = end + 1;
  }
  return lines;
}

function TokenSpan({
  token,
  children,
  style,
}: {
  token: Token;
  children: ReactNode;
  style?: CSSProperties;
}) {
  if (token.cls === 0 && !token.muted && !style) return children;
  return (
    <span
      className={token.muted ? "text-muted-foreground!" : undefined}
      style={{
        ...(token.cls !== 0 || token.muted ? tokenStyle(token.cls) : {}),
        ...style,
      }}
    >
      {children}
    </span>
  );
}

const containerClassName =
  "aui-shiki-base [&_pre]:border-border/50 [&_pre]:bg-muted/30! [&_.line]:px-0! [&_pre]:overflow-x-auto [&_pre]:rounded-t-none [&_pre]:rounded-b-xl [&_pre]:border [&_pre]:border-t-0 [&_pre]:p-3.5 [&_pre]:text-[13px] [&_pre]:leading-relaxed";

const PRE_STYLE: CSSProperties = {
  backgroundColor: "light-dark(#fff, #22272e)",
  color: "light-dark(#24292e, #adbac7)",
};

/** A code block, drawn as the transcript's highlighter draws one: a `pre` of lines, each its tokens. */
function CodeBlock({
  className,
  tabStop = true,
  children,
}: {
  className: string;
  tabStop?: boolean;
  children: ReactNode;
}) {
  return (
    <div className={cn(containerClassName, className)}>
      <pre
        className="shiki shiki-themes github-light github-dark-dimmed"
        style={PRE_STYLE}
        {...(tabStop && { tabIndex: 0 })}
      >
        <code>{children}</code>
      </pre>
    </div>
  );
}

const BOXED_CODE =
  "[&_pre]:rounded-md! [&_pre]:border-t! [&_pre]:px-3! [&_pre]:py-2.5! [&_pre]:text-[12.5px]!";

/** A code block in a popover or in markdown: boxed, its lines as written. */
function Code({ node }: { node: AtastCode }) {
  const lines = useMemo(() => linesOf(node.value, node.data?.spans), [node]);
  return (
    <CodeBlock className={BOXED_CODE}>
      {lines.map((tokens, i) => (
        <Fragment key={i}>
          {i > 0 ? "\n" : null}
          <span className="line">
            {tokens.map((token, j) => (
              <TokenSpan key={j} token={token}>
                {token.text}
              </TokenSpan>
            ))}
          </span>
        </Fragment>
      ))}
    </CodeBlock>
  );
}

const COMMAND_CODE =
  "relative z-[1] [&_pre]:m-0! [&_pre]:rounded-none! [&_pre]:border-0! [&_pre]:bg-transparent! [&_pre]:p-0! [&_pre]:font-mono [&_pre]:text-[12.5px]! [&_pre]:leading-5! [&_pre]:whitespace-pre-wrap! [&_pre]:overflow-visible! [&_pre]:[overflow-wrap:anywhere] [&_pre]:[word-break:normal] [&_pre]:[hyphens:none]";

const GUIDE = "pointer-events-none absolute w-px bg-muted-foreground/20";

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
  line: AtastLine;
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

function InlineDiffHunk({ hunk }: { hunk: AtastHunk }) {
  const lines = useMemo(() => linesOf(hunk.value, hunk.data.spans), [hunk]);
  const texts = hunk.value.split("\n");
  return (
    <CodeBlock className={COMMAND_CODE} tabStop={false}>
      {lines.map((tokens, i) => (
        <DiffLineRow
          key={i}
          tokens={tokens}
          line={hunk.data.lines[i] ?? [0, 4, []]}
          kind={hunk.data.kinds[i] ?? " "}
          text={texts[i] ?? ""}
        />
      ))}
    </CodeBlock>
  );
}

/**
 * Inline frameless diff under Edit/Write tool rows, matching the 1px
 * green/red guide style of heredoc diffs and collapsing long diffs behind a
 * toggle.
 */
function InlineDiff({ diff }: { diff: AtastDiff }) {
  const [expanded, setExpanded] = useState(false);
  const hunks = diff.children;
  const totalLines = hunks.reduce(
    (sum, hunk) => sum + hunk.data.kinds.length,
    0,
  );
  const collapsible = totalLines > INLINE_DIFF_COLLAPSE_AT;
  const shownHunks = useMemo(() => {
    if (!collapsible || expanded) return hunks;
    const out: AtastHunk[] = [];
    let left = INLINE_DIFF_PREVIEW_LINES;
    for (const hunk of hunks) {
      if (left <= 0) break;
      const length = hunk.data.kinds.length;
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
  const hiddenLines = totalLines - INLINE_DIFF_PREVIEW_LINES;

  return (
    <div
      data-slot="atif-transcript-diff"
      className="ms-[26px] mt-0.5 mb-1 min-w-0"
    >
      {shownHunks.map((hunk, index) => (
        <div key={index}>
          {index > 0 ? (
            <div
              aria-hidden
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

/** A hunk's first `count` lines, its spans cut where its text is. */
function sliceHunk(hunk: AtastHunk, count: number): AtastHunk {
  const texts = hunk.value.split("\n").slice(0, count);
  const value = texts.join("\n");
  const spans: number[] = [];
  let end = 0;
  for (const [start, stop, cls] of spanRuns(hunk.data.spans)) {
    if (start >= value.length) break;
    spans.push(start - end, Math.min(stop, value.length) - start, cls);
    end = Math.min(stop, value.length);
  }
  return {
    ...hunk,
    value,
    data: {
      kinds: hunk.data.kinds.slice(0, count),
      lines: hunk.data.preview ?? hunk.data.lines.slice(0, count),
      ...(spans.length && { spans }),
    },
  };
}

function Todos({ node }: { node: AtastTodos }) {
  return (
    <ul aria-label="Todos" className="ms-[26px] flex flex-col gap-0.5 py-1">
      {node.children.map((todo, index) => {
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
            <span className={cn(active && "font-medium")}>{todo.value}</span>
          </li>
        );
      })}
    </ul>
  );
}

// ---------------------------------------------------------------- markdown

const MARKDOWN =
  "min-w-0 break-words [&_a]:underline [&_a]:underline-offset-2 [&_blockquote]:border-s-2 [&_blockquote]:ps-3 [&_h1]:font-semibold [&_h2]:font-semibold [&_h3]:font-semibold [&_hr]:border-border [&_li+li]:mt-1 [&_ol]:list-decimal [&_ol]:ps-5 [&_ul]:list-disc [&_ul]:ps-5 [&>*+*]:mt-2.5 [&_:not(pre)>code]:bg-foreground/[0.06] [&_:not(pre)>code]:rounded-sm [&_:not(pre)>code]:px-1 [&_:not(pre)>code]:py-px [&_:not(pre)>code]:font-mono [&_:not(pre)>code]:text-[0.9em]";

/** Whether a Markdown element sits inside a link, where an image can't be another one. */
const InLink = createContext(false);

/** A remote image would tell the run's author who opened it: a link instead, or text inside a link. */
function MarkdownImage({ src, alt }: { src: string; alt: string }) {
  const inLink = useContext(InLink);
  return src && !inLink ? (
    <a href={src} target="_blank" rel="noopener noreferrer">
      {alt || src}
    </a>
  ) : (
    <span>{alt || (inLink ? "image" : "")}</span>
  );
}

const ALIGN = (align: unknown): CSSProperties | undefined =>
  typeof align === "string" ? { textAlign: align as "left" } : undefined;

/** A list's items take their paragraphs as blocks only when it is loose. */
const listLoose = (list: MdastNode) =>
  list["spread"] === true ||
  (list.children ?? []).some((item) => item["spread"] === true);

function mdChildren(nodes: MdastNode[] | undefined, loose?: boolean) {
  return (nodes ?? []).map((child, i) => (
    <MdNode key={i} node={child} {...(loose !== undefined && { loose })} />
  ));
}

/** An mdast node as react-markdown (with GFM) draws it. */
function MdNode({ node, loose }: { node: MdastNode; loose?: boolean }) {
  const kids = () => mdChildren(node.children);
  switch (node.type) {
    case "root":
      return <>{kids()}</>;
    case "text":
      return <>{node.value}</>;
    case "paragraph":
      return loose === false ? <>{kids()}</> : <p>{kids()}</p>;
    case "heading": {
      const Tag =
        `h${Math.min(6, Math.max(1, Number(node["depth"]) || 1))}` as "h1";
      return <Tag>{kids()}</Tag>;
    }
    case "thematicBreak":
      return <hr />;
    case "blockquote":
      return <blockquote>{kids()}</blockquote>;
    case "list": {
      const items = mdChildren(node.children, listLoose(node));
      const tasks = (node.children ?? []).some(
        (item) => typeof item["checked"] === "boolean",
      );
      const className = tasks ? "contains-task-list" : undefined;
      if (node["ordered"]) {
        const start = Number(node["start"] ?? 1);
        return (
          <ol className={className} {...(start !== 1 && { start })}>
            {items}
          </ol>
        );
      }
      return <ul className={className}>{items}</ul>;
    }
    case "listItem": {
      const checked = node["checked"];
      const task = typeof checked === "boolean";
      const children = node.children ?? [];
      return (
        <li className={task ? "task-list-item" : undefined}>
          {task ? (
            <>
              <input type="checkbox" checked={checked} disabled readOnly />{" "}
            </>
          ) : null}
          {children.map((child, i) => (
            <MdNode
              key={i}
              node={child}
              loose={loose ?? node["spread"] === true}
            />
          ))}
        </li>
      );
    }
    case "table": {
      const align = (node["align"] as unknown[] | undefined) ?? [];
      const [head, ...body] = node.children ?? [];
      const row = (r: MdastNode, cell: "th" | "td", key: number) => (
        <tr key={key}>
          {(r.children ?? []).map((c, i) => {
            const Cell = cell;
            return (
              <Cell key={i} style={ALIGN(align[i])}>
                {mdChildren(c.children)}
              </Cell>
            );
          })}
        </tr>
      );
      return (
        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-[13px] [&_td]:border-b [&_td]:py-1 [&_td]:pe-3 [&_td]:align-top [&_th]:border-b [&_th]:py-1 [&_th]:pe-3 [&_th]:text-start [&_th]:font-medium">
            {head ? <thead>{row(head, "th", 0)}</thead> : null}
            {body.length ? (
              <tbody>{body.map((r, i) => row(r, "td", i))}</tbody>
            ) : null}
          </table>
        </div>
      );
    }
    case "code":
      return <Code node={node as unknown as AtastCode} />;
    case "inlineCode":
      return <code>{node.value}</code>;
    case "emphasis":
      return <em>{kids()}</em>;
    case "strong":
      return <strong>{kids()}</strong>;
    case "delete":
      return <del>{kids()}</del>;
    case "break":
      return <br />;
    case "link": {
      const href = String(node["url"] ?? "");
      return href ? (
        <a href={href} target="_blank" rel="noopener noreferrer">
          <InLink.Provider value>{kids()}</InLink.Provider>
        </a>
      ) : (
        <span>{kids()}</span>
      );
    }
    case "image":
      return (
        <MarkdownImage
          src={String(node["url"] ?? "")}
          alt={String(node["alt"] ?? "")}
        />
      );
    case "footnoteReference":
      return <sup>[{String(node["label"] ?? node["identifier"] ?? "")}]</sup>;
    case "footnoteDefinition":
      return (
        <div>
          <sup>[{String(node["label"] ?? node["identifier"] ?? "")}]</sup>{" "}
          {kids()}
        </div>
      );
    default:
      return node.children ? <>{kids()}</> : null;
  }
}

const Markdown = memo(function Markdown({ node }: { node: AtastMarkdown }) {
  return (
    <div className={MARKDOWN}>
      <MdNode node={node.children[0]} />
    </div>
  );
});

const SMALL_TEXT = "text-foreground/90 text-xs leading-relaxed";

/**
 * Markdown at the popover's small size, folded to its first `lines` when
 * long, faded at its clamp. A click on it (or Enter or Space) unfolds it and
 * folds it again, as a thinking summary does. `toggle` false: it only fades
 * out at its clamp (a subagent's prompt, a task's result).
 */
function Folded({
  node,
  lines = 8,
  toggle = true,
}: {
  node: AtastMarkdown;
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
      <Markdown node={node} />
    </div>
  );
}

// ---------------------------------------------------------------- calls

function Calls({ calls }: { calls: AtastCall[] }) {
  return (
    <div className="flex flex-col gap-0.5">
      {calls.map((call) => {
        const shell = call.children.find(
          (child): child is AtastShell => child.type === "shell",
        );
        return shell ? (
          <ShellCommand key={call.data.id} call={call} shell={shell} />
        ) : (
          <ToolCall key={call.data.id} call={call} />
        );
      })}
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

function Meta({ meta }: { meta: AtastMeta[] }) {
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

const DAY_MS = 86_400_000;

const TASK_CHIP: Record<AtastTaskState["state"], string> = {
  running: "text-muted-foreground border-border",
  done: "text-emerald-600 dark:text-emerald-400 border-emerald-600/30 dark:border-emerald-400/30",
  failed:
    "text-red-600 dark:text-red-400 border-red-600/30 dark:border-red-400/30",
};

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

/** A subagent's state as a chip: running for how long so far, or done or failed after how long. */
function TaskChip({ task }: { task: AtastTaskState }) {
  const now = useNow(task.state === "running" && task.since !== undefined);
  const ms =
    task.state === "running"
      ? task.since === undefined
        ? undefined
        : now - task.since
      : task.ms;
  return (
    <span
      data-slot="atif-transcript-task-state"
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

const ROW =
  "hover:bg-foreground/[0.04] -mx-1.5 grid w-[calc(100%+12px)] grid-cols-[14px_minmax(0,1fr)] items-start gap-3 rounded-md px-1.5 py-[3px] text-start outline-none focus-visible:ring-1 focus-visible:ring-ring dark:hover:bg-foreground/[0.06]";

const responseOf = (call: AtastCall) => call.children.at(-1) as AtastResponse;
const shellOf = (call: AtastCall) =>
  call.children.find((child): child is AtastShell => child.type === "shell");

function useCallFallback(call: AtastCall) {
  const { fallback } = useTranscript();
  const f = call.data.fallback;
  useEffect(() => {
    if (!f) return;
    const name = call.name || "tool";
    const at = { action_id: call.data.id };
    if (f.tool) fallback({ kind: "tool", name, ...at });
    if (f.output) fallback({ kind: "output", name, ...at });
  }, [call, f, fallback]);
}

function ToolCall({ call }: { call: AtastCall }) {
  const { trajectories } = useTranscript();
  const [expanded, setExpanded] = useState(false);
  const [opened, setOpened] = useState<"row" | "returned">();
  const row = useRef<HTMLButtonElement>(null);
  const returned = useRef<HTMLButtonElement>(null);
  const trigger = opened === "returned" ? returned : row;
  const anchor = useMemo(() => anchorAt(trigger), [trigger]);
  useCallFallback(call);
  const Icon = KIND_ICON[call.kind];
  const label = call.children[0] as AtastLabel;
  const task = call.data.task
    ? atastTaskState(call.data.task, call.data.binding?.notices?.at(-1))
    : undefined;
  const { failed, error } = call.data;
  const children = (call.data.trajectories ?? []).flatMap((id) => {
    const t = trajectories.get(id);
    return t ? [t] : [];
  });
  const nests = children.length > 0;
  const body = call.children.slice(1, -1);

  return (
    <div
      data-slot="atif-transcript-call"
      data-action-id={call.data.id}
      data-tool={call.kind}
      data-status={call.data.status}
      className={cn(
        "flex min-w-0 flex-col",
        call.data.read &&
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
          {label.data.subject ? (
            <>
              {" "}
              <span
                className={cn(
                  "text-foreground/80",
                  label.data.mono && "font-mono text-[12.5px] break-all",
                )}
              >
                {label.data.mono ? (
                  <ShortPaths
                    text={label.data.subject}
                    {...(label.data.whole && { whole: true })}
                  />
                ) : (
                  label.data.subject
                )}
              </span>
            </>
          ) : null}
          {label.data.meta && hasMeta(label.data.meta) ? (
            <span className="text-muted-foreground ms-2 text-xs whitespace-nowrap">
              <Meta meta={label.data.meta} />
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
      {body.map((node, i) =>
        node.type === "todos" ? (
          <Todos key={i} node={node} />
        ) : node.type === "markdown" ? (
          <div key={i} className="ms-[26px] mt-0.5 mb-1">
            <Folded node={node} lines={3} />
          </div>
        ) : node.type === "diff" ? (
          <InlineDiff key={i} diff={node} />
        ) : null,
      )}
      {nests && expanded ? (
        <ol className="border-border ms-[6px] mt-1 mb-1.5 flex flex-col gap-3 border-s ps-[19px]">
          {children.map((child) => (
            <Turns key={child.data.id} trajectory={child} nested />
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
const hasMeta = (meta: AtastMeta[]) =>
  meta.some((item) =>
    typeof item === "string"
      ? item !== ""
      : "path" in item
        ? true
        : item.added > 0 || item.deleted > 0,
  );

/** Copies a command exactly: the original whole when all of it is selected, else the selected text with its hidden prefixes and no wrap hints. */
function copyExact(event: ClipboardEvent<HTMLElement>, original: string) {
  const selection = window.getSelection();
  if (!selection?.rangeCount) return;
  const range = selection.getRangeAt(0);
  const whole = document.createRange();
  whole.selectNodeContents(event.currentTarget);
  const all =
    range.compareBoundaryPoints(Range.START_TO_START, whole) <= 0 &&
    range.compareBoundaryPoints(Range.END_TO_END, whole) >= 0;
  event.clipboardData.setData(
    "text/plain",
    all ? original : selectedText(range),
  );
  event.preventDefault();
}

/** A selection's text, a line apiece, hidden text in and deleted diff lines out. */
function selectedText(range: Range): string {
  const fragment = range.cloneContents();
  const walker = document.createTreeWalker(fragment, NodeFilter.SHOW_TEXT);
  let out = "";
  let current: Element | null | undefined;
  for (let node = walker.nextNode(); node; node = walker.nextNode()) {
    const line =
      node.parentElement?.closest(
        "[data-command-line],[data-diff-line],.line",
      ) ?? null;
    if (line?.getAttribute("data-diff-line") === "del") continue;
    if (!line && node.textContent === "\n") continue;
    if (current !== undefined && line !== current) out += "\n";
    current = line;
    out += node.textContent ?? "";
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
  statements: AtastShell["data"]["statements"],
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

function ShellCommand({ call, shell }: { call: AtastCall; shell: AtastShell }) {
  const state = call.data.status;
  const { statements, role: rowRole } = shell.data;
  const skipped = useMemo(
    () => new Set(shell.data.skipped),
    [shell.data.skipped],
  );
  const readLines = useMemo(
    () => new Map(shell.data.quiet),
    [shell.data.quiet],
  );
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

  return (
    <>
      <button
        ref={row}
        type="button"
        data-slot="atif-transcript-command"
        data-action-id={call.data.id}
        data-status={state}
        aria-haspopup="dialog"
        aria-expanded={opened !== undefined}
        aria-label={`${shell.data.description ?? shell.children[0]?.value.split("\n", 1)[0] ?? ""}: show the response`}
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
          onCopy={(event) => copyExact(event, shell.value)}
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
          {shell.children.map((piece, i) => (
            <CommandPiece
              key={i}
              piece={piece}
              skipped={skipped}
              readLines={readLines}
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

/**
 * One piece of a command: each line on the command's grid of columns, its
 * rows after the first hanging 4 columns in from its text, its indent guides,
 * a heredoc's delimiters muted, and a line that never ran faded and struck
 * through.
 */
function CommandPiece({
  piece,
  skipped,
  readLines,
}: {
  piece: AtastPiece;
  skipped: ReadonlySet<number>;
  readLines: ReadonlyMap<number, number>;
}) {
  const lines = useMemo(() => linesOf(piece.value, piece.data.spans), [piece]);
  const texts = piece.value.split("\n");
  const { kinds, block } = piece.data;
  const drawn = (
    <CodeBlock className={COMMAND_CODE} tabStop={false}>
      {lines.map((tokens, i) => {
        const line = piece.data.lines[i] ?? [0, 4, []];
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
        const index = piece.data.from + i;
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
            {tokens.map((token, j) => {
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
        "data-body-from": piece.data.from,
        "data-body-lines": piece.data.count,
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

function CallResponse({
  call,
  statement,
  open,
  onClose,
  anchor,
  trigger,
}: {
  call: AtastCall;
  statement?: number;
  open: boolean;
  onClose: () => void;
  anchor: ResponseAnchor;
  trigger: RefObject<HTMLElement | null>;
}) {
  const { scroller } = useTranscript();
  const response = responseOf(call);
  const view = response.data.view;
  const terminal =
    view.kind === "terminal" && statement !== undefined
      ? view.terminals[statement + 1]
      : undefined;
  const shell = shellOf(call);
  const label = call.children[0] as AtastLabel;
  const title = (
    terminal?.data.text ??
    shell?.value ??
    [label.verb, label.data.subject].filter(Boolean).join(" ")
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
          response={response}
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

/**
 * A shell command's response as a terminal shows it: a prompt and the
 * command, what it printed (stderr in a muted red), the files it redirected
 * to, what it sent to /dev/null under a "discarded" divider, and a red exit
 * pill when it exited non-zero.
 */
function TerminalResponse({
  terminal,
  command,
}: {
  terminal: AtastTerminal;
  command: string;
}) {
  const { stdout, stderr, exit, truncated, discarded, redirects, pipedTo } =
    terminal.data;
  const lines = useMemo(
    () => linesOf(terminal.value, terminal.data.spans),
    [terminal],
  );
  const texts = terminal.value.split("\n");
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
      data-slot="atif-transcript-terminal"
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
          data-slot="atif-transcript-discarded"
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
  response,
  statement,
}: {
  call: AtastCall;
  response: AtastResponse;
  statement?: number;
}) {
  const view = response.data.view;
  switch (view.kind) {
    case "terminal": {
      const shell = shellOf(call)!;
      const picked =
        statement === undefined ? undefined : view.terminals[statement + 1];
      return picked ? (
        <TerminalResponse
          terminal={picked}
          command={picked.data.text ?? picked.value}
        />
      ) : (
        <TerminalResponse
          terminal={
            view.terminals[0]!.data.shell && !view.terminals[0]!.value
              ? {
                  ...view.terminals[0]!,
                  value: shell.children.map((piece) => piece.value).join("\n"),
                }
              : view.terminals[0]!
          }
          command={shell.value}
        />
      );
    }
    case "message":
      return <MessageResponse view={view} />;
    case "toolSearch":
      return <ToolSearchResponse view={view} />;
    case "skill":
      return <SkillResponse call={call} view={view} />;
    case "task":
      return <TaskResponse call={call} />;
    case "generic":
      return (
        <div className="flex flex-col gap-4 p-4">
          {view.input ? <Input input={view.input} /> : null}
          <Section label="Output">
            {view.output && view.agents ? (
              <p className="text-foreground/90 text-xs leading-relaxed break-words">
                {view.output}
              </p>
            ) : view.output ? (
              <pre
                className={cn(
                  "font-mono text-xs leading-relaxed break-words whitespace-pre-wrap",
                  call.data.failed ? STATE_COLOR.failed : "text-foreground/90",
                )}
              >
                {view.output}
              </pre>
            ) : (
              <p className="text-muted-foreground text-xs">No output.</p>
            )}
            {view.error ? (
              <p className={cn("mt-2 font-mono text-xs", STATE_COLOR.failed)}>
                {view.error}
              </p>
            ) : null}
          </Section>
        </div>
      );
  }
}

type View<K extends string> = Extract<
  AtastResponse["data"]["view"],
  { kind: K }
>;

/** A skill call: the skill, what it is for, its arguments, and the instructions it loaded (else what the call said). */
function SkillResponse({
  call,
  view,
}: {
  call: AtastCall;
  view: View<"skill">;
}) {
  const instructions = call.data.binding?.instructions;
  return (
    <div className="flex flex-col gap-4 p-4">
      <div className="flex flex-col gap-0.5">
        <p className="font-mono text-sm font-medium">{view.name}</p>
        {view.description ? (
          <p className="text-muted-foreground text-xs leading-relaxed">
            {view.description}
          </p>
        ) : null}
      </div>
      {view.args ? (
        <Section label="Arguments">
          <p className={cn(SMALL_TEXT, "font-mono break-words")}>{view.args}</p>
        </Section>
      ) : null}
      {view.failure !== undefined ? (
        <p className={cn("font-mono text-xs", STATE_COLOR.failed)}>
          {view.failure}
        </p>
      ) : instructions ? (
        <Section label="Instructions">
          <Folded node={instructions} lines={10} />
        </Section>
      ) : view.output ? (
        <p className="text-muted-foreground text-xs">{view.output}</p>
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
function TaskResponse({ call }: { call: AtastCall }) {
  const binding = call.data.binding;
  const all = binding?.notices ?? [];
  const notice = all.at(-1);
  // A subagent notifies again each time it stops: the latest says where it stands, the earlier ones what it said then.
  const earlier = all.slice(0, -1).filter((n) => n.result);
  const facts = call.data.task!;
  const task = atastTaskState(facts, notice);
  const result = notice?.result ?? facts.result;
  const progress = task.state === "running" ? binding?.progress : undefined;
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

/** A message to another agent: who it went to, its gist, its words, and what became of it. */
function MessageResponse({ view }: { view: View<"message"> }) {
  return (
    <div className="flex flex-col gap-3 p-4">
      <div className="flex flex-col gap-0.5">
        <p className="text-sm font-medium">
          {view.to
            ? `Message to ${view.to}`
            : view.broadcast
              ? "Broadcast"
              : "Message"}
        </p>
        {view.summary ? (
          <p className="text-muted-foreground text-xs">{view.summary}</p>
        ) : null}
      </div>
      {view.message?.type === "markdown" ? (
        <Folded node={view.message} />
      ) : view.message ? (
        <Code node={view.message} />
      ) : null}
      <p
        className={cn(
          "text-xs",
          view.delivery.failed ? STATE_COLOR.failed : "text-muted-foreground",
        )}
      >
        {view.delivery.text}
      </p>
      <details className="group text-xs">
        <summary className="text-muted-foreground hover:text-foreground select-none">
          Raw call
        </summary>
        <div className="mt-2 flex flex-col gap-2">
          <Code node={view.args} />
          {view.output ? (
            <pre className="text-foreground/90 font-mono text-xs leading-relaxed break-words whitespace-pre-wrap">
              {view.output}
            </pre>
          ) : null}
        </div>
      </details>
    </div>
  );
}

/** A ToolSearch call: what it asked for and the tools it loaded, by name. */
function ToolSearchResponse({ view }: { view: View<"toolSearch"> }) {
  return (
    <div className="flex flex-col gap-4 p-4">
      {view.query !== undefined ? (
        <Section label="Query">
          <p className="text-foreground/90 font-mono text-xs break-words">
            {view.query}
          </p>
        </Section>
      ) : null}
      <Section label="Loaded">
        {view.loaded?.length ? (
          <ul className="text-foreground/90 flex flex-col gap-0.5 font-mono text-xs break-all">
            {view.loaded.map((name, i) => (
              <li key={i}>{name}</li>
            ))}
          </ul>
        ) : (
          <p className="text-muted-foreground text-xs">
            {view.loaded === undefined ? "No result recorded." : "No tools."}
          </p>
        )}
        {view.said && !view.error ? (
          <p className="text-muted-foreground mt-1 text-xs break-words whitespace-pre-wrap">
            {view.said}
          </p>
        ) : null}
        {view.error ? (
          <p className={cn("mt-1 font-mono text-xs", STATE_COLOR.failed)}>
            {view.error}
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

function Input({ input }: { input: AtastInput }) {
  if ("change" in input) {
    return (
      <Section label="Change">
        <Code node={input.change} />
      </Section>
    );
  }
  if ("content" in input) {
    return (
      <Section label="Content">
        <Code node={input.content} />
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
      <Code node={input.json} />
    </Section>
  );
}
