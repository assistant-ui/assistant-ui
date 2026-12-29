import { fold, type Part } from "cmdfold";
import type { BakeoffCommand } from "../convert/bakeoff.ts";
import type { SafeNode } from "../safe-hast.ts";
import {
  attachBefore,
  codeGuidesOf,
  commonIndent,
  indentOf,
  piecesOf,
  writtenText,
  type Piece as RawPiece,
} from "./heredoc.ts";
import { codeOf } from "./markdown.ts";
import type { Code, Line, Piece, Shell, Terminal } from "./nodes.ts";
import { roleOfAll, statementsOf, statementState } from "./statements.ts";

export interface DiffLine {
  kind: "context" | "add" | "del";
  text: string;
}

export const KIND_MARK = { context: " ", add: "+", del: "-" } as const;

/** Line-level LCS diff of two texts. */
export function diffLinesOf(before: string, after: string): DiffLine[] {
  const a = before === "" ? [] : before.replace(/\n$/, "").split("\n");
  const b = after === "" ? [] : after.replace(/\n$/, "").split("\n");
  const m = a.length;
  const n = b.length;
  if (m * n > 250_000) {
    return [
      ...a.map((text): DiffLine => ({ kind: "del", text })),
      ...b.map((text): DiffLine => ({ kind: "add", text })),
    ];
  }
  const dp: number[][] = Array.from({ length: m + 1 }, () =>
    new Array<number>(n + 1).fill(0),
  );
  for (let i = m - 1; i >= 0; i--) {
    for (let j = n - 1; j >= 0; j--) {
      dp[i]![j] =
        a[i] === b[j]
          ? dp[i + 1]![j + 1]! + 1
          : Math.max(dp[i + 1]![j]!, dp[i]![j + 1]!);
    }
  }
  const out: DiffLine[] = [];
  let i = 0;
  let j = 0;
  while (i < m && j < n) {
    if (a[i] === b[j]) {
      out.push({ kind: "context", text: a[i]! });
      i++;
      j++;
    } else if (dp[i + 1]![j]! >= dp[i]![j + 1]!) {
      out.push({ kind: "del", text: a[i]! });
      i++;
    } else {
      out.push({ kind: "add", text: b[j]! });
      j++;
    }
  }
  while (i < m) out.push({ kind: "del", text: a[i++]! });
  while (j < n) out.push({ kind: "add", text: b[j++]! });
  return out;
}

/**
 * One line's indent guide at `column`. `wraps`: the guide of the run nested
 * under this line, drawn beside its soft-wrapped rows only, so a pipeline's
 * line runs unbroken from its first command's wrapped rows through its last
 * command.
 */
interface Guide {
  column: number;
  wraps?: true;
}

/**
 * VS Code's indent guides over a whole command: at each indent column (every
 * 2), a line through each run of lines nested deeper than it, the blank lines
 * inside a run included.
 */
function guidesOf(pieces: RawPiece[], total: number): Guide[][] {
  const indents: (number | undefined)[] = Array.from({ length: total });
  for (const piece of pieces) {
    piece.text.split("\n").forEach((line, i) => {
      // A heredoc's or inline script's body, and the line that closes it, belong to their command: its guides run
      // through them, and none start from their own indentation (the body draws its own).
      if (piece.body || piece.under !== undefined)
        indents[piece.from + i] = piece.under ?? 0;
      else if (line.trim() !== "")
        indents[piece.from + i] = piece.shift + indentOf(line);
    });
  }
  const guides: Guide[][] = indents.map(() => []);
  const deepest = Math.max(0, ...indents.map((indent) => indent ?? 0));
  for (let column = 0; column < deepest; column += 2) {
    let start = -1;
    let end = -1;
    const flush = () => {
      for (let i = start; start >= 0 && i <= end; i++) {
        guides[i]!.push({ column });
      }
      let head = start - 1;
      while (head >= 0 && indents[head] === undefined) head--;
      if (start >= 0 && head >= 0 && indents[head] === column) {
        guides[head]!.push({ column, wraps: true });
      }
      start = end = -1;
    };
    indents.forEach((indent, i) => {
      if (indent === undefined) return;
      if (indent > column) {
        if (start < 0) start = i;
        end = i;
      } else {
        flush();
      }
    });
    flush();
  }
  return guides;
}

