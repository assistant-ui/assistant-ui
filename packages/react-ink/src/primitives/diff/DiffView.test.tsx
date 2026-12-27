import type { ReactElement } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, render } from "ink-testing-library";
import { parsePatch, computeDiff, foldContext } from "./diff-utils";
import { DiffContent } from "./DiffContent";
import { DiffHeader } from "./DiffHeader";
import { buildIntraLineSegments, buildLinePairMap } from "./intra-line-utils";
import { DiffRoot } from "./DiffRoot";
import { DiffView } from "./DiffView";
import type { ParsedLine } from "./types";

const renderFrame = async (node: ReactElement) => {
  const instance = render(node);
  await new Promise((resolve) => setTimeout(resolve, 0));
  return instance.lastFrame() ?? "";
};

const makeDelLine = (content: string, oldLineNumber: number): ParsedLine => ({
  type: "del",
  content,
  oldLineNumber,
});

const makeAddLine = (content: string, newLineNumber: number): ParsedLine => ({
  type: "add",
  content,
  newLineNumber,
});

const makeNormalLine = (
  content: string,
  oldLineNumber: number,
  newLineNumber: number,
): ParsedLine => ({
  type: "normal",
  content,
  oldLineNumber,
  newLineNumber,
});

afterEach(() => {
  cleanup();
});

const SAMPLE_PATCH = `diff --git a/hello.txt b/hello.txt
index 1234567..abcdefg 100644
--- a/hello.txt
+++ b/hello.txt
@@ -1,3 +1,4 @@
 line 1
-line 2
+line 2 modified
+line 2.5 added
 line 3
`;

const MULTI_HUNK_PATCH = `diff --git a/f.txt b/f.txt
--- a/f.txt
+++ b/f.txt
@@ -1,3 +1,3 @@
 a
-b
+B
 c
@@ -10,3 +10,3 @@
 x
-y
+Y
 z
`;

describe("buildLinePairMap", () => {
  it("pairs a single adjacent replacement", () => {
    const del = makeDelLine("old value", 1);
    const add = makeAddLine("new value", 1);

    const pairMap = buildLinePairMap([del, add]);

    expect(pairMap.size).toBe(1);
    expect(pairMap.get(del)).toBe(add);
  });

  it("pairs equal-length adjacent delete and add runs in order", () => {
    const del1 = makeDelLine("old alpha", 1);
    const del2 = makeDelLine("old beta", 2);
    const add1 = makeAddLine("new alpha", 1);
    const add2 = makeAddLine("new beta", 2);

    const pairMap = buildLinePairMap([del1, del2, add1, add2]);

    expect(pairMap.get(del1)).toBe(add1);
    expect(pairMap.get(del2)).toBe(add2);
  });

  it("pairs equal-length block rewrites of length three", () => {
    const del1 = makeDelLine("old alpha", 1);
    const del2 = makeDelLine("old beta", 2);
    const del3 = makeDelLine("old gamma", 3);
    const add1 = makeAddLine("new alpha", 1);
    const add2 = makeAddLine("new beta", 2);
    const add3 = makeAddLine("new gamma", 3);

    const pairMap = buildLinePairMap([del1, del2, del3, add1, add2, add3]);

    expect(pairMap.get(del1)).toBe(add1);
    expect(pairMap.get(del2)).toBe(add2);
    expect(pairMap.get(del3)).toBe(add3);
  });

  it("does not pair unequal-length adjacent runs", () => {
    const pairMap = buildLinePairMap([
      makeDelLine("old 1", 1),
      makeDelLine("old 2", 2),
      makeAddLine("new 1", 1),
      makeAddLine("new 2", 2),
      makeAddLine("new 3", 3),
    ]);

    expect(pairMap.size).toBe(0);
  });

  it("does not pair non-adjacent delete and add lines", () => {
    const del = makeDelLine("old value", 1);
    const normal = makeNormalLine("context", 2, 2);
    const add = makeAddLine("new value", 3);

    const pairMap = buildLinePairMap([del, normal, add]);

    expect(pairMap.size).toBe(0);
  });

  it("does not pair an unpaired add line", () => {
    const pairMap = buildLinePairMap([
      makeNormalLine("context", 1, 1),
      makeAddLine("new value", 2),
    ]);

    expect(pairMap.size).toBe(0);
  });

  it("does not pair across file boundaries when called per file", () => {
    const firstFile = buildLinePairMap([
      makeDelLine("old value", 1),
      makeNormalLine("context", 2, 2),
    ]);
    const secondFile = buildLinePairMap([makeAddLine("new value", 1)]);

    expect(firstFile.size).toBe(0);
    expect(secondFile.size).toBe(0);
  });
});

