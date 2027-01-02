// @vitest-environment jsdom
import { StrictMode } from "react";
import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import type { Action, Step, TrajectoryDocument } from "../types.ts";
import { toTree } from "../tree/convert.ts";
import { highlight } from "../tree/highlight.ts";
import { codeOf } from "../tree/markdown.ts";
import type {
  CallNode,
  StepNode,
  SubagentNode,
  TrajectoryNode,
} from "../tree/nodes.ts";
import { TrajectoryTranscript } from "./document.tsx";
import { TrajectoryTreeTranscript } from "./transcript.tsx";

const mocks = vi.hoisted(() => ({
  highlight: vi.fn<typeof import("../tree.ts").highlight>(),
}));
vi.mock("../tree.ts", async (importOriginal) => {
  const tree = await importOriginal<typeof import("../tree.ts")>();
  mocks.highlight.mockImplementation(tree.highlight);
  return { ...tree, highlight: mocks.highlight };
});

const doc = (actions: Action[]): TrajectoryDocument => ({
  meta: { schema_version: "trajectory-v1", document_type: "trajectories" },
  trajectories: [
    {
      type: "trajectory",
      trajectory_id: "root",
      trajectory: { status: "completed", environments: [{ cwd: "/repo" }] },
      steps: [
        {
          source: "agent",
          content: actions.map((a) => ({
            type: "action" as const,
            action_id: a.action_id,
          })),
          actions,
        } satisfies Step,
      ],
    },
  ],
});

const draw = async (actions: Action[]) =>
  render(
    <TrajectoryTreeTranscript tree={await highlight(toTree(doc(actions)))} />,
  );

/** What a copy of `target` puts on the clipboard, with `select` the selection. */
const copy = (target: Element, select: (selection: Selection) => void) => {
  const selection = window.getSelection()!;
  selection.removeAllRanges();
  select(selection);
  let copied = "";
  fireEvent.copy(target, {
    clipboardData: { setData: (_: string, text: string) => (copied = text) },
  });
  return copied;
};

const across = (from: Node, to: Node) => (s: Selection) => {
  const range = document.createRange();
  range.setStart(from, 0);
  range.setEnd(to, to.childNodes.length);
  s.addRange(range);
};

const open = async (name: string) => {
  fireEvent.click(screen.getByText(name));
  return screen.findByRole("dialog");
};

const rowsIn = (dialog: HTMLElement) => [
  ...dialog.querySelectorAll<HTMLElement>("[data-code-line]"),
];

beforeAll(() => {
  globalThis.ResizeObserver ??= class {
    observe() {}
    unobserve() {}
    disconnect() {}
  } as unknown as typeof ResizeObserver;
});

afterEach(cleanup);

it.each(["page", "shadow root"])(
  "shows folded text from its start again once focus leaves it, in a %s",
  (place) => {
    const text = `${"Long enough to fold. ".repeat(40)}\n\n[one](https://one.example) and [two](https://two.example)`;
    const run = doc([
      {
        action_id: "s",
        name: "SendMessage",
        arguments: { to: "w", message: text },
      },
    ]);
    run.trajectories[0]!.steps.push(
      {
        source: "agent",
        content: [{ type: "reasoning", reasoning: { text } }],
      },
      {
        source: "system",
        content: [
          {
            type: "text",
            text: `<task-notification><tool-use-id>x</tool-use-id><result>${text}</result></task-notification>`,
          },
        ],
      },
    );
    // jsdom has no layout: every thought is longer than its two lines.
    const height = vi
      .spyOn(Element.prototype, "scrollHeight", "get")
      .mockReturnValue(100);
    const { container } = render(
      <TrajectoryTreeTranscript tree={toTree(run)} />,
      place === "page"
        ? {}
        : {
            container: document.body
              .appendChild(document.createElement("div"))
              .attachShadow({ mode: "open" })
              .appendChild(document.createElement("div")),
          },
    );
    height.mockRestore();
    const root = container.getRootNode() as Document | ShadowRoot;
    const row = container.querySelector<HTMLElement>(
      "[data-action-id] button",
    )!;
    const folds = [...container.querySelectorAll("safe-hast")].map(
      (prose) => prose.parentElement!,
    );
    expect(folds).toHaveLength(3);
    for (const fold of folds) {
      const [one, two] = fold.querySelectorAll("a");
      one!.focus();
      fold.scrollTop = 40;
      fold.scrollLeft = 7;
      two!.focus();
      expect(fold.scrollTop).toBe(40);
      // The window went to the background: the link keeps focus.
      fireEvent.blur(two!);
      expect(fold.scrollTop).toBe(40);
      // A press on its text focuses the fold itself.
      fold.focus();
      expect(root.activeElement).toBe(fold);
      expect(fold.scrollTop).toBe(40);
      row.focus();
      expect([fold.scrollTop, fold.scrollLeft]).toEqual([0, 0]);
    }
  },
);

