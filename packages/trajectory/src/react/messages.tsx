"use client";

import {
  Component,
  Fragment,
  createContext,
  memo,
  useCallback,
  useContext,
  useInsertionEffect,
  useMemo,
  useRef,
  type ReactNode,
} from "react";
import {
  BrainIcon,
  CircleAlertIcon,
  ImageIcon,
  ListCollapseIcon,
  MessageSquareIcon,
} from "lucide-react";
import { COMPACTED } from "../format.ts";
import { stopsOf, type Stops } from "../tree/background.ts";
import {
  textOf,
  type CallNode,
  type MessageNode,
  type MessageTree,
  type Notice,
  type NoticePart,
  type Part,
  type Prose as ProseNode,
  type Shell,
} from "../tree/nodes.ts";
import { sizeOf } from "./call-response.tsx";
import { cn, Prose } from "./content.tsx";
import { Block, Folded, ICON, STATE_COLOR, Thought } from "./rows.tsx";
import { ShellCommand } from "./shell-command.tsx";
import {
  TranscriptContext,
  type TrajectoryFallback,
} from "./transcript-context.ts";
import { SystemRow, ToolCall } from "./transcript.tsx";

type NoticeNode = ProseNode & { data: NoticePart };

/** What messages hold of each other: the subagents' calls that are here, which show what a notification says, the notifications about one, in the order they came, and the tasks that were stopped. */
interface Links {
  calls: ReadonlySet<string>;
  notices: ReadonlyMap<string, readonly NoticeNode[]>;
  stops: Stops;
}

const LinksContext = createContext<Links>({
  calls: new Set(),
  notices: new Map(),
  stops: new Map(),
});

const isNotice = (node: MessageNode): node is NoticeNode =>
  node.type === "root" && node.data?.part === "notice";

/** A message's subagent calls, by id, and its notifications. Outside its Boundary, so one of a wrong shape has none: a notification without a list of children would break its call's message with its own. */
const linkedIn = ({ children }: MessageTree): (string | NoticeNode)[] =>
  Array.isArray(children)
    ? (children as (MessageNode | null)[]).flatMap(
        (node): (string | NoticeNode)[] =>
          node?.type === "call" && node.task && typeof node.id === "string"
            ? [node.id]
            : node && isNotice(node) && Array.isArray(node.children)
              ? [node]
              : [],
      )
    : [];

/** The links between `messages`, the same object as long as they are the same. */
function useLinks(messages: readonly MessageTree[]): Links {
  const last = useRef<{ made: (string | NoticeNode)[]; links: Links }>(
    undefined,
  );
  const made = messages.flatMap(linkedIn);
  const before = last.current;
  const stops = stopsOf(
    messages.flatMap(({ children }) =>
      Array.isArray(children) ? children : [],
    ),
    before?.links.stops,
  );
  const links =
    before &&
    before.links.stops === stops &&
    before.made.length === made.length &&
    before.made.every((one, i) => one === made[i])
      ? before.links
      : { ...linksOf(made, before?.links.notices), stops };
  useInsertionEffect(() => {
    last.current = { made, links };
  });
  return links;
}

/** `last`: the notifications before. A call's own are the same list again while they are the same, so it isn't drawn again. */
function linksOf(
  made: readonly (string | NoticeNode)[],
  last?: Links["notices"],
): Omit<Links, "stops"> {
  const calls = new Set<string>();
  const said = new Map<string, NoticeNode[]>();
  for (const one of made) {
    if (typeof one === "string") {
      calls.add(one);
      continue;
    }
    const { toolUseId } = one.data;
    if (toolUseId === undefined) continue;
    const own = said.get(toolUseId);
    if (own) own.push(one);
    else said.set(toolUseId, [one]);
  }
  const notices = new Map<string, readonly NoticeNode[]>();
  for (const [id, own] of said) {
    const was = last?.get(id);
    const isSame =
      was?.length === own.length && own.every((one, i) => one === was[i]);
    notices.set(id, isSame ? was : own);
  }
  return { calls, notices };
}

function noticeOf({ children, data }: NoticeNode): Notice {
  const {
    part: _part,
    toolUseId: _call,
    failed: _failed,
    linked: _linked,
    lines,
    chars,
    written,
    ...facts
  } = data;
  return {
    ...facts,
    ...(children.length > 0 && {
      result: {
        type: "root",
        children,
        data: { lines, chars, ...(written && { written }) },
      },
    }),
  };
}