describe("buildIntraLineSegments", () => {
  it("marks only changed whitespace for whitespace-only edits", () => {
    expect(buildIntraLineSegments("a b", "a  b")).toEqual({
      delSegments: [
        { text: "a", changed: false },
        { text: " ", changed: true },
        { text: "b", changed: false },
      ],
      addSegments: [
        { text: "a", changed: false },
        { text: "  ", changed: true },
        { text: "b", changed: false },
      ],
    });
  });

  it("treats identical paired content as fully unchanged", () => {
    expect(buildIntraLineSegments("same text", "same text")).toEqual({
      delSegments: [{ text: "same text", changed: false }],
      addSegments: [{ text: "same text", changed: false }],
    });
  });

  it("handles empty content without throwing", () => {
    expect(buildIntraLineSegments("", "new")).toEqual({
      delSegments: [],
      addSegments: [{ text: "new", changed: true }],
    });

    expect(buildIntraLineSegments("old", "")).toEqual({
      delSegments: [{ text: "old", changed: true }],
      addSegments: [],
    });
  });

  it("keeps word highlighting for a small edit in a long line", () => {
    const rest = "=".repeat(12_000);

    expect(buildIntraLineSegments(`a${rest}`, `b${rest}`)).toEqual({
      delSegments: [
        { text: "a", changed: true },
        { text: rest, changed: false },
      ],
      addSegments: [
        { text: "b", changed: true },
        { text: rest, changed: false },
      ],
    });
  });

  it("marks both lines fully changed when too many words differ to highlight", () => {
    const words = Array.from({ length: 400 }, (_, i) => `w${i}`);
    const delText = words.join(" ");
    const addText = words.map((w, i) => (i % 2 ? w : `${w}x`)).join(" ");

    expect(buildIntraLineSegments(delText, addText)).toEqual({
      delSegments: [{ text: delText, changed: true }],
      addSegments: [{ text: addText, changed: true }],
    });
    expect(buildIntraLineSegments("", addText)).toEqual({
      delSegments: [],
      addSegments: [{ text: addText, changed: true }],
    });
  });

  it("does not stall on long lines with no word in common", () => {
    const delText = "=".repeat(12_000);
    const addText = ".".repeat(12_000);
    const started = performance.now();
    expect(buildIntraLineSegments(delText, addText)).toEqual({
      delSegments: [{ text: delText, changed: true }],
      addSegments: [{ text: addText, changed: true }],
    });
    expect(performance.now() - started).toBeLessThan(1_000);
  });
});