it("sets an error the run hit apart from its notes", () => {
  const run = doc([]);
  run.trajectories[0]!.steps = [
    {
      source: "system",
      compaction: {},
      error: { message: "Usage limit reached\nTry later" },
    },
  ];
  render(<TrajectoryTreeTranscript tree={toTree(run)} />);
  const note = screen.getByRole("listitem", { name: "System" });
  expect(note.textContent).toBe(
    "The agent went on from a summary of what is above.",
  );
  expect(note.querySelector(".lucide-bell")).not.toBeNull();
  const error = screen.getByRole("listitem", { name: "System error" });
  expect(error.querySelector(".lucide-circle-alert")).not.toBeNull();
  const reason = screen.getByRole("button", { name: "Usage limit reached" });
  fireEvent.click(reason);
  for (const said of [reason, screen.getByText("Try later")])
    expect(said.className).toContain("text-red-600");
});

describe("TrajectoryTreeTranscript in a page", () => {
  it("wraps a written file's lines, each hanging past its indentation, and copies the file as written", async () => {
    const url = `https://example.com/${"a".repeat(120)}`;
    const content = `export const links = {\n  docs: "${url}", api: "${url}",\n};`;
    await draw([
      {
        action_id: "write",
        name: "Write",
        arguments: { file_path: "/repo/src/links.ts", content },
        output: [{ type: "text", text: "Created." }],
      },
    ]);
    const dialog = await open("Write");
    const rows = rowsIn(dialog);
    expect(rows).toHaveLength(3);
    const pre = dialog.querySelector("pre")!;
    expect(pre.parentElement!.className).toContain(
      "[&_pre]:whitespace-pre-wrap!",
    );
    expect(pre.hasAttribute("tabindex")).toBe(false);
    expect(rows.map((row) => row.style.paddingInlineStart)).toEqual([
      "4ch",
      "6ch",
      "4ch",
    ]);
    expect(rows[1]!.style.textIndent).toBe("-6ch");
    // Glued between the characters of a word, free at its spaces.
    expect(rows[1]!.textContent).toContain("\u2060a\u2060a");
    expect(rows[1]!.textContent).toContain(", ");

    expect(copy(pre, (s) => s.selectAllChildren(pre))).toBe(content);
    expect(copy(pre, across(rows[0]!, rows[1]!))).toBe(
      `export const links = {\n  docs: "${url}", api: "${url}",`,
    );
  });

  it("keeps blank lines and tabs in a wrapped file and its diff: drawn at their columns, copied as written", async () => {
    const content = "import a from 'a';\n\n\tconst b = a;\nexport { b };";
    await draw([
      {
        action_id: "write",
        name: "Write",
        arguments: { file_path: "/repo/src/b.ts", content },
        output: [{ type: "text", text: "Created." }],
      },
      {
        action_id: "edit",
        name: "Edit",
        arguments: {
          file_path: "/repo/src/c.ts",
          old_string: "a();\n\n\tb(1);",
          new_string: "a();\n\n\tb(2);",
        },
        output: [{ type: "text", text: "Updated." }],
      },
    ]);
    const file = await open("Write");
    const rows = rowsIn(file);
    // The tab steps to column 8: its rows hang 4 past that, the tab drawn that wide whatever the padding.
    expect(rows.map((row) => row.style.paddingInlineStart)).toEqual([
      "4ch",
      "4ch",
      "12ch",
      "4ch",
    ]);
    const tab = rows[2]!.querySelector<HTMLElement>('[style*="inline-block"]')!;
    expect(tab.textContent).toBe("\t");
    expect(tab.style.width).toBe("8ch");
    const pre = file.querySelector("pre")!;
    expect(copy(pre, (s) => s.selectAllChildren(pre))).toBe(content);
    // Across the blank line: it stays.
    expect(copy(pre, across(rows[0]!, rows[2]!))).toBe(
      "import a from 'a';\n\n\tconst b = a;",
    );
    fireEvent.click(screen.getByText("Write"));
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());

    const change = await open("Edit");
    const lines = rowsIn(change).slice(-2);
    expect(lines.map((row) => row.textContent!.replace(/\u2060/g, ""))).toEqual(
      ["-\tb(1);", "+\tb(2);"],
    );
    // A diff line's tab steps from after its marker.
    expect(lines.map((row) => row.style.paddingInlineStart)).toEqual([
      "12ch",
      "12ch",
    ]);
    expect(
      lines[1]!.querySelector<HTMLElement>('[style*="inline-block"]')!.style
        .width,
    ).toBe("7ch");
    fireEvent.click(screen.getByText("Edit"));
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());

    // The Edit's inline diff: its blank line kept, its deleted line out.
    const inline = [
      ...document.querySelectorAll('[data-slot="trajectory-transcript-diff"]'),
    ].at(-1)!;
    expect(copy(inline, (s) => s.selectAllChildren(inline))).toBe(
      "a();\n\n\tb(2);",
    );
  });

  it("copies a written file and an edit's change exactly, blank lines around their text not drawn", async () => {
    const content = "\n  \tfirst();\n\tsecond();\n\n";
    await draw([
      {
        action_id: "write",
        name: "Write",
        arguments: { file_path: "/repo/src/e.ts", content },
        output: [{ type: "text", text: "Created." }],
      },
      {
        action_id: "edit",
        name: "Edit",
        arguments: {
          file_path: "/repo/src/f.ts",
          old_string: "  \tkeep();\n\told();\n",
          new_string: "  \tkeep();\n\tnew();\n",
        },
        output: [{ type: "text", text: "Updated." }],
      },
    ]);
    const file = await open("Write");
    const rows = rowsIn(file);
    expect(rows.map((row) => row.textContent!.replace(/\u2060/g, ""))).toEqual([
      "  \tfirst();",
      "\tsecond();",
    ]);
    const pre = file.querySelector("pre")!;
    expect(copy(pre, (s) => s.selectAllChildren(pre))).toBe(content);
    expect(copy(pre, across(rows[0]!, rows[0]!))).toBe("  \tfirst();");
    fireEvent.click(screen.getByText("Write"));
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());

    const change = await open("Edit");
    expect(
      rowsIn(change).map((row) => row.textContent!.replace(/\u2060/g, "")),
    ).toEqual(["   \tkeep();", "-\told();", "+\tnew();"]);
    const diff = change.querySelector("pre")!;
    expect(copy(diff, (s) => s.selectAllChildren(diff))).toBe(
      "   \tkeep();\n-\told();\n+\tnew();\n",
    );
  });

  it("reads code in a call left to right on any page and lets prose follow it", async () => {
    const write = (name: string): Action => ({
      action_id: name,
      name: "Write",
      arguments: { file_path: `/repo/${name}`, content: "one\n" },
      output: [{ type: "text", text: "Created." }],
    });
    const other: Action = {
      action_id: "other",
      name: "lookup",
      arguments: { query: { text: "one" }, id: 7 },
      output: [{ type: "text", text: "Found." }],
    };
    for (const [action, dir] of [
      [write("e.ts"), "ltr"],
      [write("README.md"), ""],
      [other, "ltr"],
    ] as const) {
      const { unmount } = await draw([action]);
      const call = await open(action.name!);
      const code = [...call.querySelectorAll("pre")].find((pre) =>
        pre.textContent!.replace(/\u2060/g, "").includes("one"),
      )!;
      expect(code.dir).toBe(dir);
      unmount();
    }
  });

  it("still draws a tree from before the change was kept exactly", async () => {
    const tree = toTree(
      doc([
        {
          action_id: "edit",
          name: "Edit",
          arguments: {
            file_path: "/repo/src/g.ts",
            old_string: "  a(1);\n",
            new_string: "  a(2);\n",
          },
          output: [{ type: "text", text: "Updated." }],
        },
      ]),
    );
    const step = tree!.children.find((n): n is StepNode => n.type === "step")!;
    const call = step.children.find((n): n is CallNode => n.type === "call")!;
    const result = call.children[0];
    if (result?.kind !== "output" || !result.input) throw new Error("no input");
    // An older tree held its change trimmed.
    result.input = { change: codeOf("-  a(1);\n+  a(2);", "diff") };
    render(<TrajectoryTreeTranscript tree={await highlight(tree!)} />);
    const dialog = await open("Edit");
    expect(
      rowsIn(dialog).map((row) => row.textContent!.replace(/\u2060/g, "")),
    ).toEqual(["-  a(1);", "+  a(2);"]);
    const pre = dialog.querySelector("pre")!;
    expect(copy(pre, (s) => s.selectAllChildren(pre))).toBe(
      "-  a(1);\n+  a(2);",
    );
  });

  it("wraps a change's diff lines past their + or -, and leaves a minified line scrolling", async () => {
    await draw([
      {
        action_id: "edit",
        name: "Edit",
        arguments: {
          file_path: "/repo/src/a.ts",
          old_string: "  a(1);",
          new_string: "  a(2);",
        },
        output: [{ type: "text", text: "Updated." }],
      },
      {
        action_id: "min",
        name: "Write",
        arguments: {
          file_path: "/repo/dist/app.min.js",
          content: `var a=1;${"b();".repeat(300)}`,
        },
        output: [{ type: "text", text: "Created." }],
      },
    ]);
    const dialog = await open("Edit");
    const rows = rowsIn(dialog);
    expect(rows.map((row) => row.textContent!.replace(/\u2060/g, ""))).toEqual([
      "-  a(1);",
      "+  a(2);",
    ]);
    // The marker, the line's indentation, then 4 columns: the wrapped rows start right of the marker.
    expect(rows.map((row) => row.style.paddingInlineStart)).toEqual([
      "7ch",
      "7ch",
    ]);
    fireEvent.click(screen.getByText("Edit"));
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());

    const minified = await open("Write");
    expect(minified.querySelector("pre .line")).not.toBeNull();
    expect(minified.querySelector("[data-code-line]")).toBeNull();
    expect(
      minified.querySelector("pre")!.parentElement!.className,
    ).not.toContain("whitespace-pre-wrap");
  });

  it("copies an inline diff without its wrap hints, deleted lines or hunk breaks", async () => {
    await draw([
      {
        action_id: "edit",
        name: "Edit",
        arguments: {
          file_path: "/repo/src/a.ts",
          edits: [
            {
              old_string: "const path = '/a/b';",
              new_string: "const path = '/a/b/c';",
            },
            { old_string: "v1", new_string: "v2" },
          ],
        },
        output: [{ type: "text", text: "Updated." }],
      },
    ]);
    const diff = document.querySelector<HTMLElement>(
      '[data-slot="trajectory-transcript-diff"]',
    )!;
    expect(diff.querySelectorAll("[data-diff-line]")).toHaveLength(4);
    // The `…` between the hunks is drawn, not copied.
    expect(copy(diff, (s) => s.selectAllChildren(diff))).toBe(
      "const path = '/a/b/c';\nv2",
    );
  });

  it("shows a recorded zero byte count for a stderr redirect", async () => {
    const tree = toTree(
      doc([
        {
          action_id: "r",
          name: "Bash",
          arguments: { command: "ls 2>errors" },
          output: [{ type: "text", text: "ok" }],
        },
      ]),
    )!;
    const step = tree.children.find((n): n is StepNode => n.type === "step")!;
    const call = step.children.find((n): n is CallNode => n.type === "call")!;
    const result = call.children[0];
    if (result?.kind !== "terminal") throw new Error("Expected a terminal");
    result.terminals[0]!.redirects = [
      { fd: "stderr", path: "errors", mode: "write", bytes: 0 },
    ];
    render(<TrajectoryTreeTranscript tree={tree} />);
    fireEvent.click(screen.getByRole("button", { name: /show the response/i }));
    expect((await screen.findByRole("dialog")).textContent).toContain(
      "Sent stderr to errors (0 bytes)",
    );
  });

  it("copies a sed drawn as find → replace exactly as it ran", async () => {
    const command = "sed -i '' -e 's/a\\/b/c/g' src/x.ts";
    await draw([
      {
        action_id: "sed",
        name: "Bash",
        arguments: { command },
        canonical: { shell_command: { command, exit_code: 0 } },
      },
    ]);
    expect(document.querySelectorAll("[data-sed]")).toHaveLength(1);
    const box = document.querySelector<HTMLElement>(
      '[data-slot="trajectory-transcript-command"] > span:nth-child(2)',
    )!;
    expect(box.querySelector("pre, div, button, [tabindex]")).toBeNull();
    expect(copy(box, (s) => s.selectAllChildren(box))).toBe(command);
    const line = box.querySelector('[data-command-line="0"]')!;
    expect(copy(box, across(line, line))).toBe(command);
  });

  it("keeps a task open across prepends and draws only new steps as both runs grow", () => {
    const run = (id: string, steps: Step[], parent?: string) => ({
      type: "trajectory" as const,
      trajectory_id: id,
      trajectory: {
        status: "running" as const,
        ...(parent && {
          parent_trajectory_id: "root",
          parent_action_id: parent,
        }),
      },
      steps,
    });
    const step = (id: number, name: string, args: object): Step => ({
      step_id: id,
      source: "agent",
      content: [{ type: "action", action_id: `${name}-${id}` }],
      actions: [{ action_id: `${name}-${id}`, name, arguments: { ...args } }],
    });
    const tree = toTree({
      meta: { schema_version: "trajectory-v1", document_type: "trajectories" },
      trajectories: [
        run("root", [
          step(1, "Read", { file_path: "a.ts" }),
          step(2, "Bash", { command: "ls" }),
          step(3, "Task", { description: "Earlier task" }),
          step(4, "Task", { description: "Look around" }),
          {
            step_id: 5,
            source: "agent",
            content: [
              { type: "reasoning", reasoning: { text: "Checking the files" } },
            ],
          },
          step(6, "Read", { file_path: "later.ts" }),
        ]),
        run(
          "child",
          [
            step(5, "Read", { file_path: "b.ts" }),
            step(6, "Read", { file_path: "c.ts" }),
          ],
          "Task-4",
        ),
      ],
    })!;
    const at = tree.children.findIndex((node) => node.type === "subagent");
    const child = tree.children[at] as SubagentNode;
    const drawn = [tree.children[0], tree.children[1], child.children[0]].map(
      (node) => {
        const call = (node as StepNode).children[0] as CallNode;
        const { status } = call;
        const read = vi.fn(() => status);
        Object.defineProperty(call, "status", { get: read });
        return read;
      },
    );
    const early = { ...child, children: child.children.slice(0, 1) };
    const start = {
      ...tree,
      children: tree.children.slice(0, -1).with(at, early),
    };
    const recent = { ...start, children: start.children.slice(3) };
    const { rerender } = render(<TrajectoryTreeTranscript tree={recent} />);
    fireEvent.click(screen.getByText("Show steps"));
    const thought = screen.getByText("Checking the files");
    expect(screen.getByText("b.ts")).not.toBeNull();

    rerender(<TrajectoryTreeTranscript tree={start} />);
    expect(screen.getByText("Earlier task")).not.toBeNull();
    expect(screen.getByText("Checking the files")).toBe(thought);
    expect(screen.getByText("b.ts")).not.toBeNull();
    expect(screen.queryByText("c.ts")).toBeNull();
    const before = drawn.map((read) => read.mock.calls.length);
    expect(before.every((reads) => reads > 0)).toBe(true);

    rerender(<TrajectoryTreeTranscript tree={tree} />);
    expect(screen.getByText("later.ts")).not.toBeNull();
    expect(screen.getByText("c.ts")).not.toBeNull();
    expect(drawn.map((read) => read.mock.calls.length)).toEqual(before);
  });

  it("converts and highlights a document through TrajectoryTranscript", async () => {
    const windows = "C:\\repo\\src\\section-27\\index.ts";
    const pattern = String.raw`\bfrom \"a\/b\"`;
    render(
      <TrajectoryTranscript
        document={doc([
          {
            action_id: "read",
            name: "Read",
            arguments: { file_path: "/repo/src/section-27/index.ts" },
            output: [{ type: "text", text: "export const ok = true;\n" }],
          },
          {
            action_id: "windows",
            name: "Read",
            arguments: { file_path: windows },
          },
          { action_id: "grep", name: "Grep", arguments: { pattern } },
        ])}
      />,
    );
    for (const name of ["src/section-27/index.ts", windows]) {
      const path = await screen.findByText(name);
      expect(path.querySelectorAll("wbr")).toHaveLength(
        name.split(/[\\/]/).length - 1,
      );
      expect(copy(path, (s) => s.selectAllChildren(path))).toBe(name);
    }
    expect(screen.getByText(pattern).querySelector("wbr")).toBeNull();
  });

  it("keeps the colors and rows of a document's earlier calls as it grows, also while they are still being colored", async () => {
    const call = (id: string): Action => ({
      action_id: id,
      name: "Bash",
      arguments: { command: `if true; then echo "${id}"; fi` },
    });
    const calls = (count: number) =>
      doc(["one", "two", "three", "four"].slice(0, count).map(call));
    const row = (id: string) =>
      document.querySelector(`[data-action-id="${id}"]`)!;
    const colors = (id: string) =>
      row(id).querySelectorAll("code [style*='--aui-tok-keyword']").length;
    let finishFirst = () => {};
    const first = new Promise<void>((resolve) => {
      finishFirst = resolve;
    });
    mocks.highlight.mockImplementationOnce(async (tree) => {
      await first;
      return highlight(tree);
    });
    const { rerender } = render(<TrajectoryTranscript document={calls(1)} />);
    await waitFor(() => expect(row("one")).not.toBeNull());
    rerender(<TrajectoryTranscript document={calls(2)} />);
    rerender(<TrajectoryTranscript document={calls(3)} />);
    await waitFor(() => expect(colors("three")).toBeGreaterThan(0));
    expect(colors("one")).toBe(0);
    finishFirst();
    await waitFor(() => {
      for (const id of ["one", "two", "three"])
        expect(colors(id)).toBeGreaterThan(0);
    });

    const earlier = ["one", "two", "three"].map(row);
    const changed = vi.fn();
    const observer = new MutationObserver(changed);
    for (const element of earlier)
      observer.observe(element, {
        attributes: true,
        characterData: true,
        childList: true,
        subtree: true,
      });
    rerender(<TrajectoryTranscript document={calls(4)} />);
    await waitFor(() => expect(colors("four")).toBeGreaterThan(0));
    observer.disconnect();
    for (const [i, id] of ["one", "two", "three"].entries())
      expect(row(id)).toBe(earlier[i]);
    expect(changed).not.toHaveBeenCalled();

    rerender(<TrajectoryTranscript document={calls(2)} />);
    expect(row("three")).toBeNull();
    for (const [i, id] of ["one", "two"].entries()) {
      expect(row(id)).toBe(earlier[i]);
      expect(colors(id)).toBeGreaterThan(0);
    }
  });

  it("colors with the next document what it failed to color before", async () => {
    const consoleError = vi
      .spyOn(console, "error")
      .mockImplementation(() => {});
    mocks.highlight.mockRejectedValueOnce(new Error("offline"));
    const call = (id: string): Action => ({
      action_id: id,
      name: "Bash",
      arguments: { command: `if true; then echo "${id}"; fi` },
    });
    const keywords = (id: string) =>
      document.querySelectorAll(
        `[data-action-id="${id}"] code [style*='--aui-tok-keyword']`,
      ).length;
    try {
      const { rerender } = render(
        <TrajectoryTranscript document={doc([call("one")])} />,
      );
      await waitFor(() => expect(consoleError).toHaveBeenCalled());
      expect(keywords("one")).toBe(0);
      rerender(
        <TrajectoryTranscript document={doc([call("one"), call("two")])} />,
      );
      await waitFor(() => expect(keywords("one")).toBeGreaterThan(0));
      expect(keywords("two")).toBeGreaterThan(0);
    } finally {
      consoleError.mockRestore();
    }
  });

  it("resets turn keys and expanded state when switching runs while keeping mounted fallback deduplication", async () => {
    const runDoc = (id: string, steps: Step[]): TrajectoryDocument => ({
      meta: { schema_version: "trajectory-v1", document_type: "trajectories" },
      trajectories: [
        {
          type: "trajectory",
          trajectory_id: id,
          trajectory: {
            status: "completed",
            environments: [{ cwd: "/repo" }],
          },
          steps,
        },
      ],
    });
    const runA = toTree(
      runDoc("run-a", [
        {
          step_id: 1,
          source: "system",
          content: [
            {
              type: "text",
              text: "<system-reminder>Run A reminder</system-reminder>",
            },
          ],
        },
        {
          step_id: 2,
          source: "agent",
          content: [
            { type: "action", action_id: "read-1" },
            { type: "action", action_id: "custom-a" },
          ],
          actions: [
            {
              action_id: "read-1",
              name: "Read",
              arguments: { file_path: "/repo/a.ts" },
              output: [{ type: "text", text: "const a = 1;" }],
            },
            {
              action_id: "custom-a",
              name: "custom_lookup",
              arguments: { q: "alpha" },
              output: [{ type: "text", text: "alpha" }],
            },
          ],
        },
        {
          step_id: 3,
          source: "agent",
          content: [{ type: "text", text: "Run A done." }],
        },
      ]),
    )!;
    const runB = toTree(
      runDoc("run-b", [
        {
          step_id: 1,
          source: "system",
          content: [
            {
              type: "text",
              text: "<system-reminder>Run B reminder</system-reminder>",
            },
          ],
        },
        {
          step_id: 2,
          source: "agent",
          content: [
            { type: "action", action_id: "read-1" },
            { type: "action", action_id: "custom-b" },
          ],
          actions: [
            {
              action_id: "read-1",
              name: "Read",
              arguments: { file_path: "/repo/b.ts" },
              output: [{ type: "text", text: "const b = 2;" }],
            },
            {
              action_id: "custom-b",
              name: "custom_lookup",
              arguments: { q: "beta" },
              output: [{ type: "text", text: "beta" }],
            },
          ],
        },
        {
          step_id: 3,
          source: "user",
          content: [{ type: "text", text: "Follow-up in Run B" }],
        },
      ]),
    )!;

    const consoleError = vi
      .spyOn(console, "error")
      .mockImplementation(() => {});
    try {
      const onFallback = vi.fn();
      const { rerender } = render(
        <StrictMode>
          <TrajectoryTreeTranscript tree={runA} onFallback={onFallback} />
        </StrictMode>,
      );

      fireEvent.click(screen.getByRole("button", { name: "System reminder" }));
      expect(screen.getByText("Run A reminder")).not.toBeNull();
      await open("Read");
      expect(onFallback).toHaveBeenCalledTimes(1);
      expect(onFallback).toHaveBeenLastCalledWith({
        kind: "tool",
        name: "custom_lookup",
        action_id: "custom-a",
      });

      rerender(
        <StrictMode>
          <TrajectoryTreeTranscript tree={runB} onFallback={onFallback} />
        </StrictMode>,
      );

      expect(consoleError).not.toHaveBeenCalled();
      expect(
        screen
          .getByRole("button", { name: "System reminder" })
          .getAttribute("aria-expanded"),
      ).toBe("false");
      expect(screen.queryByText("Run B reminder")).toBeNull();
      expect(screen.queryByRole("dialog")).toBeNull();
      expect(screen.getByText("Follow-up in Run B")).not.toBeNull();
      expect(onFallback).toHaveBeenCalledTimes(1);

      // An explicit remount starts a fresh fallback cycle.
      rerender(
        <StrictMode>
          <TrajectoryTreeTranscript
            key="run-b"
            tree={runB}
            onFallback={onFallback}
          />
        </StrictMode>,
      );
      expect(onFallback).toHaveBeenCalledTimes(2);
      expect(onFallback).toHaveBeenLastCalledWith({
        kind: "tool",
        name: "custom_lookup",
        action_id: "custom-b",
      });
      expect(consoleError).not.toHaveBeenCalled();
    } finally {
      consoleError.mockRestore();
    }
  });

  it("resets turn keys and expanded state when TrajectoryTranscript switches documents", async () => {
    const makeDoc = (id: string, steps: Step[]): TrajectoryDocument => ({
      meta: { schema_version: "trajectory-v1", document_type: "trajectories" },
      trajectories: [
        {
          type: "trajectory",
          trajectory_id: id,
          trajectory: {
            status: "completed",
            environments: [{ cwd: "/repo" }],
          },
          steps,
        },
      ],
    });

    const docA = makeDoc("doc-a", [
      {
        step_id: 1,
        source: "system",
        content: [
          {
            type: "text",
            text: "<system-reminder>Doc A reminder</system-reminder>",
          },
        ],
      },
      {
        step_id: 2,
        source: "agent",
        content: [{ type: "action", action_id: "a1" }],
        actions: [
          {
            action_id: "a1",
            name: "Read",
            arguments: { file_path: "/repo/a.ts" },
            output: [{ type: "text", text: "const a = 1;" }],
          },
        ],
      },
      {
        step_id: 3,
        source: "agent",
        content: [{ type: "text", text: "Doc A done." }],
      },
    ]);
    const docB = makeDoc("doc-b", [
      {
        step_id: 1,
        source: "system",
        content: [
          {
            type: "text",
            text: "<system-reminder>Doc B reminder</system-reminder>",
          },
        ],
      },
      {
        step_id: 2,
        source: "agent",
        content: [{ type: "action", action_id: "b1" }],
        actions: [
          {
            action_id: "b1",
            name: "Read",
            arguments: { file_path: "/repo/b.ts" },
            output: [{ type: "text", text: "const b = 2;" }],
          },
        ],
      },
      {
        step_id: 3,
        source: "user",
        content: [{ type: "text", text: "Next prompt" }],
      },
    ]);

    const consoleError = vi
      .spyOn(console, "error")
      .mockImplementation(() => {});
    try {
      const { rerender } = render(<TrajectoryTranscript document={docA} />);
      fireEvent.click(
        await screen.findByRole("button", { name: "System reminder" }),
      );
      expect(screen.getByText("Doc A reminder")).not.toBeNull();

      rerender(<TrajectoryTranscript document={docB} />);
      expect(await screen.findByText("Next prompt")).not.toBeNull();
      expect(consoleError).not.toHaveBeenCalled();
      expect(
        screen
          .getByRole("button", { name: "System reminder" })
          .getAttribute("aria-expanded"),
      ).toBe("false");
      expect(screen.queryByText("Doc B reminder")).toBeNull();
    } finally {
      consoleError.mockRestore();
    }
  });
});

