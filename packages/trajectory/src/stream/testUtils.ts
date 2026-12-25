import type { Action, Step, TrajectoryWithSteps } from "../types.ts";

/** A fold's surface, driven by hand: steps keep their objects while they change. */
export const source = () => {
  const steps: Step[] = [];
  let changed = new Set<Step>();
  let removed = false;
  return {
    steps,
    trajectory: (): TrajectoryWithSteps => ({
      type: "trajectory",
      trajectory_id: "t",
      trajectory: {},
      steps: [...steps],
    }),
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