describe("parsePatch", () => {
  it("parses a unified diff string", () => {
    const files = parsePatch(SAMPLE_PATCH);
    expect(files).toHaveLength(1);
    const file = files[0]!;
    expect(file.oldName).toBe("hello.txt");
    expect(file.newName).toBe("hello.txt");
    expect(file.additions).toBe(2);
    expect(file.deletions).toBe(1);

    const types = file.lines.map((l) => l.type);
    expect(types).toContain("add");
    expect(types).toContain("del");
    expect(types).toContain("normal");
  });

  it("strips CRLF line endings from parsed patch lines", () => {
    const patch = `diff --git a/x.txt b/x.txt
--- a/x.txt
+++ b/x.txt
@@ -1,2 +1,2 @@
 a\r
-b\r
+c\r
`;

    expect(parsePatch(patch)).toEqual([
      {
        oldName: "x.txt",
        newName: "x.txt",
        additions: 1,
        deletions: 1,
        lines: [
          {
            type: "normal",
            content: "a",
            oldLineNumber: 1,
            newLineNumber: 1,
            hunkIndex: 0,
          },
          {
            type: "del",
            content: "b",
            oldLineNumber: 2,
            hunkIndex: 0,
          },
          {
            type: "add",
            content: "c",
            newLineNumber: 2,
            hunkIndex: 0,
          },
        ],
      },
    ]);
  });

  it("ignores no-newline markers in unified diff patches", () => {
    const patch = `diff --git a/a.txt b/a.txt
--- a/a.txt
+++ b/a.txt
@@ -1 +1 @@
-old
\\ No newline at end of file
+new
\\ No newline at end of file
`;

    expect(parsePatch(patch)).toEqual([
      {
        oldName: "a.txt",
        newName: "a.txt",
        additions: 1,
        deletions: 1,
        lines: [
          {
            type: "del",
            content: "old",
            oldLineNumber: 1,
            hunkIndex: 0,
          },
          {
            type: "add",
            content: "new",
            newLineNumber: 1,
            hunkIndex: 0,
          },
        ],
      },
    ]);
  });

  it("assigns a per-file hunkIndex that increments across chunks", () => {
    const file = parsePatch(MULTI_HUNK_PATCH)[0]!;
    expect(file.lines.map((l) => l.hunkIndex)).toEqual([
      0, 0, 0, 0, 1, 1, 1, 1,
    ]);
  });
});

describe("computeDiff", () => {
  it("diffs two strings", () => {
    const result = computeDiff("alpha\nbeta\n", "alpha\ngamma\n");
    expect(result.additions).toBeGreaterThan(0);
    expect(result.deletions).toBeGreaterThan(0);
    const types = result.lines.map((l) => l.type);
    expect(types).toContain("add");
    expect(types).toContain("del");
    expect(types).toContain("normal");
  });

  it("preserves blank-line additions and deletions", () => {
    expect(computeDiff("a\n", "a\n\n")).toEqual({
      additions: 1,
      deletions: 0,
      lines: [
        {
          type: "normal",
          content: "a",
          oldLineNumber: 1,
          newLineNumber: 1,
        },
        {
          type: "add",
          content: "",
          newLineNumber: 2,
          hunkIndex: 0,
        },
      ],
    });

    expect(computeDiff("a\n\n", "a\n")).toEqual({
      additions: 0,
      deletions: 1,
      lines: [
        {
          type: "normal",
          content: "a",
          oldLineNumber: 1,
          newLineNumber: 1,
        },
        {
          type: "del",
          content: "",
          oldLineNumber: 2,
          hunkIndex: 0,
        },
      ],
    });
  });

  it("strips CRLF line endings from computed diffs", () => {
    expect(computeDiff("a\r\nb\r\n", "a\r\nc\r\n")).toEqual({
      additions: 1,
      deletions: 1,
      lines: [
        {
          type: "normal",
          content: "a",
          oldLineNumber: 1,
          newLineNumber: 1,
        },
        {
          type: "del",
          content: "b",
          oldLineNumber: 2,
          hunkIndex: 0,
        },
        {
          type: "add",
          content: "c",
          newLineNumber: 2,
          hunkIndex: 0,
        },
      ],
    });
  });

  it("groups change regions separated by context into distinct hunks", () => {
    const { lines } = computeDiff("a\nb\nc\nd\ne\n", "A\nb\nc\nd\nE\n");
    const changeHunks = lines
      .filter((l) => l.type !== "normal")
      .map((l) => l.hunkIndex);
    expect(changeHunks).toEqual([0, 0, 1, 1]);

    const hunkCount = Math.max(-1, ...lines.map((l) => l.hunkIndex ?? -1)) + 1;
    expect(hunkCount).toBe(2);
  });

  it("leaves context before the first change unindexed", () => {
    const { lines } = computeDiff("a\nb\n", "a\nB\n");
    expect(lines[0]).toMatchObject({ type: "normal", content: "a" });
    expect(lines[0]!.hunkIndex).toBeUndefined();
  });

  it("assigns no hunkIndex when there are no changes", () => {
    const { lines } = computeDiff("a\nb\n", "a\nb\n");
    expect(lines).toEqual([
      makeNormalLine("a", 1, 1),
      makeNormalLine("b", 2, 2),
    ]);
  });

  it("shows the files as one replacement when the line diff runs out of time", () => {
    let time = 0;
    const now = vi.spyOn(Date, "now").mockImplementation(() => {
      time += 1_000;
      return time;
    });

    const result = computeDiff("a\nkeep\nb\n", "c\nkeep\nd\n");
    const created = computeDiff("", "c\n");
    now.mockRestore();

    expect(result).toEqual({
      additions: 3,
      deletions: 3,
      lines: [
        { type: "del", content: "a", oldLineNumber: 1, hunkIndex: 0 },
        { type: "del", content: "keep", oldLineNumber: 2, hunkIndex: 0 },
        { type: "del", content: "b", oldLineNumber: 3, hunkIndex: 0 },
        { type: "add", content: "c", newLineNumber: 1, hunkIndex: 0 },
        { type: "add", content: "keep", newLineNumber: 2, hunkIndex: 0 },
        { type: "add", content: "d", newLineNumber: 3, hunkIndex: 0 },
      ],
    });
    expect(created.lines).toEqual([
      { type: "add", content: "c", newLineNumber: 1, hunkIndex: 0 },
    ]);
  });
});

