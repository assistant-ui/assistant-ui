/**
 * A program that takes code inline, as one row: the commands, the options
 * followed by code (or `"@1"`, `"@2"`: its first or second plain word), the
 * language, and how it reads code from stdin (a heredoc, `-`): when it has no
 * code or script otherwise (`"empty"`), whatever its plain words (`"always"`),
 * or never (none).
 */
interface InlineCode {
  commands: readonly string[];
  code: readonly string[];
  language: string;
  stdin?: "empty" | "always";
  /** Options whose value is the next word, so it isn't read as a plain word. */
  takes?: readonly string[];
  /** Its one-letter switches cluster, the code's last (`perl -lne`, `ruby -pe`). */
  clusters?: true;
}

/** The programs whose inline code is read in its own language. Shiki's language ids. */
const INLINE_CODE: readonly InlineCode[] = [
  {
    commands: ["python", "python3", "python2"],
    code: ["-c"],
    language: "python",
    stdin: "empty",
  },
  {
    commands: ["node"],
    code: ["-e", "-p", "-pe", "--eval", "--print"],
    language: "javascript",
    stdin: "empty",
  },
  {
    commands: ["bun"],
    code: ["-e", "-p", "-pe", "--eval", "--print"],
    language: "javascript",
  },
  { commands: ["deno"], code: ["eval"], language: "typescript" },
  {
    commands: ["tsx", "ts-node"],
    code: ["-e", "-p", "--eval", "--print"],
    language: "typescript",
  },
  {
    commands: ["sh", "bash", "zsh", "dash", "ksh"],
    code: ["-c"],
    language: "bash",
    stdin: "empty",
  },
  {
    commands: ["ruby"],
    code: ["-e"],
    language: "ruby",
    stdin: "empty",
    clusters: true,
  },
  {
    commands: ["perl"],
    code: ["-e", "-E"],
    language: "perl",
    stdin: "empty",
    clusters: true,
  },
  { commands: ["php"], code: ["-r"], language: "php", stdin: "empty" },
  {
    commands: ["osascript"],
    code: ["-e"],
    language: "applescript",
    stdin: "empty",
  },
  {
    commands: ["psql"],
    code: ["-c", "--command"],
    language: "sql",
    stdin: "always",
    takes: ["-d", "-U", "-h", "-p", "-f"],
  },
  {
    commands: ["sqlite3"],
    code: ["@2"],
    language: "sql",
    stdin: "always",
    takes: ["-cmd", "-separator"],
  },
  { commands: ["lua"], code: ["-e"], language: "lua", stdin: "empty" },
  { commands: ["Rscript"], code: ["-e"], language: "r" },
  { commands: ["julia"], code: ["-e"], language: "julia", stdin: "empty" },
  { commands: ["swift"], code: ["-e"], language: "swift" },
  {
    commands: ["awk", "gawk", "mawk", "nawk"],
    code: ["@1"],
    language: "awk",
    takes: ["-F", "-v", "-f"],
  },
];

/** A part of a command: shell plumbing (a pipe, a separator, `2>&1`, `>/dev/null`), or code in another language. */
export type Part =
  | { kind: "plumbing"; start: number; end: number }
  | { kind: "code"; start: number; end: number; language: string };

interface Word {
  start: number;
  end: number;
  text: string;
}
type Token =
  | ({ kind: "word" } & Word)
  | { kind: "op"; start: number; end: number; op: string };

const OPERATOR = /^(?:&&|\|\||\|&|;;|[|;&])/;
const REDIRECT = /^(?:[0-9]*(?:>>|>&|>\||<<<|<<-|<<|<&|<>|>|<)|&>>?)/;

/** Past the `)` closing a `$(` or `(` whose inside starts at `i`, quotes passed over. */
function closeOf(s: string, i: number, to: number): number {
  let depth = 1;
  let quote = "";
  for (; i < to; i++) {
    const c = s[i]!;
    if (quote) {
      if (c === "\\" && quote === '"') i++;
      else if (c === quote) quote = "";
    } else if (c === "\\") i++;
    else if (c === "'" || c === '"') quote = c;
    else if (c === "(") depth++;
    else if (c === ")" && --depth === 0) return i + 1;
  }
  return to;
}

