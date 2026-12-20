import { fold, type Part } from "cmdfold";
/** `<<EOF`, `<<-EOF`, `<<'EOF'`, `<<"EOF"` or `<<\EOF`, not a `<<<` here-string. */
const HEREDOC =
  /(?<!<)<<(?!<)(-?)[ \t]*(?:'([^'\n]*)'|"([^"\n]*)"|(\\?)([^\s;&|()<>'"\\]+))/g;
/** What ends a command on a line: `;`, `&&`, `||`, `|`, `|&` or `&`, not `>&` or `&>`. */
const SEPARATOR = /;|&&|\|\||\|&?|(?<![<>])&(?!>)/g;
/** What a scanner is inside: a command (the line's own, or a `$( )`), a quote, or `(( ))` arithmetic. */
type Context =
  | { kind: "command"; depth: number }
  | { kind: "'" | "$'" | '"' }
  | { kind: "arithmetic"; depth: number };

/**
 * Where a `<<` can open a heredoc, line after line: in a command, its own or
 * a `$( )` (in double quotes too, `"$(cat <<'EOF' …)"`), never in quotes, a
 * `#` comment or `(( ))` arithmetic (`$((1<<2))`, `(( x << 1 ))`). What it's
 * inside carries across lines (a quote or arithmetic continued on the next);
 * heredoc bodies are left out, as bash reads those apart.
 */
function heredocScanner() {
  const stack: Context[] = [{ kind: "command", depth: 0 }];
  return (line: string): boolean[] => {
    const open: boolean[] = [];
    for (let i = 0; i < line.length; i++) {
      const top = stack[stack.length - 1]!;
      open[i] = top.kind === "command";
      const c = line[i]!;
      if (top.kind === "'") {
        if (c === "'") stack.pop();
        continue;
      }
      if (c === "\\" && top.kind !== "arithmetic") {
        open[++i] = false;
        continue;
      }
      if (top.kind === "$'") {
        if (c === "'") stack.pop();
        continue;
      }
      if (top.kind === "arithmetic") {
        if (c === "(") top.depth++;
        else if (c === ")" && --top.depth === 0) stack.pop();
        continue;
      }
      // A command, or double quotes: both expand `$(( ))` and `$( )`.
      if (
        line.startsWith("$((", i) ||
        (top.kind === "command" && line.startsWith("((", i))
      ) {
        const at = line.startsWith("$", i) ? i + 1 : i;
        for (; i <= at + 1; i++) open[i] = false;
        i--;
        stack.push({ kind: "arithmetic", depth: 2 });
        continue;
      }
      if (line.startsWith("$(", i)) {
        open[++i] = false;
        stack.push({ kind: "command", depth: 1 });
        continue;
      }
      if (top.kind !== "command") {
        if (c === '"') stack.pop();
        continue;
      }
      // A command.
      if (c === "#" && (i === 0 || /[\s;&|()]/.test(line[i - 1]!))) {
        for (; i < line.length; i++) open[i] = false;
        break;
      }
      if (c === "'" || c === '"') stack.push({ kind: c });
      else if (c === "$" && line[i + 1] === "'") {
        open[++i] = false;
        stack.push({ kind: "$'" });
      } else if (c === "(") top.depth++;
      else if (
        c === ")" &&
        top.depth > 0 &&
        --top.depth === 0 &&
        stack.length > 1
      )
        stack.pop();
    }
    return open;
  };
}

/** How many spaces a line starts with. */
export const indentOf = (line: string) => /^ */.exec(line)![0].length;

/** The spaces every non-blank line starts with. */
export function commonIndent(lines: readonly string[]): number {
  const indents = lines.filter((line) => line.trim()).map(indentOf);
  return indents.length ? Math.min(...indents) : 0;
}

/** The columns a tab steps to, as a `<pre>` draws it (CSS `tab-size`'s default). */
export const TAB_SIZE = 8;

/** How many columns a line's leading spaces and tabs take. */
export function widthOf(line: string): number {
  let width = 0;
  for (const c of line) {
    if (c === " ") width++;
    else if (c === "\t") width += TAB_SIZE - (width % TAB_SIZE);
    else break;
  }
  return width;
}

/**
 * A code body's indent guides, as VS Code draws them: for each line, the
 * columns (counted from the indentation every line shares, commonIndent's)
 * of each indent step it sits in. The step is the body's own: a tab, else 4
 * or 2 spaces when every line's indentation is a multiple of it, else its
 * smallest indentation. A blank line takes the shallower of the lines around
 * it, so a guide runs through it. A one-line body has none.
 */
