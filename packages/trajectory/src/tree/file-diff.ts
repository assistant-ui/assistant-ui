import type { Action } from "../types.ts";
import { argOf, outputOf, str } from "./action.ts";
import { FILE_PATH_ARGUMENTS } from "./document.ts";
import { languageOf as fileLanguageOf } from "./heredoc.ts";
import { codeOf } from "./markdown.ts";
import {
  DIFF_COLLAPSE_AT,
  DIFF_PREVIEW_LINES,
  type Hunk,
  type ToolKind,
} from "./nodes.ts";
import { diffLines, diffLinesOf, KIND_MARK, type DiffLine } from "./shell.ts";

interface Edit {
  old: string;
  new: string;
}

export function editsOf(action: Action): Edit[] {
  const args = action.arguments ?? {};
  const edits = args["edits"] ?? args["Edits"];
  const list = Array.isArray(edits) ? edits : [args];
  return list.flatMap((edit) => {
    if (typeof edit !== "object" || edit === null) return [];
    const record = edit as Record<string, unknown>;
    const before =
      str(record["old_string"]) ??
      str(record["oldString"]) ??
      str(record["old_str"]) ??
      str(record["Target"]);
    const after =
      str(record["new_string"]) ??
      str(record["newString"]) ??
      str(record["new_str"]) ??
      str(record["Replacement"]);
    return before === undefined && after === undefined
      ? []
      : [{ old: before ?? "", new: after ?? "" }];
  });
}

function patchTextOf(action: Action): string | undefined {
  const args = action.arguments ?? {};
  return (
    action.canonical?.file_write?.diff ??
    str(args["patch"]) ??
    str(args["patchText"]) ??
    (action.name?.toLowerCase() === "apply_patch"
      ? str(args["input"])
      : undefined)
  );
}

export function diffOf(action: Action): string | undefined {
  const recorded = patchTextOf(action);
  if (recorded) return recorded;
  const edits = editsOf(action);
  if (edits.length === 0) return undefined;
  let diff = "";
  for (const edit of edits) {
    if (diff) diff += diff.endsWith("\n") ? "@@\n" : "\n@@\n";
    // A final newline both texts have ends the diff; one only one has is an empty last line of its own.
    const both = edit.old.endsWith("\n") && edit.new.endsWith("\n");
    const own = (text: string) => (text.endsWith("\n") ? `${text}\n` : text);
    diff += (
      both
        ? diffLinesOf(edit.old, edit.new)
        : diffLinesOf(own(edit.old), own(edit.new))
    )
      .map((line) =>
        line.kind === "add"
          ? `+${line.text}`
          : line.kind === "del"
            ? `-${line.text}`
            : ` ${line.text}`,
      )
      .join("\n");
    if (both) diff += "\n";
  }
  return diff;
}

const FILE_DIFF_HEADER = /^(?:diff --git |index |--- |\+\+\+ )/;
const PATCH_MARKER =
  /^\*\*\* (?:Begin Patch|End Patch|Update File:|Add File:|Delete File:|Move to:)/;

/** Parses a unified diff or `apply_patch` body into hunks of diff lines. */
function parseUnifiedDiff(diff: string): DiffLine[][] {
  const hunks: DiffLine[][] = [];
  let current: DiffLine[] = [];
  let inHunk = false;
  const flush = () => {
    if (current.length > 0) {
      hunks.push(current);
      current = [];
    }
  };
  // A unified diff's hunk ends after the lines its `@@ -a,b +c,d @@` counts, so a later file's `---`/`+++`
  // header reads as a header; an `apply_patch` `@@` has no counts and its hunk runs to the next marker.
  let left: { old: number; new: number } | undefined;
  for (const line of diff.replace(/\n$/, "").split("\n")) {
    if (line.startsWith("\\ No newline")) continue;
    if (PATCH_MARKER.test(line)) {
      flush();
      inHunk = false;
      continue;
    }
    if (line.startsWith("diff ")) {
      flush();
      inHunk = false;
      continue;
    }
    if (line.startsWith("@@")) {
      flush();
      inHunk = true;
      const counts = /^@@ -\d+(?:,(\d+))? \+\d+(?:,(\d+))? @@/.exec(line);
      left = counts
        ? { old: Number(counts[1] ?? 1), new: Number(counts[2] ?? 1) }
        : undefined;
      continue;
    }
    if (!inHunk && FILE_DIFF_HEADER.test(line)) continue;
    if (line.startsWith("+")) {
      inHunk = true;
      current.push({ kind: "add", text: line.slice(1) });
    } else if (line.startsWith("-")) {
      inHunk = true;
      current.push({ kind: "del", text: line.slice(1) });
    } else if (line.startsWith(" ")) {
      inHunk = true;
      current.push({ kind: "context", text: line.slice(1) });
    } else if (line === "" && current.length > 0) {
      current.push({ kind: "context", text: "" });
    } else {
      continue;
    }
    if (left) {
      const kind = current[current.length - 1]!.kind;
      if (kind !== "add") left.old--;
      if (kind !== "del") left.new--;
      if (left.old <= 0 && left.new <= 0) {
        inHunk = false;
        left = undefined;
      }
    }
  }
  flush();
  return hunks;
}

