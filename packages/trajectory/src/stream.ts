// A growing trajectory as statepatch: the server converts only the steps that changed, diffs the tree it makes
// against the one it sent (a running step's text and calls go as appends). `writeStatepatch` in `/stream/statewire`
// writes the operations into a statewire document; it has its own subpath because statewire is an optional peer.
import {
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
  /** The fold whose steps the tree shows, or a source over it (`createTranscriptSource` in `/tree` makes the transcript's). */
  source: StepSource;
  /** A step's node. Called again only when the source says the step changed. */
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
