// A growing trajectory as statepatch: the server converts only the steps that changed, diffs the tree it makes
// against the one it sent (a running step's text and calls go as appends), and writes the operations into a
// statewire document. A statewire client's state then holds the tree, sharing every node that didn't change.
import { append } from "statewire/host";
import {
  applyStatepatch,
  diffTrees,
  type DiffOptions,
  type StatepatchOp,
} from "unist-util-statepatch";
import type { LogFold } from "./convert/shared.ts";
import type { Step } from "./types.ts";

export type { StatepatchOp };

/** What a follower reads of a fold: its steps (each keeps its object while it changes) and which changed. */
export type StepSource = Pick<LogFold, "steps" | "takeChanges">;

export interface FollowOptions<N, R> {
  /** The fold whose steps the tree shows. */
  source: StepSource;
  /** A step's node. Called again only when the fold says the step changed. */
  step: (step: Step, index: number) => N;
  /** The tree over the step nodes, made again on every update; unchanged nodes keep their identity. */
  root: (children: N[]) => R;
  /** What tells a list's nodes apart beside their type: by default their `id` (steps, calls, subagents). */
  key?: DiffOptions["key"];
}

const idKey: NonNullable<DiffOptions["key"]> = (node) => node.id;

export interface TrajectoryFollower<R> {
  /** The tree as of the last update; undefined before the first. */
  readonly tree: R | undefined;
  /** The operations since the last update: the first is a mount of the whole tree, then diffs. */
  update(): StatepatchOp[];
}

/** Follows a fold as it grows, converting only its changed steps, as statepatch over the tree they make. */
export function followTrajectory<N, R>({
  source,
  step,
  root,
  key = idKey,
}: FollowOptions<N, R>): TrajectoryFollower<R> {
  let nodes = new Map<Step, N>();
  let tree: R | undefined;
  return {
    get tree() {
      return tree;
    },
    update() {
      const { changed, removed } = source.takeChanges();
      for (const s of changed) nodes.delete(s);
      if (removed) {
        const kept = new Map<Step, N>();
        for (const s of source.steps) {
          const node = nodes.get(s);
          if (node !== undefined) kept.set(s, node);
        }
        nodes = kept;
      }
      const children = source.steps.map((s, i) => {
        let node = nodes.get(s);
        if (node === undefined) nodes.set(s, (node = step(s, i)));
        return node;
      });
      const next = root(children);
      const ops: StatepatchOp[] =
        tree === undefined
          ? [{ op: "mount", value: next }]
          : diffTrees(tree, next, { key });
      tree = next;
      return ops;
    },
  };
}

type Draft = Record<string | number, unknown>;

const UNSAFE =
  "trajectory: a statepatch key or path cannot name __proto__, constructor or prototype";

/**
 * Writes `ops` into a statewire host's state draft at `parent[key]`, so its clients receive them as the same
 * operations: text added at a string's end goes through statewire's `append` (one `add`, not a `replace` of the
 * string), an item added at a list's end is one `add`, and a removed list item one `remove`.
 */
export function writeStatepatch(
  parent: object,
  key: string | number,
  ops: readonly StatepatchOp[],
) {
  if (key === "__proto__" || key === "constructor" || key === "prototype")
    throw new Error(UNSAFE);
  const holder = parent as Draft;
  const at = (path: readonly (string | number)[]) => {
    let value: unknown = holder[key];
    for (const seg of path) {
      if (seg === "__proto__" || seg === "constructor" || seg === "prototype")
        throw new Error(UNSAFE);
      value = (value as Draft)[seg];
    }
    return value as Draft;
  };
  for (const op of ops) {
    if (op.op === "mount" || op.path.length === 0) {
      if (op.op === "remove")
        throw new Error("trajectory: cannot remove the tree");
      holder[key] = op.value;
      continue;
    }
    const last = op.path[op.path.length - 1]!;
    if (last === "__proto__" || last === "constructor" || last === "prototype")
      throw new Error(UNSAFE);
    if (op.op === "add") {
      const owner = op.path.length === 1 ? holder : at(op.path.slice(0, -2));
      const field = op.path.length === 1 ? key : op.path[op.path.length - 2]!;
      if (
        field === "__proto__" ||
        field === "constructor" ||
        field === "prototype"
      )
        throw new Error(UNSAFE);
      const target = owner[field];
      if (typeof target === "string") {
        if (last === [...target].length)
          append(
            owner as Record<typeof field, string>,
            field,
            op.value as string,
          );
        else
          owner[field] = applyStatepatch(target, [
            { op: "add", path: [last], value: op.value },
          ]);
        continue;
      }
      const list = target as unknown[];
      if (last === list.length) list[list.length] = op.value;
      else list.splice(last as number, 0, op.value);
      continue;
    }
    const container = at(op.path.slice(0, -1));
    // A list item deleted from a statewire draft is spliced out, as one remove.
    if (op.op === "remove") delete container[last];
    else container[last] = op.value;
  }
}
