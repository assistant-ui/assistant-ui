import type { Element, ElementContent, Root } from "hast";
import { totalsLine } from "../format.ts";
import {
  isLeftToRight,
  type SafeElement,
  type SafeNode,
} from "../safe-hast.ts";
import {
  commandState,
  stateWord,
  statusOf,
  stopOf,
  stopsOf,
  type Stops,
} from "./background.ts";
import { codeOf } from "./markdown.ts";
import {
  textOf,
  type CallNode,
  type Code,
  type Meta,
  type Part,
  type ResultNode,
  type StepNode,
  type SubagentNode,
  type Terminal,
  type TrajectoryNode,
} from "./nodes.ts";

const h = (
  tagName: string,
  properties: Element["properties"],
  ...children: (ElementContent | string | undefined | false)[]
): Element => ({
  type: "element",
  tagName,
  properties,
  children: children.flatMap((child) =>
    child === undefined || child === false
      ? []
      : typeof child === "string"
        ? [{ type: "text" as const, value: child }]
        : [child],
  ),
});

/**
 * How a code block reads on any page. Firefox and WebKit give a list item's
 * text the page's side, so `dir` alone leaves the lines on the right.
 */
const directionOf = (code: Code | SafeElement) =>
  isLeftToRight(code) ? { dir: "ltr", style: "text-align:left" } : {};

/** A code block. `source`: the code it was made from, which says how it reads. */
const pre = (code: Code, source: Code = code) =>
  h("pre", directionOf(source), code);

/** Prose, its code blocks with their direction. */
const proseOf = (nodes: readonly SafeNode[]): ElementContent[] =>
  nodes.map((node) => {
    if (node.type !== "element") return node;
    const [code] = node.children;
    return {
      ...node,
      properties: {
        ...node.properties,
        ...(node.tagName === "pre" &&
          code?.type === "element" &&
          directionOf(code)),
      },
      children: proseOf(node.children),
    } as Element;
  });

const details = (summary: string | Element, ...body: ElementContent[]) =>
  h("details", {}, h("summary", {}, summary), ...body);

const firstLine = (text: string) => text.split("\n", 1)[0] ?? "";

const metaText = (meta: Meta[] | undefined) =>
  (meta ?? [])
    .map((item) =>
      typeof item === "string"
        ? item
        : "path" in item
          ? item.path
          : [
              item.added ? `+${item.added}` : "",
              item.deleted ? `−${item.deleted}` : "",
            ]
              .filter(Boolean)
              .join(" "),
    )
    .join("");

/** A diff hunk as a unified diff's lines. */
const hunkCode = (code: Code, kinds: string) =>
  codeOf(
    textOf(code)
      .split("\n")
      .map((line, i) => `${kinds[i] ?? " "}${line}`)
      .join("\n"),
    "diff",
  );

function terminalOf(terminal: Terminal, command: string): ElementContent[] {
  return [
    pre(terminal.command ?? codeOf(command, "bash")),
    terminal.stdout && pre(terminal.stdout),
    terminal.stderr && pre(terminal.stderr),
    terminal.exit ? h("p", {}, `exit ${terminal.exit}`) : undefined,
  ].filter((node): node is Element => node !== undefined);
}

function resultOf(result: ResultNode, call: CallNode): ElementContent[] {
  switch (result.kind) {
    case "terminal": {
      const command = call.shell?.pieces
        .map((piece) => textOf(piece.code))
        .join("\n");
      return terminalOf(result.terminals[0]!, command ?? "");
    }
    case "message":
      return [
        ...(result.message?.type === "root"
          ? proseOf(result.message.children)
          : result.message
            ? [pre(result.message)]
            : []),
        h("p", {}, result.delivery.text),
      ];
    case "toolSearch":
      return [h("p", {}, (result.loaded ?? []).join(", ") || result.said)];
    case "skill":
      return call.instructions
        ? proseOf(call.instructions.children)
        : result.output
          ? [h("p", {}, result.output)]
          : [];
    case "task": {
      const notice = call.notices?.at(-1);
      const said = notice?.result ?? call.task?.result;
      return said ? proseOf(said.children) : [];
    }
    case "output":
      return [
        result.output && pre(result.output),
        result.error ? h("p", {}, result.error) : undefined,
      ].filter((node): node is Element => node !== undefined);
  }
}

/** What the tree's calls share: each one's subagents, and the background tasks that were stopped, by their ids. */
interface Index {
  subagents: ReadonlyMap<string, SubagentNode[]>;
  stops: Stops;
}

