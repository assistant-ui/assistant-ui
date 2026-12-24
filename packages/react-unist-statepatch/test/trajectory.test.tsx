// @vitest-environment jsdom
/**
 * A fit check, not part of the package: the trajectory tree (its own schema,
 * unchanged) drawn through TreeRenderer while an agent's text grows, with
 * the trajectory's names kept as they are. A prose part is a hast `root`
 * whose `data.part` says what it is, so `nameOf` reads that instead of the
 * schema being renamed.
 */
import type { Step, TrajectoryDocument } from "@assistant-ui/trajectory";
import {
  highlight,
  toTree,
  type CallNode,
  type Part,
  type StepNode,
} from "@assistant-ui/trajectory/tree";
import { act, render } from "@testing-library/react";
import type { ReactNode } from "react";
import type { Node } from "unist";
import { diffTrees, type StatepatchOp } from "unist-util-statepatch";
import { expect, it } from "vitest";
import { hastComponents, hastNameOf, hastPropsOf } from "../src/hast.tsx";
import {
  TreeRenderer,
  type TreeComponentProps,
  type TreeComponents,
} from "../src/renderer.tsx";
import { TreeStore } from "../src/store.ts";

(
  globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }
).IS_REACT_ACT_ENVIRONMENT = true;

const ANSWER = `## Found it

The bug is in **parse.ts**: an empty line ends the block early.

- It drops the last row.
- It keeps the header.

\`\`\`ts
export const rows = (text: string) => text.split("\\n").filter(Boolean);
\`\`\`

Fixed and tested.`;

const doc = (answer: string): TrajectoryDocument => ({
  meta: { schema_version: "trajectory-v1", document_type: "trajectories" },
  trajectories: [
    {
      type: "trajectory",
      trajectory_id: "root",
      trajectory: { status: "running", environments: [{ cwd: "/repo" }] },
      steps: [
        { source: "user", content: [{ type: "text", text: "Fix **it**" }] },
        {
          source: "agent",
          content: [{ type: "action", action_id: "s" }],
          actions: [
            {
              action_id: "s",
              name: "Bash",
              arguments: { command: "grep -n split src/parse.ts" },
            },
          ],
        },
        { source: "agent", content: [{ type: "text", text: answer }] },
      ] satisfies Step[],
    },
  ],
});

const nameOf = (node: Node): string =>
  node.type === "root" ? `part:${(node as Part).data.part}` : hastNameOf(node);

const components = (renders: { count: number }): TreeComponents => {
  const counted =
    (draw: (props: TreeComponentProps<any>) => ReactNode) =>
    (props: TreeComponentProps<any>) => {
      renders.count++;
      return draw(props);
    };
  const out: TreeComponents = {};
  for (const [name, Component] of Object.entries(hastComponents))
    if (Component) out[name] = counted((props) => <Component {...props} />);
  return {
    ...out,
    text: counted(({ node }) => (node as { value: string }).value),
    trajectory: counted(({ children }) => <ol>{children}</ol>),
    step: counted(({ node, children }: TreeComponentProps<StepNode>) => (
      <li data-source={node.source}>{children}</li>
    )),
    call: counted(({ node }: TreeComponentProps<CallNode>) => (
      <p data-kind={node.kind}>
        {node.label.verb} {node.label.subject}
      </p>
    )),
    "part:prompt": counted(({ children }) => (
      <blockquote>{children}</blockquote>
    )),
    "part:text": counted(({ children }) => <article>{children}</article>),
  };
};

it("draws a trajectory while its text grows, redrawing the text node and its part per append", async () => {
  const key = (node: { id?: unknown }) => node.id;
  const lengths = Array.from({ length: Math.ceil(ANSWER.length / 6) }, (_, i) =>
    Math.min(ANSWER.length, (i + 1) * 6),
  );
  const trees: Node[] = [];
  for (const n of lengths)
    trees.push(await highlight(toTree(doc(ANSWER.slice(0, n)))!));

  const store = new TreeStore(trees[0], { key });
  const renders = { count: 0 };
  const view = render(
    <TreeRenderer
      tree={store}
      nameOf={nameOf}
      propsOf={hastPropsOf}
      components={components(renders)}
    />,
  );
  const perAppend: number[] = [];
  for (let i = 1; i < trees.length; i++) {
    const ops: StatepatchOp[] = diffTrees(trees[i - 1]!, trees[i]!, { key });
    const before = renders.count;
    act(() => store.apply(ops));
    // A prose part keeps its text's `data.lines` and `data.chars`, which change with each append too
    // (and a code element its `data.tokens`, which this check leaves out).
    const append =
      ops[0]!.op === "add" &&
      typeof ops[0]!.value === "string" &&
      ops
        .slice(1)
        .every(
          (op) =>
            op.op === "replace" &&
            (op.path.at(-1) === "chars" || op.path.at(-1) === "lines"),
        );
    if (append) perAppend.push(renders.count - before);
  }

  const fresh = render(
    <TreeRenderer
      tree={trees.at(-1)!}
      nameOf={nameOf}
      propsOf={hastPropsOf}
      components={components({ count: 0 })}
    />,
  );
  expect(view.container.innerHTML).toBe(fresh.container.innerHTML);
  expect(view.container.querySelector("article h2")?.textContent).toBe(
    "Found it",
  );
  expect(view.container.querySelector("p[data-kind=shell]")).not.toBeNull();
  expect(perAppend.length).toBeGreaterThan(10);
  expect(new Set(perAppend)).toEqual(new Set([2]));
});