export function codeGuidesOf(lines: readonly string[]): number[][] {
  const none = lines.map((): number[] => []);
  if (lines.length < 2) return none;
  const cut = commonIndent(lines);
  const depths = lines.map((line) =>
    line.trim() ? Math.max(0, widthOf(line) - cut) : undefined,
  );
  const stepped = depths.filter((d): d is number => d !== undefined && d > 0);
  if (!stepped.length) return none;
  const step = lines.some((line) => line.startsWith("\t"))
    ? TAB_SIZE
    : stepped.every((d) => d % 4 === 0)
      ? 4
      : stepped.every((d) => d % 2 === 0)
        ? 2
        : Math.min(...stepped);
  const near = (i: number, by: number) => {
    for (let j = i + by; j >= 0 && j < depths.length; j += by)
      if (depths[j] !== undefined) return depths[j]!;
    return 0;
  };
  return depths.map((depth, i) => {
    const d = depth ?? Math.min(near(i, -1), near(i, 1));
    const columns: number[] = [];
    for (let column = 0; column < d; column += step) columns.push(column);
    return columns;
  });
}

/** A line with what its quotes hold replaced by spaces, columns kept. */
export function blankQuotes(line: string): string {
  let out = "";
  let quote = "";
  for (let i = 0; i < line.length; i++) {
    const c = line[i]!;
    if (quote) {
      if (c === "\\" && quote === '"') {
        out += "  ";
        i++;
        continue;
      }
      if (c === quote) quote = "";
      out += c === quote || !quote ? c : " ";
      continue;
    }
    if (c === "\\") {
      out += c + (line[i + 1] ?? "");
      i++;
      continue;
    }
    if (c === "'" || c === '"') quote = c;
    out += c;
  }
  return out;
}