function callOf(call: CallNode, index: Index): Element {
  const { label } = call;
  const task = commandState(call, stopOf(call, index.stops));
  // A command's direction is on a span, as on the summary it would move the line to the other side.
  const summary = call.shell
    ? (call.shell.description ??
      h("span", { dir: "ltr" }, firstLine(call.shell.command)))
    : [label.verb, label.subject, metaText(label.meta)]
        .filter(Boolean)
        .join(" ");
  const body: ElementContent[] = [];
  if (call.shell)
    body.push(...call.shell.pieces.map((piece) => pre(piece.code)));
  if (call.diff)
    body.push(
      ...call.diff.hunks.map((hunk) =>
        pre(hunkCode(hunk.code, hunk.kinds), hunk.code),
      ),
    );
  if (call.todos)
    body.push(
      h(
        "ul",
        {},
        ...call.todos.map((todo) =>
          h(
            "li",
            { dataStatus: todo.status },
            todo.status === "completed" ? `☑ ${todo.text}` : `☐ ${todo.text}`,
          ),
        ),
      ),
    );
  if (call.message) body.push(...proseOf(call.message.children));
  body.push(...resultOf(call.children[0], call));
  if (task) body.push(h("p", {}, stateWord(task)));
  const nested = index.subagents.get(call.id) ?? [];
  if (nested.length)
    body.push(
      h("ol", {}, ...nested.flatMap((agent) => stepsOf(agent.children, index))),
    );
  return h(
    "li",
    {
      className: ["call"],
      dataKind: call.kind,
      dataStatus: statusOf(call, task),
    },
    details(summary, ...body),
  );
}

function partOf(part: Part): Element | undefined {
  const content = proseOf(part.children);
  const data = part.data;
  switch (data.part) {
    case "prompt":
    case "text":
      return h("li", { className: [data.part] }, ...content);
    case "message":
      return h(
        "li",
        { className: ["message"] },
        h("p", {}, data.via.label),
        ...content,
      );
    case "thought":
      return h(
        "li",
        { className: ["thought"] },
        details("Thinking", ...content),
      );
    case "system": {
      const text = textOf(part);
      const [first = "", ...rest] = text.split("\n");
      return h(
        "li",
        {
          className: ["system"],
          ...(data.failed && { dataStatus: "failed" }),
        },
        rest.length
          ? details(first, h("pre", {}, rest.join("\n")))
          : h("p", {}, first),
      );
    }
    case "reminder":
      return h(
        "li",
        { className: ["reminder"] },
        details("System reminder", h("pre", {}, textOf(part))),
      );
    case "notice":
      return h(
        "li",
        { className: ["notice"] },
        h("p", {}, data.summary ?? `Task ${data.status ?? "finished"}`),
        ...content,
      );
  }
}

function stepsOf(
  children: readonly (StepNode | SubagentNode)[],
  index: Index,
): Element[] {
  return children.flatMap((node) =>
    node.type !== "step" || node.hiddenBy !== undefined
      ? []
      : node.children.flatMap((child) => {
          const out =
            child.type === "call" ? callOf(child, index) : partOf(child);
          return out ? [out] : [];
        }),
  );
}

/**
 * A whole trajectory as plain hast, for a static page: each step's parts in
 * order, each call a `<details>` holding its command or change, what came
 * back, and its subagents' steps. Code stays code elements: `data.tokens`
 * colors them only where a renderer reads it.
 */
export function toHast(tree: TrajectoryNode): Root {
  const subagents = new Map<string, SubagentNode[]>();
  const parts: (Part | CallNode)[] = [];
  const collect = (nodes: readonly (StepNode | SubagentNode)[]) => {
    for (const node of nodes) {
      if (node.type !== "subagent") {
        parts.push(...node.children);
        continue;
      }
      subagents.set(node.call, [...(subagents.get(node.call) ?? []), node]);
      collect(node.children);
    }
  };
  collect(tree.children);
  const totals = totalsLine(tree.totals);
  return {
    type: "root",
    children: [
      h(
        "article",
        { className: ["trajectory"] },
        tree.model &&
          h(
            "header",
            {},
            [tree.model.name, tree.model.effort].filter(Boolean).join(" · "),
          ),
        h(
          "ol",
          {},
          ...stepsOf(tree.children, { subagents, stops: stopsOf(parts) }),
        ),
        totals.length > 0 && h("footer", {}, totals.join(" · ")),
      ),
    ],
  };
}