const guide = (column: number, wraps?: boolean): [number, 1?] =>
  wraps ? [column, 1] : [column];

/** A diff's lines as drawn from `indent`, with the command's guides and the code's own. */
export function diffLines(
  diff: DiffLine[],
  indent: number,
  outerGuides: number[] = [],
  cut = 0,
): Line[] {
  const texts = diff.map((d) => d.text);
  const inner = codeGuidesOf(texts);
  // codeGuidesOf counts its columns from the lines' shared indentation; the cut takes that much away, or none of it.
  const shared = indent - cut + commonIndent(texts);
  return texts.map((text, i) => {
    const hang = indentOf(text) + 4;
    return [
      Math.max(0, indent + hang - cut),
      hang,
      [
        ...outerGuides.map((g) => guide(g)),
        ...(inner[i] ?? []).map((column) => guide(shared + column)),
      ],
    ];
  });
}

/** A bash piece's text, each script inline in it (`python -c '…'`) a code element of its own in the script's language. */
function bashCode(text: string, parts: readonly Part[]): Code {
  const code = codeOf(text, "bash");
  const scripts = parts
    .filter(
      (part): part is Extract<Part, { kind: "code" }> => part.kind === "code",
    )
    .sort((a, b) => a.start - b.start);
  if (!scripts.length) return code;
  const children: SafeNode[] = [];
  let at = 0;
  for (const part of scripts) {
    if (part.start < at) continue;
    if (part.start > at)
      children.push({ type: "text", value: text.slice(at, part.start) });
    children.push(codeOf(text.slice(part.start, part.end), part.language));
    at = part.end;
  }
  if (at < text.length) children.push({ type: "text", value: text.slice(at) });
  code.children = children;
  return code;
}

/** Ranges of `text` as `[gap, length]` pairs, in order, merged where they touch. */
export function rangesOf(ranges: [number, number][]): number[] | undefined {
  const sorted = ranges
    .filter(([start, end]) => end > start)
    .sort((a, b) => a[0] - b[0]);
  const merged: [number, number][] = [];
  for (const [start, end] of sorted) {
    const last = merged.at(-1);
    if (last && start <= last[1]) last[1] = Math.max(last[1], end);
    else merged.push([start, end]);
  }
  if (!merged.length) return undefined;
  const out: number[] = [];
  let end = 0;
  for (const [start, stop] of merged) {
    out.push(start - end, stop - start);
    end = stop;
  }
  return out;
}

/** What only connects in a bash piece: its plumbing, a closing word, the quotes around inline code, a heredoc's opener. */
function mutedOf(piece: RawPiece): number[] | undefined {
  const text = piece.text;
  if (piece.closes) return rangesOf([[0, text.length]]);
  const ranges: [number, number][] = [];
  const quoteAt = (at: number) => {
    if (text[at] === "'" || text[at] === '"') ranges.push([at, at + 1]);
  };
  for (const part of piece.parts ?? []) {
    if (part.kind === "plumbing") ranges.push([part.start, part.end]);
    else {
      if (part.start > 0) quoteAt(part.start - 1);
      quoteAt(part.end);
    }
  }
  if (piece.quote !== undefined) quoteAt(piece.quote);
  if (piece.opens) {
    const last = text.lastIndexOf("\n") + 1;
    for (const open of piece.opens)
      ranges.push([last + open.at, last + open.at + open.length]);
  }
  return rangesOf(ranges);
}

