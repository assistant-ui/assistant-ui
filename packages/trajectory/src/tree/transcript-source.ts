import type { LogFold } from "../convert/shared.ts";
import type { FollowOptions } from "../stream.ts";
import { TRAJECTORY_SCHEMA_VERSION } from "../parse.ts";
import type { Step, TrajectoryDocument } from "../types.ts";
import {
  foldKeyOf,
  headerOf,
  stepToTree,
  totalsOf,
  treeContext,
} from "./convert.ts";
import type { StepNode, TrajectoryNode } from "./nodes.ts";

/** Supplies `followTrajectory` with a transcript that includes later notifications and skill instructions on earlier calls. */
export function createTranscriptSource(
  fold: Pick<LogFold, "steps" | "takeChanges" | "trajectory">,
): FollowOptions<StepNode, TrajectoryNode> {
  const snapshot = () => {
    const run = fold.trajectory();
    const document: TrajectoryDocument = {
      meta: {
        schema_version: TRAJECTORY_SCHEMA_VERSION,
        document_type: "trajectories",
      },
      trajectories: [run],
    };
    return { run, context: treeContext(document), totals: totalsOf(document) };
  };
  let now: ReturnType<typeof snapshot>;
  const keys = new WeakMap<Step, string>();
  return {
    source: {
      get steps() {
        return fold.steps;
      },
      takeChanges() {
        const hidden = now?.context.hidden;
        now = snapshot();
        const { changed, removed } = fold.takeChanges();
        for (const step of fold.steps) {
          if (hidden?.get(step) !== now.context.hidden.get(step))
            changed.add(step);
          if (!step.actions?.length) continue;
          const key = step.actions
            .map((action) => foldKeyOf(action, now.run, now.context))
            .join("\n");
          if (keys.get(step) !== key) changed.add(step);
          keys.set(step, key);
        }
        return { changed, removed };
      },
    },
    step: (step, index) => stepToTree(step, index, now.run, now.context),
    root: (children) => ({
      ...(headerOf(now.run) as TrajectoryNode),
      totals: now.totals,
      children,
    }),
  };
}
