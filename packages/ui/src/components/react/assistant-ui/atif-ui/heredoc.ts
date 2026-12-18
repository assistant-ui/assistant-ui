const HEREDOC = /<<-?\s*(['"]?)([A-Za-z_][\w-]*)\1/;
const TARGET = /(?:>>?|\btee\s+(?:-a\s+)?)\s*(['"]?)([^\s'";&|<>]+)\1/;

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
  /** Where `<<'EOF'` sits on the piece's last line. */
  opens?: { at: number; length: number };
  /** The line that closes a heredoc, the word alone. */
  closes?: true;
  /** Its first line's index in the folded command. */
  from: number;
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

export function piecesOf(command: string): Piece[] {
  const out: Piece[] = [];
  const lines = command.split("\n");
  let bash: string[] = [];
  let from = 0;
  for (let i = 0; i < lines.length; i++) {
    if (!bash.length) from = i;
    const line = lines[i]!;
    bash.push(line);
    const open = HEREDOC.exec(line);
    if (!open) continue;
    const end = lines.findIndex(
      (l, j) => j > i && l.replace(/^\t+/, "") === open[2],
    );
    if (end < 0) continue;
    out.push({
      text: bash.join("\n"),
      language: "bash",
      shift: 0,
      opens: { at: open.index, length: open[0].length },
      from,
    });
    bash = [];
    const indent = /^ */.exec(line)![0].length;
    const target =
      TARGET.exec(line.slice(0, open.index))?.[2] ?? TARGET.exec(line)?.[2];
    if (end > i + 1) {
      out.push({
        text: lines.slice(i + 1, end).join("\n"),
        language: languageOf(target),
        shift: indent + 2,
        body: true,
        ...(target && { target }),
        openLine: i,
        quoted: Boolean(open[1]),
        stripTabs: open[0].startsWith("<<-"),
        from: i + 1,
      });
    }
    out.push({
      text: lines[end]!,
      language: "bash",
      shift: indent,
      closes: true,
      from: end,
    });
    i = end;
  }
  if (bash.length) {
    out.push({ text: bash.join("\n"), language: "bash", shift: 0, from });
  }
  return out.filter(
    (piece) =>
      piece.language !== "bash" || piece.text !== "" || out.length === 1,
  );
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