/** Each piece of a command as drawn: its lines' columns and guides, a body's block, a heredoc overwrite's diff. */
function pieceOf(piece: RawPiece, guides: Guide[][]): Piece {
  const outerCol = piece.body ? Math.max(0, piece.shift - 2) : 0;
  /** How far in a body's block draws its lines: its command's indentation and the block's padding. */
  const inBlock = piece.body || piece.quote ? (piece.under ?? 0) + 2 : 0;
  const count = piece.text.split("\n").length;
  const block =
    piece.body || piece.quote !== undefined
      ? { block: { at: outerCol + (piece.under ?? 0), body: !!piece.body } }
      : {};
  if (piece.before !== undefined) {
    const diff = diffLinesOf(piece.before, writtenText(piece));
    const texts = diff.map((d) => d.text);
    const cut = piece.body ? commonIndent(texts) : 0;
    const outerGuides = (guides[piece.from] ?? [])
      .filter((g) => !g.wraps)
      .map((g) => g.column - outerCol - inBlock);
    // Two columns for the diff's green and red guide, left of the body's own.
    return {
      code: codeOf(texts.join("\n"), piece.language),
      from: piece.from,
      count,
      ...block,
      kinds: diff.map((d) => KIND_MARK[d.kind]).join(""),
      lines: diffLines(diff, piece.shift - outerCol + 2, outerGuides, cut),
    };
  }
  const lines = piece.text.split("\n");
  const cut = piece.body ? commonIndent(lines) : 0;
  const inner = piece.body ? codeGuidesOf(lines) : [];
  const baseIndent = piece.body
    ? piece.shift - outerCol
    : piece.shift + (piece.quote ? 0 : (piece.under ?? 0));
  const bash = piece.language === "bash" && !piece.body;
  const muted = bash ? mutedOf(piece) : undefined;
  return {
    code: bash
      ? bashCode(piece.text, piece.parts ?? [])
      : codeOf(piece.text, piece.language),
    from: piece.from,
    count,
    ...block,
    lines: lines.map((line, i): Line => {
      const hang = indentOf(line) + 4;
      // A body's lines start `cut` columns left, into its block's padding: its common indentation, drawn away
      // but kept in the text.
      return [
        Math.max(0, baseIndent + hang - cut),
        hang,
        [
          ...(guides[piece.from + i] ?? []).map((g) =>
            guide(g.column - outerCol - inBlock, g.wraps),
          ),
          // The code's own indent guides, one at each indent step.
          ...(inner[i] ?? []).map((column) => guide(baseIndent + column)),
        ],
      ];
    }),
    ...(muted && { muted }),
  };
}

/** Longer commands are drawn as written: folding one could take seconds. */
const MAX_COMMAND = 20_000;

/** A command's text as it folds. A recorded one can be longer than the command it is for. */
const commandOf = (command: string) =>
  codeOf(
    command.length > MAX_COMMAND
      ? command
      : fold(command.replace(/\n$/, "")).text.trim(),
    "bash",
  );

/** A command as written, one piece, for one that is too long or nested too deep to fold. */
export function writtenShell(command: string, description?: string): Shell {
  return {
    command,
    ...(description !== undefined && { description }),
    role: "neutral",
    quiet: [],
    skipped: [],
    pieces: [
      {
        code: codeOf(command, "bash"),
        from: 0,
        count: command.split("\n").length,
        lines: command.split("\n").map((line): Line => {
          const hang = indentOf(line) + 4;
          return [hang, hang, []];
        }),
      },
    ],
  };
}

/** A shell call's command, folded, and its terminals: the whole run's, then each recorded statement's. */
export function shellOf(
  ...[command, run]: Parameters<typeof foldedShell>
): ReturnType<typeof foldedShell> {
  if (command.length <= MAX_COMMAND)
    try {
      return foldedShell(command, run);
    } catch (error) {
      if (!(error instanceof RangeError)) throw error;
    }
  return {
    shell: writtenShell(command, run.description),
    // It has no statements to place them at: they follow the whole run's in the order recorded.
    terminals: [terminalOf(run), ...(run.recorded ?? []).map(recordedOf)],
  };
}

const terminalOf = (run: {
  stdout?: string | undefined;
  stderr?: string | undefined;
  exit?: number | undefined;
}): Terminal => ({
  ...(run.stdout && { stdout: codeOf(run.stdout) }),
  ...(run.stderr !== undefined && { stderr: codeOf(run.stderr) }),
  ...(run.exit !== undefined && { exit: run.exit }),
});