describe("a tree from another program, or a newer one", () => {
  const treeWith = async (change: (call: CallNode) => object) => {
    const tree = (await highlight(
      toTree(
        doc([
          { action_id: "a", name: "Bash", arguments: { command: "ls -a" } },
        ]),
      ),
    ))!;
    const step = tree.children[0] as StepNode;
    const call = step.children[0] as CallNode;
    return {
      ...tree,
      children: [{ ...step, children: [{ ...call, ...change(call) }] }],
    } as TrajectoryNode;
  };

  it("draws a kind of call it doesn't know, and one without a response", async () => {
    render(
      <TrajectoryTreeTranscript
        tree={await treeWith(() => ({
          kind: "newer",
          shell: undefined,
          children: [],
        }))}
      />,
    );
    fireEvent.click(screen.getByRole("button"));
    expect(await screen.findByText("Its response isn't here.")).toBeTruthy();
  });

  it("opens a command's result of a call that has no command", async () => {
    render(
      <TrajectoryTreeTranscript
        tree={await treeWith(({ children: [result] }) => ({
          shell: undefined,
          children: [{ ...result, terminals: [{ stdout: codeOf("a.ts") }] }],
        }))}
      />,
    );
    fireEvent.click(screen.getByRole("button"));
    const terminal = (await screen.findByRole("dialog")).querySelector(
      '[data-slot="trajectory-transcript-terminal"]',
    )!;
    expect(terminal.querySelector("pre")?.textContent).toBe("a.ts");
  });

  it("opens a call that names no children", async () => {
    render(
      <TrajectoryTreeTranscript
        tree={await treeWith(() => ({ shell: undefined, children: undefined }))}
      />,
    );
    fireEvent.click(screen.getByRole("button"));
    expect(await screen.findByText("Its response isn't here.")).toBeTruthy();
  });

  it("keeps a command that outgrew its statements", async () => {
    const ranges = Range.prototype as { getClientRects?: unknown };
    ranges.getClientRects = () => [new DOMRect(0, 0, 10, 10)];
    try {
      const { rerender, container } = render(
        <TrajectoryTreeTranscript
          tree={await treeWith(({ shell }) => ({
            shell: {
              ...shell,
              statements: [
                { line: 0, start: 0, endLine: 0, end: 5, state: "done" },
              ],
            },
          }))}
        />,
      );
      await waitFor(() =>
        expect(container.querySelector("[data-statement]")).not.toBeNull(),
      );
      rerender(<TrajectoryTreeTranscript tree={await treeWith(() => ({}))} />);
      expect(container.querySelector("[data-statement]")).toBeNull();
      expect(container.querySelector("[data-command-line]")).not.toBeNull();
    } finally {
      delete ranges.getClientRects;
    }
  });

  it("lists what each recorded command printed where the command is drawn as written", async () => {
    const said = (text: string, more: object = {}) => ({
      command: codeOf(text, "bash"),
      text,
      stdout: codeOf(`${text} said`),
      ...more,
    });
    const terminals = () =>
      [
        ...document.querySelectorAll(
          '[data-slot="trajectory-transcript-terminal"]',
        ),
      ].map((terminal) => terminal.querySelector("pre")?.textContent);
    const drawn = async (whole: object) =>
      render(
        <TrajectoryTreeTranscript
          tree={await treeWith(({ children: [result] }) => ({
            children: [
              { ...result, terminals: [whole, said("ls"), said("pwd")] },
            ],
          }))}
        />,
      );
    await drawn({ stdout: codeOf("all") });
    fireEvent.click(screen.getByRole("button"));
    await waitFor(() => expect(terminals()).toEqual(["ls said", "pwd said"]));
    cleanup();
    await drawn({ stdout: codeOf("all"), exit: 2 });
    fireEvent.click(screen.getByRole("button"));
    await waitFor(() =>
      expect(terminals()).toEqual(["all", "ls said", "pwd said"]),
    );
    cleanup();
    const silent = { stdout: codeOf(""), stderr: codeOf("\n") };
    render(
      <TrajectoryTreeTranscript
        tree={await treeWith(({ children: [result] }) => ({
          children: [
            {
              ...result,
              terminals: [
                { stdout: codeOf("all"), stderr: codeOf("") },
                said("ls", silent),
                said("pwd", silent),
              ],
            },
          ],
        }))}
      />,
    );
    fireEvent.click(screen.getByRole("button"));
    await waitFor(() =>
      expect(terminals()).toEqual(["all", undefined, undefined]),
    );
  });

  it("measures the statement after a heredoc without a body", async () => {
    const ranges = Range.prototype as { getClientRects?: unknown };
    ranges.getClientRects = () => [new DOMRect(0, 0, 10, 10)];
    try {
      const command = "cat > a <<'EOF'\nEOF\nls";
      const { container } = await draw([
        {
          action_id: "a",
          name: "Bash",
          arguments: { command },
          extensions: {
            "com.assistant-ui.bakeoff": {
              commands: [
                { text: "cat > a <<'EOF'\nEOF", exit_code: 0 },
                { text: "ls", exit_code: 1 },
              ],
            },
          },
        },
      ]);
      await waitFor(() =>
        expect(
          container.querySelector('[data-statement="failed"]'),
        ).not.toBeNull(),
      );
      expect(container.querySelector('[data-statement="done"]')).not.toBeNull();
    } finally {
      delete ranges.getClientRects;
    }
  });

  it("keeps a line within its row, whatever columns it names", async () => {
    const { container } = render(
      <TrajectoryTreeTranscript
        tree={await treeWith(({ shell }) => ({
          shell: {
            ...shell,
            pieces: [
              { ...shell!.pieces[0]!, lines: [[-900, 9_000, [[1e9], [-5]]]] },
            ],
          },
        }))}
      />,
    );
    const line = container.querySelector<HTMLElement>("[data-command-line]")!;
    expect(line.style.paddingInlineStart).toBe("0ch");
    expect(line.style.textIndent).toBe("0ch");
    const guides = [...line.querySelectorAll<HTMLElement>(".w-px")];
    expect(guides.map((guide) => guide.style.left)).toEqual([
      "max(6ch, min(200ch, 50% - 1ch))",
      "0ch",
    ]);
  });

  it("says that a call still runs, and how large a cut output was", async () => {
    const { rerender } = render(
      <TrajectoryTreeTranscript
        tree={await treeWith(() => ({ status: "running" }))}
      />,
    );
    fireEvent.click(screen.getByRole("button"));
    expect(await screen.findByText("Still running.")).toBeTruthy();
    rerender(
      <TrajectoryTreeTranscript
        tree={await treeWith(({ children: [result] }) => ({
          status: "done",
          children: [{ ...result, bytes: 48_200 }],
        }))}
      />,
    );
    expect(
      await screen.findByText("Its output is cut: 47.1 KB in all."),
    ).toBeTruthy();
    expect(screen.queryByText("No output.")).toBeNull();
  });

  it("names a running command as one, and still says where a statement's output went", async () => {
    render(
      <TrajectoryTreeTranscript
        tree={await treeWith(({ children: [result] }) => ({
          status: "running",
          children: [{ ...result, terminals: [{ pipedTo: "head" }] }],
        }))}
      />,
    );
    fireEvent.click(screen.getByRole("button", { name: /running/ }));
    expect(await screen.findByText("Piped to", { exact: false })).toBeTruthy();
  });

  it.each([
    ["failed", "ls -a, failed: show the response"],
    ["done", "ls -a, done: show the response"],
    ["unknown", "ls -a: show the response"],
  ])("names a command whose status is %s", async (status, name) => {
    render(
      <TrajectoryTreeTranscript tree={await treeWith(() => ({ status }))} />,
    );
    expect(screen.getByRole("button", { name })).toBeTruthy();
  });

  it("names a failed call once, with or without a task chip", async () => {
    const view = async (task?: CallNode["task"]) => (
      <TrajectoryTreeTranscript
        tree={await treeWith(() => ({
          shell: undefined,
          status: "failed",
          label: { verb: "Search" },
          task,
        }))}
      />
    );
    const { rerender } = render(await view());
    expect(
      screen.getByRole("button", { name: /^Search\s*, failed$/ }),
    ).toBeTruthy();
    rerender(await view({ background: true, output: false }));
    expect(
      screen.getByRole("button", { name: /^Search\s*failed$/ }),
    ).toBeTruthy();
  });

  it("names a running call of any other tool as one", async () => {
    render(
      <TrajectoryTreeTranscript
        tree={await treeWith(() => ({ status: "running", shell: undefined }))}
      />,
    );
    expect(screen.getByRole("button", { name: /^Running: / })).toBeTruthy();
  });

  it("copies an edit's lines unchanged", async () => {
    await draw([
      {
        action_id: "e",
        name: "Edit",
        arguments: {
          file_path: "a.ts",
          old_string: "a",
          new_string: "b\u202e",
        },
      },
    ]);
    const diff = document.querySelector(
      '[data-slot="trajectory-transcript-diff"]',
    )!;
    expect(copy(diff, (s) => s.selectAllChildren(diff))).toBe("b\u202e");
  });

  it("copies a command without what a terminal would obey", async () => {
    await draw([
      {
        action_id: "a",
        name: "Bash",
        arguments: { command: "ls \u001b[2J\u200e" },
      },
    ]);
    const code = document.querySelector("[data-command-line]")!;
    expect(copy(code, (s) => s.selectAllChildren(code))).toBe("ls [2J");
  });
});