const TARGET = /(?:>>?|\btee\s+(?:-a\s+)?)\s*(['"]?)([^\s'";&|<>]+)\1/y;
/** Where a redirection to a file starts: `>`, `>>` or `tee`, found in the quote-blanked text. */
const WRITE = />>?|\btee\s+(?:-a\s+)?/g;

/** The file a redirection between `from` and `to` writes, read from the line where the blanked text finds the operator. */
function targetIn(
  line: string,
  unquoted: string,
  from: number,
  to: number,
): string | undefined {
  for (const m of unquoted.slice(from, to).matchAll(WRITE)) {
    TARGET.lastIndex = from + m.index;
    const target = TARGET.exec(line)?.[2];
    if (target) return target;
  }
  return undefined;
}

/** Where the command from `i` ends: its next separator, a pipe into `tee` passed over. */
function commandEnd(unquoted: string, i: number): number {
  // Its own regex: SEPARATOR's lastIndex is shared with every other scan.
  const separator = new RegExp(SEPARATOR.source, "g");
  separator.lastIndex = i;
  for (let m = separator.exec(unquoted); m; m = separator.exec(unquoted)) {
    if (
      m[0].startsWith("|") &&
      /^\s*tee\b/.test(unquoted.slice(m.index + m[0].length))
    )
      continue;
    return m.index;
  }
  return unquoted.length;
}

/**
 * A piece of a folded command, highlighted on its own: bash, or a heredoc's
 * body in the language of the file it writes. All pieces share one grid of
 * columns; `shift` moves a piece right by that many.
 */
export interface Piece {
  text: string;
  language: string;
  shift: number;
  body?: true;
  target?: string;
  openLine?: number;
  quoted?: boolean;
  stripTabs?: boolean;
  before?: string;
  /** Where each `<<'EOF'` sits on the piece's last line. */
  opens?: { at: number; length: number }[];
  /** The line that closes a heredoc, the word alone. */
  closes?: true;
  /** Its first line's index in the folded command. */
  from: number;
  /** A bash piece's plumbing and inline code, by offsets into `text`. */
  parts?: Part[];
  /**
   * A heredoc's body or closing word, or an inline script's body or the line
   * its quote closes on: the indentation of the command that opens it.
   */
  under?: number;
  /**
   * The line an inline script's quote closes on: where its quote is. With
   * code before the quote, the line is drawn in its body's block.
   */
  quote?: number;
}

const LANGUAGES: Record<string, string> = {
  ts: "typescript",
  mts: "typescript",
  cts: "typescript",
  tsx: "tsx",
  js: "javascript",
  mjs: "javascript",
  cjs: "javascript",
  jsx: "jsx",
  json: "json",
  jsonc: "jsonc",
  md: "markdown",
  mdx: "mdx",
  css: "css",
  scss: "scss",
  html: "html",
  vue: "vue",
  svelte: "svelte",
  py: "python",
  rb: "ruby",
  rs: "rust",
  go: "go",
  java: "java",
  kt: "kotlin",
  swift: "swift",
  c: "c",
  h: "c",
  cpp: "cpp",
  sh: "bash",
  bash: "bash",
  zsh: "bash",
  yml: "yaml",
  yaml: "yaml",
  toml: "toml",
  sql: "sql",
  xml: "xml",
  svg: "xml",
  dockerfile: "docker",
};

export const languageOf = (path: string | undefined) => {
  const name = path?.split("/").pop()?.toLowerCase() ?? "";
  if (name === "dockerfile") return "docker";
  return LANGUAGES[name.split(".").pop() ?? ""] ?? "text";
};

interface Opened {
  open: RegExpExecArray;
  stripTabs: boolean;
  /** Its body's first line, and the line of its closing word. */
  body: number;
  end: number;
}

/**
 * A folded command in pieces: bash, and each heredoc's body and closing word
 * as written, since cmdfold leaves them verbatim (`shift` 0). `parts` are
 * its fold's (offsets into `command`): each bash piece takes those inside
 * it, and a heredoc body a program reads as code takes its language.
 */
export function piecesOf(
  command: string,
  parts: readonly Part[] = fold(command).parts,
): Piece[] {
  const out: Piece[] = [];
  const lines = command.split("\n");
  const starts: number[] = [];
  lines.reduce((at, line) => {
    starts.push(at);
    return at + line.length + 1;
  }, 0);
  /** The language of the code a line starts in, if it is in code. */
  const languageAt = (line: number) => {
    const at = starts[line]!;
    for (const part of parts)
      if (part.kind === "code" && part.start <= at && at < part.end)
        return part.language;
    return undefined;
  };
  let bash: string[] = [];
  let from = 0;
  const scan = heredocScanner();
  for (let i = 0; i < lines.length; i++) {
    if (!bash.length) from = i;
    const line = lines[i]!;
    bash.push(line);
    // Each heredoc the line opens, its body after the last one's, in order (`cat <<A >a; cat <<B >b`).
    const opens: Opened[] = [];
    let next = i + 1;
    // A `<<` in quotes or arithmetic (`$((1<<2))`) is no heredoc.
    const canOpen = scan(line);
    for (const open of line.matchAll(HEREDOC)) {
      if (!canOpen[open.index]) continue;
      const stripTabs = open[1] === "-";
      const word = open[2] ?? open[3] ?? open[5]!;
      const end = lines.findIndex(
        (l, j) => j >= next && (stripTabs ? l.replace(/^\t+/, "") : l) === word,
      );
      if (end < 0) break;
      opens.push({ open, stripTabs, body: next, end });
      next = end + 1;
    }
    if (!opens.length) continue;
    // The line with its quoted text blanked, so a `;` or `|` inside quotes ends no command.
    const unquoted = blankQuotes(line);
    out.push({
      text: bash.join("\n"),
      language: "bash",
      shift: 0,
      opens: opens.map(({ open }) => ({
        at: open.index,
        length: open[0].length,
      })),
      from,
    });
    bash = [];
    opens.forEach(({ open, stripTabs, body, end }, k) => {
      // The file it writes: a redirection of its own command, before its `<<` or after it.
      const after = open.index + open[0].length;
      const previous = opens[k - 1]?.open;
      const start = Math.max(
        previous ? previous.index + previous[0].length : 0,
        ...[...unquoted.slice(0, open.index).matchAll(SEPARATOR)].map(
          (m) => m.index + m[0].length,
        ),
      );
      // Forward, to the next separator, past a pipe into `tee` (`cat <<EOF | tee out.md`).
      const stop = commandEnd(unquoted, after);
      const target =
        targetIn(line, unquoted, start, open.index) ??
        targetIn(
          line,
          unquoted,
          after,
          Math.min(stop, opens[k + 1]?.open.index ?? line.length),
        );
      // A body and its closing word are what bash reads verbatim: they keep their own columns.
      if (end > body) {
        out.push({
          text: lines.slice(body, end).join("\n"),
          // A file's language by its name; else what the command reads its stdin as (`python3 - <<'EOF'`).
          language: target ? languageOf(target) : (languageAt(body) ?? "text"),
          shift: 0,
          body: true,
          ...(target && { target }),
          openLine: i,
          under: indentOf(line),
          quoted: open[5] === undefined || open[4] === "\\",
          stripTabs,
          from: body,
        });
      }
      out.push({
        text: lines[end]!,
        language: "bash",
        shift: 0,
        closes: true,
        from: end,
        under: indentOf(line),
      });
    });
    i = next - 1;
  }
  if (bash.length) {
    out.push({ text: bash.join("\n"), language: "bash", shift: 0, from });
  }
  const pieces = out.flatMap((piece) =>
    piece.body || piece.closes
      ? [piece]
      : inlineBodies(piece, lines, starts, parts),
  );
  for (const piece of pieces) {
    if (piece.language !== "bash" || piece.body || piece.closes) continue;
    const start = starts[piece.from]!;
    const end = start + piece.text.length;
    // A script whose body is a piece of its own leaves its first and last lines' code here, cut to them.
    const inside = parts
      .filter(
        (part) => part.start < end && part.end > start && part.end > part.start,
      )
      .map((part) => ({
        ...part,
        start: Math.max(part.start, start) - start,
        end: Math.min(part.end, end) - start,
      }))
      .filter((part) => part.end > part.start);
    if (inside.length) piece.parts = inside;
  }
  return pieces.filter(
    (piece) =>
      piece.language !== "bash" || piece.text !== "" || out.length === 1,
  );
}

/**
 * A bash piece with each multi-line inline script (`node -e '…'`) it holds
 * drawn as a heredoc's body is: the lines wholly inside its quotes a body in
 * the script's language under its command, and the line its quote closes on
 * after it, in the body's block when code comes before the quote. The first
 * line keeps its command and any code after the quote.
 */
function inlineBodies(
  piece: Piece,
  lines: readonly string[],
  starts: readonly number[],
  parts: readonly Part[],
): Piece[] {
  const last = piece.from + piece.text.split("\n").length - 1;
  const lineOf = (at: number) => starts.findLastIndex((start) => start <= at);
  const out: Piece[] = [];
  let from = piece.from;
  const bash = (to: number, extra?: Partial<Piece>) => {
    if (to < from) return;
    out.push({
      text: lines.slice(from, to + 1).join("\n"),
      language: "bash",
      shift: piece.shift,
      from,
      ...extra,
      ...(to === last && piece.opens && { opens: piece.opens }),
    });
    from = to + 1;
  };
  for (const part of parts) {
    if (part.kind !== "code") continue;
    const open = lineOf(part.start);
    const close = lineOf(part.end);
    if (open < from || close > last || close === open) continue;
    const under = indentOf(lines[open]!);
    bash(open);
    if (close > open + 1) {
      out.push({
        text: lines.slice(open + 1, close).join("\n"),
        language: part.language,
        shift: 0,
        body: true,
        under,
        from: open + 1,
      });
      from = close;
    }
    bash(close, { under, quote: part.end - starts[close]! });
  }
  if (!out.length) return [piece];
  bash(last);
  return out;
}

/**
 * A statement of a folded command as attachBefore reads it: its first line,
 * and the redirections its run recorded, or "skipped" when it never ran.
 */
export interface RecordedStatement {
  line: number;
  ran:
    | "skipped"
    | {
        redirects?:
          | readonly {
              path: string;
              mode: "write" | "append";
              fd: "stdout" | "stderr";
              before?: string;
            }[]
          | undefined;
      };
}

export function attachBefore(
  pieces: Piece[],
  statements: readonly RecordedStatement[] | undefined,
): Piece[] {
  if (!statements?.length) return pieces;
  return pieces.map((piece) => {
    if (!piece.body || piece.openLine === undefined) return piece;
    // Unquoted heredocs with shell expansion (`$VAR`, `$(...)`, backticks, escapes) can write different bytes than
    // the literal source body; skip inline diffing unless the body is literal.
    if (!piece.quoted && /[$`\\]/.test(piece.text)) return piece;
    const stmt = statements.find((s) => s.line === piece.openLine);
    if (!stmt || stmt.ran === "skipped") return piece;
    const writes = (stmt.ran.redirects ?? []).filter(
      (r) => r.mode === "write" && r.fd === "stdout" && r.before !== undefined,
    );
    if (!writes.length) return piece;
    const target = piece.target?.replace(/^\.\//, "");
    const match =
      (target
        ? writes.find((r) => r.path === target || r.path.endsWith(`/${target}`))
        : undefined) ?? (writes.length === 1 ? writes[0] : undefined);
    return match?.before !== undefined
      ? { ...piece, before: match.before }
      : piece;
  });
}

/** What a heredoc body writes: its text, with leading tabs stripped for `<<-`. */
export const writtenText = (piece: Piece) =>
  piece.stripTabs
    ? piece.text
        .split("\n")
        .map((l) => l.replace(/^\t+/, ""))
        .join("\n")
    : piece.text;