function recordedOf(ran: BakeoffCommand): Terminal {
  const split = ran.stdout !== undefined || ran.stderr !== undefined;
  const stdout = split ? ran.stdout : ran.output;
  return {
    command: commandOf(ran.text),
    text: ran.text,
    ...(stdout !== undefined && { stdout: codeOf(stdout) }),
    ...(split && ran.stderr !== undefined && { stderr: codeOf(ran.stderr) }),
    ...(ran.exit_code !== undefined && { exit: ran.exit_code }),
    ...(ran.truncated && { truncated: true as const }),
    ...(ran.discarded && { discarded: ran.discarded }),
    ...(ran.redirects && {
      redirects: ran.redirects.map(({ before: _before, ...r }) => r),
    }),
  };
}

function foldedShell(
  command: string,
  run: {
    description?: string | undefined;
    recorded?: BakeoffCommand[] | undefined;
    stdout?: string | undefined;
    stderr?: string | undefined;
    exit?: number | undefined;
  },
): { shell: Shell; terminals: Terminal[] } {
  const { recorded } = run;
  const folded = fold(command);
  const lines = folded.text.split("\n");
  const rawPieces = piecesOf(folded.text, folded.parts);
  // An empty record (`commands: []`) says nothing of what ran: read it as no record.
  const statements = recorded?.length
    ? statementsOf(lines, rawPieces, recorded, folded.commands)
    : undefined;
  const raw = attachBefore(rawPieces, statements);
  // No record of what ran (a Claude Code trace): the statements as the command reads, a quoted multi-line
  // argument or heredoc kept in its command.
  const shapes = statements?.length
    ? statements
    : statementsOf(lines, rawPieces, [], folded.commands);
  const role = roleOfAll(shapes.map((s) => s.role));
  const readLines = new Map<number, number>();
  statements?.forEach((s, idx) => {
    if (s.ran !== "skipped" && s.role === "read") {
      for (let g = s.line; g <= s.endLine; g++) readLines.set(g, idx);
    }
  });
  // Without a record, each read statement dims, unless every one is a read and the whole row dims.
  if (!statements && role !== "read") {
    shapes.forEach((s, idx) => {
      if (s.role === "read") {
        for (let g = s.line; g <= s.endLine; g++) readLines.set(g, idx);
      }
    });
  }
  // A loop, if or group whose dimmed commands are all it runs dims its `done`, `fi` and `)` with them.
  for (const opener of folded.commands) {
    const idx = shapes.findIndex((s) => s.line === opener.line);
    if (idx < 0 || readLines.get(opener.line) !== idx) continue;
    for (const line of opener.quiet) readLines.set(line, idx);
  }
  const guides = guidesOf(raw, lines.length);
  const pieces = raw.map((piece) => pieceOf(piece, guides));
  const shell: Shell = {
    command,
    ...(run.description !== undefined && { description: run.description }),
    role,
    ...(statements && {
      statements: statements.map((s) => ({
        line: s.line,
        start: s.start,
        endLine: s.endLine,
        end: s.end,
        state: statementState(s),
        ...(s.ran !== "skipped" &&
          s.ran.exit_code === undefined && { noExit: true as const }),
      })),
    }),
    quiet: [...readLines],
    skipped:
      statements?.filter((s) => s.ran === "skipped").map((s) => s.line) ?? [],
    pieces,
  };
  const whole = commandOf(command);
  const wholeText = (whole.children[0] as { value: string }).value;
  // The command as it folds is its pieces' text, unless a heredoc overwrite draws a diff: then sent apart.
  const same =
    wholeText === raw.map((piece) => piece.text).join("\n") &&
    pieces.every((piece) => piece.kinds === undefined);
  const terminals: Terminal[] = [
    {
      ...(!same && { command: whole }),
      ...terminalOf(run),
    },
    ...(statements ?? []).map((s): Terminal => {
      if (s.ran === "skipped") return { command: codeOf("", "bash") };
      return {
        ...recordedOf(s.ran),
        ...(s.pipedTo !== undefined && { pipedTo: s.pipedTo }),
      };
    }),
  ];
  return { shell, terminals };
}
