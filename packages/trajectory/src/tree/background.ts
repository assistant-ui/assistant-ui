// A shell command that Claude Code left running: how it ended stands in a later step, or nowhere.
import {
  taskState,
  textOf,
  type CallNode,
  type CallStatus,
  type MessageNode,
  type Notice,
  type TaskState,
} from "./nodes.ts";

/** What Claude Code answers in place of a result, up to the task's id; what the command printed until then can stand above it. */
export const RECEIPT =
  /^Command (?:running in background with |was manually backgrounded by user with |(?:did not complete within [^\n(]{1,80} and )?was moved to the background \()ID: (\w{1,40})\)?/m;
const STOPPED = /\bSuccessfully stopped task: (\w+)/;
/** Of a session that was resumed: what the one before left running. */
const LEFT = /\bTask ids: ([\w, ]+)/;

/** The id of the task a command became when it was left running. */
function backgroundIdOf({ shell, children }: CallNode) {
  const result = children?.[0];
  const said =
    shell && result?.kind === "terminal" && result.terminals[0]?.stdout;
  return said ? RECEIPT.exec(textOf(said))?.[1] : undefined;
}

/** The tasks that were stopped, by their own ids: no notification names their calls. */
export type Stops = ReadonlyMap<string, Notice>;

function stopsIn(node: MessageNode): [id: string, notice: Notice][] {
  if (node.type === "call") {
    // One that failed can quote the words of one that didn't.
    const isStop = node.tool === "TaskStop" && node.status === "done";
    const result = isStop ? node.children[0] : undefined;
    const said = result?.kind === "output" && result.output;
    const id = said ? STOPPED.exec(textOf(said))?.[1] : undefined;
    const at = node.end;
    return id
      ? [[id, { status: "killed", ...(at !== undefined && { at }) }]]
      : [];
  }
  if (node.type !== "root" || node.data.part !== "notice") return [];
  const { toolUseId, status, summary } = node.data;
  const ids = toolUseId === undefined && LEFT.exec(summary ?? "")?.[1];
  return ids && status
    ? (ids.match(/\w+/g) ?? []).map((id) => [id, { status }])
    : [];
}

/** What `nodes` say was stopped; `last`, what they said before, is the same object again while that is the same. */
export function stopsOf(
  nodes: readonly MessageNode[],
  last: Stops = new Map(),
): Stops {
  const stops = new Map<string, Notice>();
  for (const node of nodes) {
    try {
      for (const [id, notice] of stopsIn(node)) {
        const was = last.get(id);
        const isSame = was?.status === notice.status && was?.at === notice.at;
        stops.set(id, was && isSame ? was : notice);
      }
    } catch {
      // Nothing else catches a node of a wrong shape here: it stops nothing.
    }
  }
  return stops.size === last.size &&
    [...stops].every(([id, notice]) => last.get(id) === notice)
    ? last
    : stops;
}

/** What stopped a command that was left running, where no notification of it says so. */
export function stopOf(call: CallNode, stops: Stops): Notice | undefined {
  const id = backgroundIdOf(call);
  return id === undefined ? undefined : stops.get(id);
}

/**
 * Where a command that was left running stands, as taskState says it of a subagent; undefined: it wasn't. `stop`: what
 * stopOf found for it.
 */
export function commandState(
  call: CallNode,
  stop?: Notice,
): TaskState | undefined {
  if (!call.shell || call.status !== "done") return undefined;
  // One without a status says something of a command that still runs. The summary holds the command's own words.
  const said = [...(stop ? [stop] : []), ...(call.notices ?? [])].filter(
    ({ status }) => status,
  );
  if (!said.length && backgroundIdOf(call) === undefined) return undefined;
  const state = taskState({
    ...call,
    notices: said.map(({ summary: _, ...notice }) => notice),
    task: { background: true, output: true },
  });
  const summary = said.at(-1)?.summary ?? "";
  const exit = /failed with exit code (-?\d+)/.exec(
    summary.slice(summary.lastIndexOf('"')),
  )?.[1];
  return state.state === "failed" && exit
    ? { ...state, word: `${state.word} · exit ${exit}` }
    : state;
}

/** A command's status with that: unknown while nothing says how it ended. */
export const statusOf = (
  call: CallNode,
  task: TaskState | undefined,
): CallStatus =>
  task === undefined
    ? call.status
    : task.state === "background"
      ? "unknown"
      : task.state;

/** A state in words. */
export const stateWord = ({ state, word }: TaskState) =>
  word ?? (state === "background" ? "in the background" : state);