export interface TrajectoryMessagesProps {
  /** The messages that are drawn inside, each with a TrajectoryMessage: they say what belongs together across them. */
  messages: readonly MessageTree[];
  /** The element that scrolls them: a call's response stays inside it. */
  scroller?: HTMLElement | null;
  /** Hears each part drawn with a generic view (TrajectoryFallback), once per kind and name. */
  onFallback?: (fallback: TrajectoryFallback) => void;
  children: ReactNode;
}

/**
 * Around a page's own list of messages (`messageTree`, where they are made).
 * It draws nothing itself: the list, its scrolling and a person's bubbles are
 * the page's, and each message's content is a TrajectoryMessage.
 */
export function TrajectoryMessages({
  messages,
  scroller = null,
  onFallback,
  children,
}: TrajectoryMessagesProps) {
  const links = useLinks(messages);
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
  const context = useMemo(() => ({ scroller, fallback }), [scroller, fallback]);
  return (
    <TranscriptContext.Provider value={context}>
      <LinksContext.Provider value={links}>{children}</LinksContext.Provider>
    </TranscriptContext.Provider>
  );
}

/** What can't be drawn costs its own message alone, until the message changes. */
interface BoundaryProps {
  message: MessageTree;
  children: ReactNode;
}
interface BoundaryState {
  message: MessageTree;
  failed: boolean;
}
class Boundary extends Component<BoundaryProps, BoundaryState> {
  override state = { message: this.props.message, failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  static getDerivedStateFromProps(
    { message }: BoundaryProps,
    state: BoundaryState,
  ) {
    return message === state.message ? null : { message, failed: false };
  }
  override render() {
    return this.state.failed ? (
      <p className="text-muted-foreground text-xs">
        This message can't be shown.
      </p>
    ) : (
      this.props.children
    );
  }
}

/** Of a call in a message on its own, `unknown` says that it ended without a result, where a whole document can't tell. */
const STOPPED: Notice[] = [{ status: "stopped" }];

/** A subagent's call, with what later messages say of it. */
function TaskCall({ call }: { call: CallNode }) {
  const said = useContext(LinksContext).notices.get(call.id);
  const known = useMemo(() => {
    const notices = said?.map(noticeOf);
    if (notices) return { ...call, notices };
    return call.status === "unknown" ? { ...call, notices: STOPPED } : call;
  }, [call, said]);
  return <ToolCall call={known} />;
}

/** A shell command, with what later messages say of it. */
function Command({ call, shell }: { call: CallNode; shell: Shell }) {
  const { notices, stops } = useContext(LinksContext);
  const said = notices.get(call.id);
  const known = useMemo(
    () => (said ? { ...call, notices: said.map(noticeOf) } : call),
    [call, said],
  );
  return <ShellCommand call={known} shell={shell} stops={stops} />;
}

/** What the harness put in, a notification pointing at its call when that is here. */
function SystemParts({ parts }: { parts: Part[] }) {
  const { calls } = useContext(LinksContext);
  const known = useMemo(
    () =>
      parts.map((node) => {
        if (!isNotice(node)) return node;
        const id = node.data.toolUseId;
        return id !== undefined && calls.has(id)
          ? { ...node, data: { ...node.data, linked: [] } }
          : node;
      }),
    [parts, calls],
  );
  return (
    <ol className="flex min-w-0 flex-col gap-1.5">
      {known.map((node, i) => (
        <Fragment key={i}>
          <SystemRow step={{ children: [node] }} calls={calls} />
          {node.data.bytes === undefined ? null : (
            <li>
              <Cut bytes={node.data.bytes} />
            </li>
          )}
        </Fragment>
      ))}
    </ol>
  );
}

const Cut = ({ bytes }: { bytes: number | undefined }) =>
  bytes === undefined ? null : (
    <p
      data-slot="trajectory-transcript-left-out"
      className="text-muted-foreground mt-1 text-xs"
    >
      {`This is the beginning of ${sizeOf(bytes)}.`}
    </p>
  );

function Said({ node }: { node: Part }) {
  const { bytes } = node.data;
  if (node.data.part === "prompt" || node.data.part === "message")
    return (
      <div className="min-w-0 break-words whitespace-pre-wrap">
        {textOf(node)}
        <Cut bytes={bytes} />
      </div>
    );
  if (node.data.part === "thought")
    return (
      <Block quiet icon={<BrainIcon className={ICON} strokeWidth={1.5} />}>
        <Thought root={node as ProseNode} />
        <Cut bytes={bytes} />
      </Block>
    );
  return (
    <Block icon={<MessageSquareIcon className={ICON} strokeWidth={1.5} />}>
      <Prose root={node} />
      <Cut bytes={bytes} />
    </Block>
  );
}

const SYSTEM = new Set(["system", "reminder", "notice"]);
const isSystem = (node: MessageNode): node is Part =>
  node.type === "root" && SYSTEM.has(node.data.part);

type Group =
  | { calls: CallNode[] }
  | { system: Part[] }
  | { node: Exclude<MessageNode, CallNode> };

/** A message's nodes, its consecutive calls of one tool and its consecutive system parts together. */
function groupsOf(nodes: readonly MessageNode[]): Group[] {
  const groups: Group[] = [];
  for (const node of nodes) {
    const last = groups.at(-1);
    if (node.type === "call") {
      if (last && "calls" in last && last.calls[0]!.tool === node.tool)
        last.calls.push(node);
      else groups.push({ calls: [node] });
    } else if (isSystem(node)) {
      if (last && "system" in last) last.system.push(node);
      else groups.push({ system: [node] });
    } else groups.push({ node });
  }
  return groups;
}

/** A node of a type this page doesn't know is drawn as nothing. */
function Other({ node }: { node: Exclude<MessageNode, CallNode> }) {
  switch (node.type) {
    case "root":
      return <Said node={node} />;
    case "error":
      return (
        <Block
          icon={
            <CircleAlertIcon
              className={cn(ICON, STATE_COLOR.failed)}
              strokeWidth={1.5}
            />
          }
        >
          <p
            role="alert"
            className={cn(
              "break-words whitespace-pre-wrap",
              STATE_COLOR.failed,
            )}
          >
            {node.message || "Something went wrong"}
          </p>
          <Cut bytes={node.bytes} />
        </Block>
      );
    case "media":
      return (
        <Block quiet icon={<ImageIcon className={ICON} strokeWidth={1.5} />}>
          {node.mediaType.startsWith("image/") ? "A picture" : "A file"}
          <span className="text-muted-foreground ms-2 text-xs">
            {node.mediaType}
          </span>
        </Block>
      );
    case "compaction":
      return (
        <Block
          quiet
          icon={<ListCollapseIcon className={ICON} strokeWidth={1.5} />}
        >
          <p>{COMPACTED}</p>
          {node.summary ? <Folded node={node.summary} lines={3} /> : null}
          <Cut bytes={node.bytes} />
        </Block>
      );
    default:
      return null;
  }
}

function Nodes({ nodes }: { nodes: readonly MessageNode[] }) {
  const groups = useMemo(() => groupsOf(nodes), [nodes]);
  return groups.map((group, i) =>
    "calls" in group ? (
      <div
        key={`call:${group.calls[0]!.id}`}
        className="flex min-w-0 flex-col gap-0.5"
      >
        {group.calls.map((call) =>
          call.shell ? (
            <Command key={call.id} call={call} shell={call.shell} />
          ) : call.task ? (
            <TaskCall key={call.id} call={call} />
          ) : (
            <ToolCall key={call.id} call={call} />
          ),
        )}
      </div>
    ) : "system" in group ? (
      <SystemParts key={i} parts={group.system} />
    ) : (
      <Other key={i} node={group.node} />
    ),
  );
}

/**
 * One message as a transcript draws it: what the agent said at full strength,
 * its thinking, and its calls, each opening what came back; a person's words
 * as typed, for the page's own bubble. Memoized: a message that is the same
 * object isn't drawn again. That a message is still written, was stopped or
 * lacks parts (`status`, `more`) is the page's to say.
 */
export const TrajectoryMessage = memo(function TrajectoryMessage({
  message,
  className,
}: {
  message: MessageTree;
  className?: string;
}) {
  return (
    <div
      data-slot="trajectory-message"
      className={cn(
        "text-foreground @container flex min-w-0 flex-col gap-1.5",
        className,
      )}
    >
      <Boundary message={message}>
        <Nodes nodes={message.children} />
      </Boundary>
    </div>
  );
});
