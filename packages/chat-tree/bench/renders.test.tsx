// @vitest-environment jsdom
/**
 * Renders per frame on a long streamed answer: each component that runs
 * counts once. Three ways to draw the same frames:
 *
 * - everything: the whole tree drawn again on each frame, as a renderer that
 *   gets a new tree (or markdown text) and no diff does;
 * - memo by identity: each node a memo'd component keyed by its object, which
 *   the structural sharing of applyStatepatch makes work: a frame redraws
 *   the path from the root to each change;
 * - TreeRenderer: each node subscribed to its path in a TreeStore, which
 *   reads each operation's path and calls only that node.
 *
 * `pnpm --filter @assistant-ui/chat-tree bench`
 */
import { act, render } from "@testing-library/react";
import { memo, type ReactNode } from "react";
import { applyStatepatch } from "unist-util-statepatch";
import type { Node, Parent } from "unist";
import { hastNameOf, hastPropsOf } from "react-unist-statepatch/hast";
import { expect, it } from "vitest";
import { countingComponents } from "../src/__tests__/counting.tsx";
import { LONG_ANSWER } from "../src/__tests__/model.ts";
import { askWeather } from "../src/__tests__/run.ts";
import type { ConversationNode } from "../src/nodes.ts";
import { TreeStore, type TreeComponents } from "react-unist-statepatch";
import { ChatTreeRenderer } from "../src/react/renderer.tsx";

(
  globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }
).IS_REACT_ACT_ENVIRONMENT = true;

const ANSWER = Array.from({ length: 4 }, () => LONG_ANSWER).join("\n");

const memoTree = (components: TreeComponents) => {
  const MemoNode = memo(function DrawNode({ node }: { node: Node }): ReactNode {
    const Component = components[hastNameOf(node)];
    const nodes = (node as Partial<Parent>).children;
    const children = nodes?.length
      ? nodes.map((child, i) => <MemoNode key={i} node={child} />)
      : undefined;
    if (!Component) return children;
    return (
      <Component {...hastPropsOf(node)} node={node}>
        {children}
      </Component>
    );
  });
  return MemoNode;
};

type Frame = Awaited<ReturnType<typeof askWeather>>["frames"][number];

/** Each way to draw the frames: mounts, and returns the page and what applies a frame to it. */
const WAYS: [
  string,
  (components: TreeComponents) => {
    page: HTMLElement;
    step: (ops: Frame) => void;
  },
][] = [
  [
    "everything",
    (components) => {
      let tree: ConversationNode | undefined;
      const view = render(<div />);
      return {
        page: view.container,
        step: (ops) => {
          tree = applyStatepatch(tree as ConversationNode, ops);
          view.rerender(
            <ChatTreeRenderer tree={tree} components={components} />,
          );
        },
      };
    },
  ],
  [
    "memo by identity",
    (components) => {
      let tree: ConversationNode | undefined;
      const MemoNode = memoTree(components);
      const view = render(<div />);
      return {
        page: view.container,
        step: (ops) => {
          tree = applyStatepatch(tree as ConversationNode, ops);
          view.rerender(<MemoNode node={tree} />);
        },
      };
    },
  ],
  [
    "TreeRenderer (subscriptions)",
    (components) => {
      const store = new TreeStore<ConversationNode>();
      const view = render(
        <ChatTreeRenderer tree={store} components={components} />,
      );
      return { page: view.container, step: (ops) => store.apply(ops) };
    },
  ],
];

const stats = (xs: number[]) => {
  const sorted = xs.slice().sort((a, b) => a - b);
  const at = (q: number) =>
    sorted[Math.min(sorted.length - 1, Math.floor(q * sorted.length))]!;
  const mean = xs.reduce((a, b) => a + b, 0) / xs.length;
  return { mean, p50: at(0.5), p95: at(0.95), max: sorted.at(-1)! };
};

it("draws the same page each way, footnotes, tasks and images included", async () => {
  const { frames } = await askWeather({
    answer: `Claim[^1] and [a link](https://a.example).

- [x] done
- [ ] open

![A map](https://a.example/map.png)

---

[^1]: A note.
`,
  });
  const pages = WAYS.map(([, mount]) => {
    const { page, step } = mount(countingComponents().components);
    for (const ops of frames) act(() => step(ops));
    return page;
  });
  const [first] = pages;
  expect(first!.querySelector("section[data-footnotes] li")).not.toBeNull();
  expect(first!.querySelectorAll("input[type=checkbox]")).toHaveLength(2);
  expect(first!.querySelector("img")?.alt).toBe("A map");
  for (const page of pages) expect(page.innerHTML).toBe(first!.innerHTML);
});

it("renders per frame", async () => {
  const started = performance.now();
  const { frames, conversation } = await askWeather({ answer: ANSWER });
  const serverMs = performance.now() - started;
  const wire = frames.map((ops) => `data: ${JSON.stringify(ops)}\n\n`).join("");
  const bytes = new TextEncoder().encode(wire).byteLength;
  const gzip = (
    await new Response(
      new Response(wire).body!.pipeThrough(new CompressionStream("gzip")),
    ).arrayBuffer()
  ).byteLength;
  const nodes = (function count(node: Node): number {
    return (
      1 +
      ((node as Partial<Parent>).children ?? []).reduce(
        (n, c) => n + count(c),
        0,
      )
    );
  })(conversation.tree);

  const rows: [string, ReturnType<typeof stats>, ReturnType<typeof stats>][] =
    [];
  for (const [name, mount] of WAYS) {
    const { components, renders } = countingComponents();
    const { step } = mount(components);
    const counts: number[] = [];
    const times: number[] = [];
    for (const ops of frames) {
      const before = renders.count;
      const t = performance.now();
      act(() => step(ops));
      times.push(performance.now() - t);
      counts.push(renders.count - before);
    }
    rows.push([name, stats(counts), stats(times)]);
  }

  const f = (n: number) => (n >= 10 ? n.toFixed(0) : n.toFixed(2));
  console.log(
    [
      `answer: ${ANSWER.length} chars; ${frames.length} frames, ${(bytes / 1024).toFixed(1)} KB (gzip ${(gzip / 1024).toFixed(1)} KB); final tree ${nodes} nodes`,
      `server: ${serverMs.toFixed(0)} ms for the run, ${(serverMs / frames.length).toFixed(2)} ms per frame (model, parse, highlight, diff, decode)`,
      "",
      "| | renders per frame: mean / p50 / p95 / max | ms per frame (jsdom): mean / p50 / p95 |",
      "|---|---|---|",
      ...rows.map(
        ([name, r, t]) =>
          `| ${name} | ${f(r.mean)} / ${r.p50} / ${r.p95} / ${r.max} | ${f(t.mean)} / ${f(t.p50)} / ${f(t.p95)} |`,
      ),
    ].join("\n"),
  );
});