/** A command's words and operators, and the substitutions (`$( )`) inside its words. */
function tokensOf(
  s: string,
  from: number,
  to: number,
): { tokens: Token[]; inner: [number, number][] } {
  const tokens: Token[] = [];
  const inner: [number, number][] = [];
  let start = -1;
  const end = (i: number) => {
    if (start >= 0)
      tokens.push({ kind: "word", start, end: i, text: s.slice(start, i) });
    start = -1;
  };
  for (let i = from; i < to;) {
    const c = s[i]!;
    if (c === "\\" && s[i + 1] === "\n") {
      end(i);
      i += 2;
      continue;
    }
    if (c === "\n") {
      end(i);
      tokens.push({ kind: "op", start: i, end: i + 1, op: "\n" });
      i++;
      continue;
    }
    if (/\s/.test(c)) {
      end(i);
      i++;
      continue;
    }
    if (c === "#" && start < 0) {
      while (i < to && s[i] !== "\n") i++;
      continue;
    }
    // An operator ends the word before it, but a descriptor (`2>`) stays with its redirection.
    if (
      start >= 0 &&
      ";|&<>".includes(c) &&
      !s.startsWith("<(", i) &&
      !s.startsWith(">(", i) &&
      !(/^[0-9]+$/.test(s.slice(start, i)) && "<>".includes(c))
    )
      end(i);
    if (start < 0 || /^[0-9]+$/.test(s.slice(start, i))) {
      const rest = s.slice(start < 0 ? i : start, to);
      const redirect = REDIRECT.exec(rest);
      if (redirect && !rest.startsWith("<(") && !rest.startsWith(">(")) {
        const at = start < 0 ? i : start;
        start = -1;
        let stop = at + redirect[0].length;
        // `2>&1`, `>&2`, `<&-`: the descriptor goes with the operator.
        if (redirect[0].endsWith("&")) {
          const fd = /^[0-9-]+/.exec(s.slice(stop, to));
          if (fd) stop += fd[0].length;
        }
        tokens.push({
          kind: "op",
          start: at,
          end: stop,
          op: s.slice(at, stop),
        });
        i = stop;
        continue;
      }
    }
    if (start < 0) {
      const op = OPERATOR.exec(s.slice(i, to));
      if (op && !s.startsWith("&>", i)) {
        tokens.push({ kind: "op", start: i, end: i + op[0].length, op: op[0] });
        i += op[0].length;
        continue;
      }
      if (c === "(" || c === ")" || c === "{" || c === "}") {
        tokens.push({ kind: "op", start: i, end: i + 1, op: c });
        i++;
        continue;
      }
    }
    if (start < 0) start = i;
    if (c === "\\") {
      i += 2;
      continue;
    }
    if (c === "'" || (c === "$" && s[i + 1] === "'")) {
      i += c === "$" ? 2 : 1;
      while (i < to && s[i] !== "'") i += c === "$" && s[i] === "\\" ? 2 : 1;
      i++;
      continue;
    }
    if (c === '"') {
      i++;
      while (i < to && s[i] !== '"') {
        if (s[i] === "\\") i += 2;
        else if (s.startsWith("$(", i) && !s.startsWith("$((", i)) {
          const close = closeOf(s, i + 2, to);
          inner.push([i + 2, close - 1]);
          i = close;
        } else i++;
      }
      i++;
      continue;
    }
    if (
      s.startsWith("$(", i) ||
      s.startsWith("<(", i) ||
      s.startsWith(">(", i)
    ) {
      const close = closeOf(s, i + 2, to);
      if (!s.startsWith("$((", i)) inner.push([i + 2, close - 1]);
      i = close;
      continue;
    }
    if (c === ")") {
      end(i);
      continue;
    }
    i++;
  }
  end(to);
  return { tokens, inner };
}