/** Trims long unchanged runs inside an edit diff to `radius` lines around each change. */
function trimDiffContext(lines: DiffLine[], radius = 3): DiffLine[][] {
  if (lines.length === 0) return [];
  const changed = lines.map((line) => line.kind !== "context");
  if (!changed.some(Boolean)) return [];
  const keep = new Array<boolean>(lines.length).fill(false);
  for (let i = 0; i < lines.length; i++) {
    if (!changed[i]) continue;
    for (
      let j = Math.max(0, i - radius);
      j <= Math.min(lines.length - 1, i + radius);
      j++
    ) {
      keep[j] = true;
    }
  }
  for (let i = 1; i < lines.length - 1; i++) {
    if (!keep[i] && keep[i - 1] && keep[i + 1]) keep[i] = true;
  }
  const hunks: DiffLine[][] = [];
  let current: DiffLine[] = [];
  for (let i = 0; i < lines.length; i++) {
    if (keep[i]) {
      current.push(lines[i]!);
    } else if (current.length > 0) {
      hunks.push(current);
      current = [];
    }
  }
  if (current.length > 0) hunks.push(current);
  return hunks;
}

export function changeOf(action: Action): { added: number; deleted: number } {
  const write = action.canonical?.file_write;
  if (write?.lines_added !== undefined || write?.lines_deleted !== undefined) {
    return { added: write.lines_added ?? 0, deleted: write.lines_deleted ?? 0 };
  }
  const edits = editsOf(action);
  if (edits.length > 0) {
    return edits.reduce(
      (sum, edit) => {
        for (const line of diffLinesOf(edit.old, edit.new)) {
          if (line.kind === "add") sum.added++;
          else if (line.kind === "del") sum.deleted++;
        }
        return sum;
      },
      { added: 0, deleted: 0 },
    );
  }
  const patch = patchTextOf(action);
  if (!patch) return { added: 0, deleted: 0 };
  let added = 0;
  let deleted = 0;
  for (const hunk of parseUnifiedDiff(patch)) {
    for (const line of hunk) {
      if (line.kind === "add") added++;
      else if (line.kind === "del") deleted++;
    }
  }
  return { added, deleted };
}

function inlineDiffHunksOf(action: Action, kind: ToolKind): DiffLine[][] {
  if (kind === "edit") {
    const edits = editsOf(action);
    if (edits.length > 0) {
      return edits.flatMap((edit) =>
        trimDiffContext(diffLinesOf(edit.old, edit.new)),
      );
    }
    const raw = patchTextOf(action);
    return raw ? parseUnifiedDiff(raw) : [];
  }
  if (kind === "write") {
    const recorded = action.canonical?.file_write?.diff;
    if (recorded) return parseUnifiedDiff(recorded);
    const content = argOf(action, "content", "Content");
    if (!content) return [];
    const op = action.canonical?.file_write?.operation;
    const isNew =
      op === "create" ||
      (op === undefined && /\bcreated\b/i.test(outputOf(action)));
    return isNew
      ? [diffLinesOf("", content)]
      : [
          content
            .replace(/\n$/, "")
            .split("\n")
            .map((text): DiffLine => ({ kind: "context", text })),
        ];
  }
  return [];
}

/** The files an `apply_patch` body names, in order. */
export const patchPathsOf = (action: Action) =>
  [
    ...(patchTextOf(action) ?? "").matchAll(
      /^\*\*\* (?:Update|Add|Delete) File: (.+)$/gm,
    ),
  ].map((match) => match[1]!);

export function filePathOf(action: Action): string | undefined {
  return (
    action.canonical?.file_write?.path ??
    action.canonical?.file_read?.path ??
    argOf(action, ...FILE_PATH_ARGUMENTS, "absolute_path", "Path") ??
    (patchPathsOf(action).length === 1 ? patchPathsOf(action)[0] : undefined)
  );
}

/** The hunks of an edit's or a written file's change, as drawn under its row. */
export function hunksOf(
  action: Action,
  kind: ToolKind,
  cwd: string | undefined,
): Hunk[] {
  const hunks = inlineDiffHunksOf(action, kind);
  const lang = fileLanguageOf(filePathOf(action), cwd);
  const total = hunks.reduce((n, hunk) => n + hunk.length, 0);
  let before = 0;
  return hunks.map((lines): Hunk => {
    // The hunk a long diff's preview cuts: its first lines' guides, read from those lines alone.
    const cut = DIFF_PREVIEW_LINES - before;
    before += lines.length;
    return {
      code: codeOf(lines.map((line) => line.text).join("\n"), lang),
      kinds: lines.map((line) => KIND_MARK[line.kind]).join(""),
      lines: diffLines(lines, 2),
      ...(total > DIFF_COLLAPSE_AT &&
        cut > 0 &&
        cut < lines.length && {
          preview: diffLines(lines.slice(0, cut), 2),
        }),
    };
  });
}