describe("foldContext", () => {
  it("folds unchanged regions beyond contextLines", () => {
    const lines = [
      ...Array.from({ length: 10 }, (_, i) => ({
        type: "normal" as const,
        content: `line ${i}`,
        oldLineNumber: i + 1,
        newLineNumber: i + 1,
      })),
      { type: "add" as const, content: "new line", newLineNumber: 11 },
      ...Array.from({ length: 10 }, (_, i) => ({
        type: "normal" as const,
        content: `line ${i + 11}`,
        oldLineNumber: i + 11,
        newLineNumber: i + 12,
      })),
    ];

    const result = foldContext(lines, 2);
    const folds = result.filter((l) => l.type === "fold");
    expect(folds.length).toBeGreaterThan(0);
    const totalHidden = folds.reduce(
      (sum, f) => sum + (f.type === "fold" ? f.hiddenCount : 0),
      0,
    );
    expect(totalHidden).toBe(16);
  });
});

describe("DiffView", () => {
  it("removes terminal controls from patch names and lines", async () => {
    const patch = `diff --git a/safe\x1b]8;;https://wrong.example\x07.txt b/safe\x1b]8;;\x07.txt
--- a/safe\x1b]8;;https://wrong.example\x07.txt
+++ b/safe\x1b]8;;\x07.txt
@@ -1 +1 @@
-old
+safe\x1b]8;;https://wrong.example\x07line\x1b]8;;\x07
`;
    const frame = await renderFrame(<DiffView patch={patch} />);

    expect(frame).toContain("safe.txt");
    expect(frame).toContain("safeline");
    expect(frame).not.toContain("\x1b]8");
  });

  it("counts changes that differ only in terminal controls", async () => {
    const frame = await renderFrame(
      <DiffView
        oldFile={{ content: "a\r\nx\x1b[31my\n", name: "f.txt" }}
        newFile={{ content: "a\nx\x1b[32my\n", name: "f.txt" }}
      />,
    );

    expect(frame).toContain("+2");
    expect(frame).toContain("-2");
    expect(frame).toContain("+ xy");
    expect(frame).not.toContain("\x1b[3");
  });

  it("supports composing primitives from prepared files", async () => {
    const frame = await renderFrame(
      <DiffRoot
        files={[
          {
            oldName: "before.txt",
            newName: "after.txt",
            additions: 1,
            deletions: 1,
            lines: [
              {
                type: "del",
                content: "before",
                oldLineNumber: 1,
              },
              {
                type: "add",
                content: "after",
                newLineNumber: 1,
              },
            ],
          },
        ]}
      >
        <DiffHeader />
        <DiffContent />
      </DiffRoot>,
    );

    expect(frame).toContain("before.txt");
    expect(frame).toContain("after.txt");
    expect(frame).toContain("+1");
    expect(frame).toContain("-1");
  });

  it("renders a basic patch", async () => {
    const frame = await renderFrame(<DiffView patch={SAMPLE_PATCH} />);
    expect(frame).toContain("hello.txt");
    expect(frame).toContain("+");
    expect(frame).toContain("-");
  });

  it("renders the empty state when a no-newline marker directly follows a hunk header", async () => {
    const frame = await renderFrame(
      <DiffView patch={"@@ -1 +1 @@\n\\ No newline at end of file\n"} />,
    );

    expect(frame).toBe("No diff content");
  });

  it("renders from oldFile/newFile", async () => {
    const frame = await renderFrame(
      <DiffView
        oldFile={{ content: "hello\nworld\n", name: "test.txt" }}
        newFile={{ content: "hello\nearth\n", name: "test.txt" }}
      />,
    );
    expect(frame).toContain("test.txt");
    expect(frame).toContain("+");
    expect(frame).toContain("-");
  });

  it("renders paired replacements with visible text preserved", async () => {
    const frame = await renderFrame(
      <DiffView
        oldFile={{ content: "const value = oldName;\n", name: "demo.ts" }}
        newFile={{ content: "const value = newName;\n", name: "demo.ts" }}
      />,
    );

    expect(frame).toContain("- const value = oldName;");
    expect(frame).toContain("+ const value = newName;");
  });

  it("falls back to line-level rendering for unpaired runs", async () => {
    const frame = await renderFrame(
      <DiffView
        patch={`diff --git a/demo.ts b/demo.ts
--- a/demo.ts
+++ b/demo.ts
@@ -1,2 +1,3 @@
-old one
-old two
+new one
+new two
+new three
`}
      />,
    );

    expect(frame).toContain("- old one");
    expect(frame).toContain("- old two");
    expect(frame).toContain("+ new one");
    expect(frame).toContain("+ new two");
    expect(frame).toContain("+ new three");
  });

  it("hides line numbers when showLineNumbers=false", async () => {
    const withNumbers = await renderFrame(<DiffView patch={SAMPLE_PATCH} />);
    const withoutNumbers = await renderFrame(
      <DiffView patch={SAMPLE_PATCH} showLineNumbers={false} />,
    );
    expect(withNumbers.length).toBeGreaterThan(withoutNumbers.length);
  });

  it("truncates with maxLines", async () => {
    const manyLines = Array.from({ length: 50 }, (_, i) => `+line${i}`).join(
      "\n",
    );
    const patch = `diff --git a/big.txt b/big.txt
--- a/big.txt
+++ b/big.txt
@@ -0,0 +1,50 @@
${manyLines}
`;
    const frame = await renderFrame(<DiffView patch={patch} maxLines={5} />);
    expect(frame).toContain("more lines");
  });

  it("folds context lines", async () => {
    const normalBefore = Array.from({ length: 10 }, (_, i) => ` line${i}`).join(
      "\n",
    );
    const normalAfter = Array.from({ length: 10 }, (_, i) => ` after${i}`).join(
      "\n",
    );
    const patch = `diff --git a/ctx.txt b/ctx.txt
--- a/ctx.txt
+++ b/ctx.txt
@@ -1,21 +1,22 @@
${normalBefore}
-old value
+new value
${normalAfter}
`;
    const frame = await renderFrame(
      <DiffView patch={patch} contextLines={2} />,
    );
    expect(frame).toContain("lines hidden");
    expect(frame).toContain("- old value");
    expect(frame).toContain("+ new value");
  });

  it("renders multi-file patches", async () => {
    const patch = `diff --git a/a.txt b/a.txt
--- a/a.txt
+++ b/a.txt
@@ -1 +1 @@
-old a
+new a
diff --git a/b.txt b/b.txt
--- a/b.txt
+++ b/b.txt
@@ -1 +1 @@
-old b
+new b
`;
    const frame = await renderFrame(<DiffView patch={patch} />);
    expect(frame).toContain("a.txt");
    expect(frame).toContain("b.txt");
  });
});