const unquote = (word: string) => word.replace(/^(['"])([\s\S]*)\1$/, "$2");
const LEADS = new Set([
  "if",
  "elif",
  "while",
  "until",
  "then",
  "do",
  "else",
  "!",
  "time",
  "sudo",
  "command",
  "exec",
  "nohup",
  "env",
]);

/** The plain words of one command, its leading keywords, wrappers and assignments passed over. */
function commandWords(words: Word[]): Word[] {
  let i = 0;
  for (;;) {
    const w = words[i]?.text;
    if (w === undefined) break;
    if (LEADS.has(w) || /^[A-Za-z_]\w*=/.test(w)) i++;
    else if (w === "timeout") i += 2;
    else break;
  }
  return words.slice(i);
}

/** Where a word's code is: inside its quotes, or the whole word unquoted; none for `$'…'` or mixed quoting. */
function codeRange(word: Word): [number, number] | undefined {
  const t = word.text;
  if (/^'[^']*'$/.test(t) || /^"(?:\\.|[^"\\])*"$/s.test(t))
    return [word.start + 1, word.end - 1];
  if (/['"$`\\]/.test(t)) return undefined;
  return [word.start, word.end];
}

/** The row of INLINE_CODE for a command's words, and where its code is in them, or "stdin". */
function inlineOf(
  words: Word[],
): { row: InlineCode; code?: Word | undefined; stdin: boolean } | undefined {
  const [head, ...args] = commandWords(words);
  if (!head) return undefined;
  const name = unquote(head.text).split("/").pop()!;
  const row = INLINE_CODE.find((r) => r.commands.includes(name));
  if (!row) return undefined;
  const plain: Word[] = [];
  for (let i = 0; i < args.length; i++) {
    const t = args[i]!.text;
    if (
      row.code.includes(t) ||
      (row.clusters &&
        /^-[a-z0-9]+$/i.test(t) &&
        row.code.includes(`-${t.at(-1)}`))
    )
      return { row, code: args[i + 1], stdin: false };
    if (row.takes?.includes(t)) i++;
    else if (t === "-" || !t.startsWith("-")) plain.push(args[i]!);
  }
  const at = row.code.find((c) => c.startsWith("@"));
  if (at) {
    const code = plain[Number(at.slice(1)) - 1];
    if (code) return { row, code, stdin: false };
  }
  const stdin =
    row.stdin === "always" ||
    (row.stdin === "empty" && (plain.length === 0 || plain[0]!.text === "-"));
  return { row, stdin };
}

/** Each command's words, split at operators, with the operators and redirection targets out. */
function commandsIn(tokens: Token[]): { words: Word[]; ops: Token[] }[] {
  const out: { words: Word[]; ops: Token[] }[] = [{ words: [], ops: [] }];
  let target = false;
  for (const token of tokens) {
    const current = out[out.length - 1]!;
    if (token.kind === "word") {
      if (target) {
        current.ops.push(token);
        target = false;
      } else current.words.push(token);
      continue;
    }
    if (REDIRECT.test(token.op)) {
      current.ops.push(token);
      target = !/&[0-9-]*$/.test(token.op) || /^&>/.test(token.op);
      continue;
    }
    target = false;
    out.push({ words: [], ops: [] });
  }
  return out.filter((c) => c.words.length > 0);
}

/**
 * The parts of a command to draw apart (offsets into `command`): its
 * plumbing (`|`, `;`, `&&`, `||`, `2>&1`, `>&2`, `2>/dev/null`), which only
 * connects the commands that act, and the inline code of the programs in
 * INLINE_CODE (`python3 -c "…"`, `node -e '…'`, `sh -c '…'`), inside its
 * quotes, in its own language. Code in `sh -c` is read again for its own
 * parts.
 */
export function partsOf(command: string): Part[] {
  const out: Part[] = [];
  const visit = (from: number, to: number, depth: number) => {
    if (depth > 16) return;
    const { tokens, inner } = tokensOf(command, from, to);
    for (let i = 0; i < tokens.length; i++) {
      const t = tokens[i]!;
      if (t.kind !== "op") continue;
      if (
        ["|", "|&", ";", "&&", "||"].includes(t.op) ||
        /^[0-9]*[<>]&[0-9-]+$/.test(t.op)
      ) {
        out.push({ kind: "plumbing", start: t.start, end: t.end });
      } else if (/^(?:[0-9]*>>?|&>>?)$/.test(t.op)) {
        const target = tokens[i + 1];
        if (target?.kind === "word" && unquote(target.text) === "/dev/null")
          out.push({ kind: "plumbing", start: t.start, end: target.end });
      }
    }
    for (const { words } of commandsIn(tokens)) {
      const found = inlineOf(words);
      const range = found?.code && codeRange(found.code);
      if (!found || !range) continue;
      out.push({
        kind: "code",
        start: range[0],
        end: range[1],
        language: found.row.language,
      });
      if (found.row.language === "bash" && command[range[0] - 1] !== '"')
        visit(range[0], range[1], depth + 1);
    }
    for (const [a, b] of inner) visit(a, b, depth + 1);
  };
  visit(0, command.length, 0);
  return out.sort((a, b) => a.start - b.start);
}

/**
 * The language the program fed by a command's `k`-th heredoc reads it as
 * code in (`python3 - <<'EOF'`, `node <<EOF`, `psql db <<SQL`), if it does.
 */
export function heredocLanguage(
  command: string,
  k: number,
): string | undefined {
  const { tokens } = tokensOf(command, 0, command.length);
  let seen = -1;
  for (const { words, ops } of commandsIn(tokens)) {
    for (const op of ops) {
      if (op.kind !== "op" || !/^[0-9]*<<-?$/.test(op.op) || ++seen !== k)
        continue;
      const found = inlineOf(words);
      return found?.stdin ? found.row.language : undefined;
    }
  }
  return undefined;
}

/** The inline code of a command's program, with its language, if it has one (`python3 -c "…"`). */
export function inlineCodeOf(
  words: readonly string[],
): { language: string; code: string } | undefined {
  let at = 0;
  const found = inlineOf(
    words.map((text) => {
      const word = { start: at, end: at + text.length, text };
      at += text.length + 1;
      return word;
    }),
  );
  if (!found?.code) return undefined;
  return { language: found.row.language, code: unquote(found.code.text) };
}
