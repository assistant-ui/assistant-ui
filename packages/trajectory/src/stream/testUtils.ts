import { headerOf, stepToTree, treeContext } from "../tree/convert.ts";
import type { StepNode, TrajectoryNode } from "../tree/nodes.ts";
import type { Action, Step, TrajectoryDocument } from "../types.ts";

/** The transcript tree over a fold's steps, as a server following one run makes it. */
export const treeOf = (fold: { steps: readonly Step[] }) => {
  const document = (): TrajectoryDocument => ({
    meta: { schema_version: "trajectory-v1", document_type: "trajectories" },
    trajectories: [
      {
        type: "trajectory",
        trajectory_id: "t",
        trajectory: {},
        steps: [...fold.steps],
      },
    ],
  });
  return {
    step: (step: Step, index: number): StepNode => {
      const doc = document();
      return stepToTree(step, index, doc.trajectories[0]!, treeContext(doc));
    },
    root: (children: StepNode[]): TrajectoryNode => ({
      ...(headerOf(document().trajectories[0]!) as TrajectoryNode),
      children,
    }),
  };
};

/** A fold's surface, driven by hand: steps keep their objects while they change. */
export const source = () => {
  const steps: Step[] = [];
  let changed = new Set<Step>();
  let removed = false;
  return {
    steps,
    takeChanges() {
      const out = { changed, removed };
      changed = new Set();
      removed = false;
      return out;
    },
    add<S extends Step>(step: S): S {
      steps.push(step);
      changed.add(step);
      return step;
    },
    touch(step: Step) {
      changed.add(step);
    },
    drop(index: number) {
      steps.splice(index, 1);
      removed = true;
    },
  };
};

export const running = (): Step & {
  content: { text: string }[];
  actions: Action[];
} => ({
  step_id: 2,
  source: "agent",
  content: [{ text: "Let me" }],
  actions: [],
});
