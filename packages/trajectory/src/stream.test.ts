import { describe, expect, it, vi } from "vitest";
import { followTrajectory } from "./stream.ts";
import { running, source, treeOf } from "./stream/testUtils.ts";
import type { Action } from "./types.ts";

vi.mock("statewire", () => {
  throw new Error("statewire is not installed");
});
vi.mock("statewire/host", () => {
  throw new Error("statewire is not installed");
});

it("loads without statewire, an optional peer only /stream/statewire needs", async () => {
  await expect(import("./stream.ts")).resolves.toHaveProperty(
    "followTrajectory",
  );
});

describe("followTrajectory", () => {
  it("mounts the tree first, then sends a running step as appends", () => {
    const fold = source();
    fold.add({ step_id: 1, source: "user", content: [{ text: "Fix it" }] });
    const step = fold.add(running());
    const tree = treeOf(fold);
    let conversions = 0;
    const follower = followTrajectory({
      source: fold,
      step: (s, i) => (conversions++, tree.step(s, i)),
      root: tree.root,
    });

    expect(follower.update()).toEqual([{ op: "mount", value: follower.tree }]);
    expect(conversions).toBe(2);

    step.content[0]!.text += " look 😀";
    fold.touch(step);
    expect(follower.update()).toEqual([
      {
        op: "add",
        path: [
          "children",
          1,
          "children",
          0,
          "children",
          0,
          "children",
          0,
          "value",
          6,
        ],
        value: " look 😀",
      },
      {
        op: "replace",
        path: ["children", 1, "children", 0, "data", "chars"],
        value: 14,
      },
    ]);
    expect(conversions).toBe(3);

    const call: Action = {
      action_id: "c1",
      name: "Bash",
      arguments: { command: "ls" },
    };
    step.actions.push(call);
    fold.touch(step);
    const [added] = follower.update();
    expect(added).toMatchObject({
      op: "add",
      path: ["children", 1, "children", 1],
      value: {
        type: "call",
        id: "c1",
        status: "unknown",
        children: [{ type: "result", kind: "terminal" }],
      },
    });

    call.output = [{ text: "ok\n" }];
    fold.touch(step);
    expect(follower.update()).toEqual([
      {
        op: "replace",
        path: ["children", 1, "children", 1, "status"],
        value: "done",
      },
      {
        op: "replace",
        path: [
          "children",
          1,
          "children",
          1,
          "children",
          0,
          "terminals",
          0,
          "stdout",
        ],
        value: {
          type: "element",
          tagName: "code",
          properties: {},
          children: [{ type: "text", value: "ok" }],
        },
      },
    ]);

    fold.add({ step_id: 3, source: "agent", content: [{ text: "Done" }] });
    expect(follower.update()).toEqual([
      {
        op: "add",
        path: ["children", 2],
        value: tree.step(fold.steps[2]!, 2),
      },
    ]);
    expect(conversions).toBe(6);
    expect(follower.update()).toEqual([]);
  });

  it("removes the steps a fold drops and keeps the rest", () => {
    const fold = source();
    for (let i = 1; i <= 3; i++)
      fold.add({ step_id: i, source: "agent", content: [{ text: `s${i}` }] });
    const follower = followTrajectory({ source: fold, ...treeOf(fold) });
    follower.update();
    const kept = follower.tree!.children[2];
    fold.drop(1);
    expect(follower.update()).toEqual([
      { op: "remove", path: ["children", 1] },
    ]);
    expect(follower.tree!.children[1]).toBe(kept);
  });
});
