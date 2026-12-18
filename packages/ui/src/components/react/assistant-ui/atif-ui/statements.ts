import type { Piece } from "./heredoc";

/**
 * A command bash ran as statementsOf reads it (transcript.tsx's
 * BakeoffCommand is one): its text, its exit code, and the streams it
 * redirected.
 */
export interface RecordedCommand {
  text: string;
  exit_code?: number | undefined;
  redirects?: readonly { fd: "stdout" | "stderr" }[] | undefined;
}

/**
 * A command's text as a line of the folded command holds it, to match with
 * what bash ran: no `if`/`then`/`do` around it, no `&&` or `;` after it,
 * bash's `1>&2` as `>&2`, and no spaces.
 */
export function bare(text: string): string {
  let t = text.split("\n", 1)[0]!.trim();
  for (let was = ""; was !== t;) {
    was = t;
    t = t
      .replace(/^(?:[({!]|(?:if|elif|while|until|then|do|else)\s)\s*/, "")
      .replace(/\s*(?:&&|\|\||\|&|\||;|&)$/, "")
      .replace(/;\s*(?:then|do)$/, "")
      .trim();
  }
  return t.replace(/(^|\s)1>&/g, "$1>&").replace(/\s+/g, "");
}

export type Role = "edit" | "read" | "neutral";

const EDIT_VERBS = new Set([
  "tee",
  "rm",
  "mv",
  "cp",
  "mkdir",
  "rmdir",
  "touch",
  "chmod",
  "chown",
  "ln",
  "install",
  "patch",
  "truncate",
  "dd",
]);
const READ_VERBS = new Set([
  "ls",
  "ll",
  "la",
  "dir",
  "cat",
  "head",
  "tail",
  "less",
  "more",
  "bat",
  "nl",
  "od",
  "xxd",
  "hexdump",
  "strings",
  "wc",
  "file",
  "stat",
  "readlink",
  "realpath",
  "dirname",
  "basename",
  "pwd",
  "cd",
  "pushd",
  "popd",
  "echo",
  "printf",
  "true",
  "false",
  "test",
  "[",
  "[[",
  "which",
  "whereis",
  "type",
  "hash",
  "env",
  "printenv",
  "uname",
  "whoami",
  "id",
  "hostname",
  "date",
  "find",
  "fd",
  "locate",
  "rg",
  "grep",
  "egrep",
  "fgrep",
  "ag",
  "ack",
  "tree",
  "du",
  "df",
  "diff",
  "cmp",
  "comm",
  "sort",
  "uniq",
  "cut",
  "tr",
  "paste",
  "column",
  "awk",
  "jq",
  "yq",
  "tac",
  "rev",
  "seq",
  "ps",
  "pgrep",
  "lsof",
  "sleep",
  "md5",
  "md5sum",
  "shasum",
  "sha256sum",
  "man",
]);

const GH_READ = new Set([
  "view",
  "list",
  "status",
  "diff",
  "checks",
  "search",
  "listen",
  "watch",
  "browse",
]);
const GH_EDIT = new Set([
  "create",
  "merge",
  "edit",
  "close",
  "reopen",
  "comment",
  "review",
  "delete",
  "rerun",
  "cancel",
  "ready",
  "lock",
  "unlock",
  "transfer",
  "archive",
  "fork",
  "clone",
  "checkout",
  "sync",
  "upload",
]);
const BOARD_READ = new Set([
  "show",
  "tasks",
  "log",
  "thread",
  "boards",
  "members",
  "help",
]);
const NOMOS_READ = new Set(["list", "show", "search", "get", "status", "help"]);

/** A CLI's arguments as options (name and value, in order) and plain words, given which options take a value. */
function optionsOf(
  args: string[],
  takes: { short: string; long: ReadonlySet<string> },
): { options: [string, string | undefined][]; words: string[] } {
  const options: [string, string | undefined][] = [];
  const words: string[] = [];
  for (let i = 0; i < args.length; i++) {
    const t = args[i]!;
    if (t === "--") {
      words.push(...args.slice(i + 1));
      break;
    }
    if (t.startsWith("--")) {
      const eq = t.indexOf("=");
      const name = eq < 0 ? t.slice(2) : t.slice(2, eq);
      const value =
        eq >= 0
          ? t.slice(eq + 1)
          : takes.long.has(name)
            ? args[++i]
            : undefined;
      options.push([name, value]);
    } else if (t.length > 1 && t.startsWith("-")) {
      // A cluster (`-fsSL`); a short option that takes a value takes the rest of it (`-XPOST`, `-X=PATCH`) or the next word.
      for (let j = 1; j < t.length; j++) {
        const c = t[j]!;
        if (!takes.short.includes(c)) {
          options.push([c, undefined]);
          continue;
        }
        const rest = t.slice(j + 1).replace(/^=/, "");
        options.push([c, rest || args[++i]]);
        break;
      }
    } else words.push(t);
  }
  return { options, words };
}

const lastOf = (options: [string, string | undefined][], names: string[]) =>
  options
    .filter(([name]) => names.includes(name))
    .at(-1)?.[1]
    ?.toUpperCase();

const CURL_TAKES = {
  short: "XdFToDcHAuebrmxwEKyYzCPQUt",
  long: new Set([
    "request",
    "data",
    "data-raw",
    "data-binary",
    "data-ascii",
    "data-urlencode",
    "form",
    "form-string",
    "upload-file",
    "output",
    "dump-header",
    "cookie-jar",
    "header",
    "user-agent",
    "user",
    "referer",
    "cookie",
    "range",
    "max-time",
    "proxy",
    "write-out",
    "cert",
    "config",
    "json",
    "url",
    "connect-timeout",
    "retry",
    "output-dir",
  ]),
};
const CURL_SENDS = new Set([
  "d",
  "F",
  "T",
  "data",
  "data-raw",
  "data-binary",
  "data-ascii",
  "data-urlencode",
  "form",
  "form-string",
  "upload-file",
  "json",
]);
const CURL_WRITES = new Set([
  "o",
  "O",
  "D",
  "c",
  "output",
  "remote-name",
  "remote-name-all",
  "dump-header",
  "cookie-jar",
  "output-dir",
]);

const GH_TAKES = {
  short: "RXfFHqtLbBTJ",
  long: new Set([
    "repo",
    "method",
    "field",
    "raw-field",
    "input",
    "header",
    "jq",
    "template",
    "limit",
    "body",
    "base",
    "title",
    "json",
    "hostname",
    "cache",
  ]),
};
const GH_SENDS = new Set(["f", "F", "field", "raw-field", "input"]);

/** gh, board, nomos and curl: a read when it only looks. */
function cliRole(cmd: string, tokens: string[]): Role | undefined {
  const args = tokens.slice(1);
  if (cmd === "gh") {
    const { options, words } = optionsOf(args, GH_TAKES);
    if (words[0] === "api") {
      const sends = options.some(([name]) => GH_SENDS.has(name));
      const method = lastOf(options, ["X", "method"]);
      return sends || (method && method !== "GET") ? "neutral" : "read";
    }
    if (words[0] === "status" || words[0] === "search" || words[0] === "browse")
      return "read";
    const action = words[1];
    if (action && GH_READ.has(action)) return "read";
    if (action && GH_EDIT.has(action)) return "edit";
    return "neutral";
  }
  if (cmd === "board") {
    const words = args.filter((t) => !t.startsWith("-"));
    return words[0] && BOARD_READ.has(words[0]) ? "read" : "neutral";
  }
  if (cmd === "nomos") {
    const words = args.filter((t) => !t.startsWith("-"));
    return words.slice(0, 2).some((w) => NOMOS_READ.has(w))
      ? "read"
      : "neutral";
  }
  if (cmd === "curl") {
    const { options } = optionsOf(args, CURL_TAKES);
    // Output to stdout (`-o -`, `-D -`) or nowhere writes no file.
    if (
      options.some(
        ([name, value]) =>
          CURL_WRITES.has(name) && value !== "-" && value !== "/dev/null",
      )
    )
      return "edit";
    const sends = options.some(([name]) => CURL_SENDS.has(name));
    const method = lastOf(options, ["X", "request"]);
    return sends || (method && method !== "GET" && method !== "HEAD")
      ? "neutral"
      : "read";
  }
  return undefined;
}
const PKG_EDIT = new Set([
  "add",
  "install",
  "i",
  "remove",
  "rm",
  "uninstall",
  "up",
  "update",
  "upgrade",
  "init",
  "create",
  "link",
  "unlink",
  "patch",
]);
const PKG_READ = new Set([
  "view",
  "info",
  "show",
  "list",
  "ls",
  "why",
  "outdated",
  "search",
  "whoami",
  "root",
  "bin",
  "prefix",
]);
const GIT_EDIT = new Set([
  "add",
  "commit",
  "checkout",
  "switch",
  "restore",
  "reset",
  "revert",
  "apply",
  "rm",
  "mv",
  "init",
  "clone",
  "merge",
  "rebase",
  "cherry-pick",
  "stash",
  "tag",
  "push",
  "pull",
  "fetch",
  "clean",
]);
const GIT_READ = new Set([
  "status",
  "diff",
  "log",
  "show",
  "branch",
  "rev-parse",
  "ls-files",
  "ls-tree",
  "describe",
  "remote",
  "blame",
  "shortlog",
  "reflog",
  "cat-file",
  "check-ignore",
  "for-each-ref",
]);

const FIND_EDIT_FLAGS = new Set([
  "-delete",
  "-exec",
  "-execdir",
  "-ok",
  "-okdir",
  "-fprint",
  "-fprint0",
  "-fprintf",
  "-fls",
]);
const GIT_BRANCH_EDIT_FLAGS = new Set([
  "-d",
  "-D",
  "-m",
  "-M",
  "-c",
  "-C",
  "--delete",
  "--move",
  "--copy",
  "--set-upstream-to",
  "-u",
  "--unset-upstream",
  "--edit-description",
]);

export function statementRole(
  text: string,
  ran?: RecordedCommand | "skipped",
): Role {
  if (
    ran &&
    ran !== "skipped" &&
    ran.redirects?.some((r) => r.fd === "stdout")
  ) {
    return "edit";
  }
  const first = text.split("\n", 1)[0]!.trim();
  // Strip quoted strings, heredocs/herestrings (`<<`, `<<<`), /dev/null sinks, and fd duplications (`2>&1`, `>&2`)
  // before checking for output redirections (`>`, `>>`, `>|`, `&>`, `2>`), with or without a leading space.
  const stripped = first
    .replace(/'[^']*'|"(?:\\.|[^"\\])*"/g, "")
    .replace(/<<<?|<<-/g, "")
    .replace(/(?:[0-9]*&?>>?\|?\s*\/dev\/null|[0-9]*>&[0-9-]+)/g, "");
  if (/(?:[0-9&]?>>?\|?)(?!&)/.test(stripped)) return "edit";
  let commands: string[][];
  try {
    commands = commandsOf(first);
  } catch (error) {
    // Nested past what's worth reading: a plain line, neither read nor edit.
    if (error instanceof TooDeep) return "neutral";
    throw error;
  }
  const roles = commands.map(commandRole).filter((role) => role !== undefined);
  return roles.includes("edit")
    ? "edit"
    : roles.length > 0 && roles.every((role) => role === "read")
      ? "read"
      : "neutral";
}

/** How deep groups and substitutions are read; deeper, a line is left as plain text rather than overflow the stack. */
const MAX_DEPTH = 64;
class TooDeep extends Error {}

/** Past the `]]` that ends a test starting at `i`, quotes (`$'…'` with its escapes) and substitutions passed over; -1 when it isn't on the line. */
function testEnd(line: string, i: number): number {
  let quote = "";
  for (; i < line.length; i++) {
    const c = line[i]!;
    // A substitution has quotes of its own, in double quotes too: passed over whole.
    if ((quote === "" || quote === '"') && line.startsWith("$(", i)) {
      const close = closeOf(line, i + 2);
      if (close < 0) return -1;
      i = close - 1;
      continue;
    }
    if (quote) {
      if (c === "\\" && quote !== "'") i++;
      else if (c === quote[quote.length - 1]) quote = "";
    } else if (c === "\\") i++;
    else if (c === "$" && line[i + 1] === "'") {
      quote = "$'";
      i++;
    } else if (c === "'" || c === '"') quote = c;
    else if (line.startsWith("]]", i)) return i + 2;
  }
  return -1;
}

const CONTROL = /^(?:&&|\|\||\|&|;;|[|;&])/;
const REDIRECT = /^(?:&>>?|>>|>\||>&|>|<<<|<<-?|<&|<>|<)/;

/** Past the `)` that closes a group whose inside starts at `i` (quotes and nested groups passed over); -1 when it isn't on the line. */
function closeOf(line: string, i: number): number {
  let depth = 1;
  let quote = "";
  for (; i < line.length; i++) {
    const c = line[i]!;
    if (quote) {
      if (c === "\\" && quote === '"') i++;
      else if (c === quote) quote = "";
    } else if (c === "\\") i++;
    else if (c === "'" || c === '"') quote = c;
    else if (c === "(") depth++;
    else if (c === ")" && --depth === 0) return i + 1;
  }
  return -1;
}

/** The commands of each `$( )` in a text (a test, an arithmetic expression), not those inside single quotes. */
function substitutionsIn(text: string, depth: number): string[][] {
  const out: string[][] = [];
  let single = false;
  let double = false;
  for (let j = 0; j < text.length; j++) {
    const c = text[j]!;
    if (c === "'" && !double) single = !single;
    else if (single) continue;
    else if (c === '"') double = !double;
    else if (c === "\\") j++;
    else if (text.startsWith("$((", j)) j += 2;
    else if (text.startsWith("$(", j)) {
      const close = closeOf(text, j + 2);
      out.push(
        ...commandsOf(
          text.slice(j + 2, close < 0 ? undefined : close - 1),
          depth + 1,
        ),
      );
      if (close < 0) break;
      j = close - 1;
    }
  }
  return out;
}

/**
 * A line's commands, each as its words: split at control operators (`&&`,
 * `||`, `|`, `;`, `&`, attached or not), quotes kept whole, and redirections
 * (`2>/dev/null`, `> out`, `<<< text`) left out with their targets.
 */
function commandsOf(line: string, depth = 0): string[][] {
  if (depth > MAX_DEPTH) throw new TooDeep();
  const commands: string[][] = [[]];
  /** The commands inside `$( )` and `( )` groups, after the line's own. */
  const inner: string[][] = [];
  let word = "";
  let quote = "";
  let target = false;
  const push = () => {
    if (word && !target) commands[commands.length - 1]!.push(word);
    if (word) target = false;
    word = "";
  };
  const atCommandStart = () =>
    word === "" && commands[commands.length - 1]!.length === 0;
  /** A `$( )` from `i`: its commands go to `inner`, and the word keeps a placeholder, so `find $(…) -delete` stays one command. */
  const substitution = (i: number): number => {
    const end = closeOf(line, i + 2);
    if (end < 0) {
      inner.push(...commandsOf(line.slice(i + 2), depth + 1));
      return line.length;
    }
    inner.push(...commandsOf(line.slice(i + 2, end - 1), depth + 1));
    word += "$(…)";
    return end;
  };
  for (let i = 0; i < line.length;) {
    const c = line[i]!;
    if (quote) {
      if (
        quote === '"' &&
        line.startsWith("$(", i) &&
        !line.startsWith("$((", i)
      ) {
        i = substitution(i);
        continue;
      }
      word += c;
      if (c === "\\" && quote === '"') word += line[++i] ?? "";
      else if (c === quote) quote = "";
      i++;
      continue;
    }
    if (c === "'" || c === '"') {
      quote = c;
      word += c;
      i++;
      continue;
    }
    if (c === "\\") {
      word += c + (line[i + 1] ?? "");
      i += 2;
      continue;
    }
    if (/\s/.test(c)) {
      push();
      i++;
      continue;
    }
    // A comment runs to the end of the line.
    if (c === "#" && word === "") break;
    const rest = line.slice(i);
    // A test is one command, whatever its `&&`, `||` and parentheses.
    if (atCommandStart() && /^\[\[\s/.test(rest)) {
      const end = testEnd(rest, 2);
      const test = end < 0 ? rest : rest.slice(0, end);
      commands[commands.length - 1]!.push("[[", test.slice(2).trim());
      // A substitution in the test still runs its commands.
      inner.push(...substitutionsIn(test, depth));
      i += test.length;
      continue;
    }
    if (rest.startsWith("$((")) {
      // Arithmetic, a word of its own, to its matching `))`; a substitution in it still runs its commands.
      const end = closeOf(line, i + 3);
      if (end >= 0 && line[end] === ")") {
        const arithmetic = line.slice(i, end + 1);
        inner.push(...substitutionsIn(arithmetic.slice(3, -2), depth));
        word += arithmetic;
        i = end + 1;
        continue;
      }
    }
    // A process substitution (`<(…)`, `>(…)`) runs its commands; it stands as a word of the command.
    if (rest.startsWith("<(") || rest.startsWith(">(")) {
      const end = closeOf(line, i + 2);
      inner.push(
        ...commandsOf(
          line.slice(i + 2, end < 0 ? undefined : end - 1),
          depth + 1,
        ),
      );
      word += `${c}(…)`;
      i = end < 0 ? line.length : end;
      continue;
    }
    if (rest.startsWith("$(")) {
      i = substitution(i);
      continue;
    }
    if (c === "(") {
      const end = closeOf(line, i + 1);
      if (atCommandStart()) {
        // A subshell: its commands are commands of their own.
        inner.push(
          ...commandsOf(
            end < 0 ? line.slice(i + 1) : line.slice(i + 1, end - 1),
            depth + 1,
          ),
        );
        i = end < 0 ? line.length : end;
        continue;
      }
      // Part of a word: an array (`files=(a b)`), a pattern. A substitution in it still runs its commands.
      const group = end < 0 ? line.slice(i) : line.slice(i, end);
      inner.push(...substitutionsIn(group, depth));
      word += group;
      i += group.length;
      continue;
    }
    // A `)` whose `(` is on a line before (a folded group): the command ends.
    if (c === ")") {
      push();
      target = false;
      commands.push([]);
      i++;
      continue;
    }
    const redirect = REDIRECT.exec(rest);
    if (redirect) {
      if (/^[0-9]+$/.test(word)) word = "";
      push();
      i += redirect[0].length;
      // `>&2`, `<&0`: the target is a descriptor, read with it.
      const fd = /^[0-9-]+/.exec(line.slice(i));
      if (redirect[0].endsWith("&") && fd) i += fd[0].length;
      else target = true;
      continue;
    }
    const control = CONTROL.exec(rest);
    if (control) {
      push();
      target = false;
      commands.push([]);
      i += control[0].length;
      continue;
    }
    word += c;
    i++;
  }
  push();
  return [...commands, ...inner].filter((words) => words.length > 0);
}

const WRAPPERS = new Set(["sudo", "command", "builtin", "exec", "time", "env"]);
const RUNNER_VERBS = new Set(["npx", "pnpx", "bunx", "uvx"]);
const RUNNER_BOOL_FLAGS = new Set([
  "-y",
  "--yes",
  "--no",
  "-q",
  "--quiet",
  "--no-install",
  "--offline",
  "--prefer-offline",
]);
const VALUE_FLAGS = new Set([
  "-m",
  "--message",
  "-F",
  "--file",
  "-e",
  "-c",
  "-o",
  "--output",
]);

function isHelpInvocation(cmd: string, args: string[]): boolean {
  const dd = args.indexOf("--");
  const flags = dd < 0 ? args : args.slice(0, dd);
  if (RUNNER_VERBS.has(cmd)) {
    if (flags.length === 1) {
      return (
        flags[0] === "-h" ||
        flags[0] === "--help" ||
        flags[0] === "-help" ||
        flags[0] === "--version" ||
        flags[0] === "-V"
      );
    }
    let i = 0;
    while (
      i < flags.length &&
      (RUNNER_BOOL_FLAGS.has(flags[i]!) || /^--[a-z-]+=/i.test(flags[i]!))
    ) {
      i++;
    }
    const inner = flags[i]?.split("/").pop();
    if (!inner || inner.startsWith("-")) return false;
    return isHelpInvocation(inner, flags.slice(i + 1));
  }
  if (
    flags.some(
      (t, i) =>
        (t === "--help" || t === "-help") &&
        !VALUE_FLAGS.has(flags[i - 1] ?? ""),
    )
  ) {
    return true;
  }
  if (flags.length === 1 && flags[0] === "--version") return true;
  if (EDIT_VERBS.has(cmd)) return false;
  if (flags.find((t) => !t.startsWith("-")) === "help") return true;
  return flags.length === 1 && (flags[0] === "-h" || flags[0] === "-V");
}
const KEYWORDS = new Set([
  "if",
  "elif",
  "while",
  "until",
  "then",
  "do",
  "else",
  "fi",
  "done",
  "esac",
  "}",
  ")",
]);

/** One command's role, from its words; none for a bare keyword (`then`, `done`). */
function commandRole(words: string[]): Role | undefined {
  const tokens = [...words];
  for (let was = -1; was !== tokens.length;) {
    was = tokens.length;
    if (tokens[0]) tokens[0] = tokens[0].replace(/^[({!]+/, "");
    if (tokens[0] === "") tokens.shift();
    if (KEYWORDS.has(tokens[0] ?? "")) tokens.shift();
    while (/^[A-Za-z_]\w*=/.test(tokens[0] ?? "")) tokens.shift();
    if (WRAPPERS.has(tokens[0] ?? "") && tokens.length > 1) {
      tokens.shift();
      while (tokens[0]?.startsWith("-")) tokens.shift();
    }
  }
  const cmd = tokens[0]?.split("/").pop();
  if (!cmd) return undefined;
  if (isHelpInvocation(cmd, tokens.slice(1))) return "read";
  if (EDIT_VERBS.has(cmd)) return "edit";
  if (cmd === "sed" || cmd === "perl" || cmd === "yq") {
    return tokens.some(
      (t) => /^-[a-zA-Z]*i/.test(t) || t === "--in-place" || t === "--inplace",
    )
      ? "edit"
      : "read";
  }
  if (cmd === "find") {
    return tokens.some((t) => FIND_EDIT_FLAGS.has(t)) ? "edit" : "read";
  }
  if (cmd === "sort") {
    return tokens.some(
      (t) => t === "-o" || t.startsWith("-o") || t.startsWith("--output"),
    )
      ? "edit"
      : "read";
  }
  const sub = tokens.slice(1).find((t) => !t.startsWith("-"));
  const cli = cliRole(cmd, tokens);
  if (cli) return cli;
  if (cmd === "git") {
    if (sub === "branch") {
      const restArgs = tokens.slice(tokens.indexOf(sub) + 1);
      if (
        restArgs.some(
          (t) =>
            GIT_BRANCH_EDIT_FLAGS.has(t) || t.startsWith("--set-upstream-to="),
        )
      ) {
        return "edit";
      }
      const listOnly = restArgs.some(
        (t) =>
          t === "-l" ||
          t === "--list" ||
          t === "-a" ||
          t === "--all" ||
          t === "-r" ||
          t === "--remotes" ||
          t === "--show-current",
      );
      const hasPositional = restArgs.some((t) => !t.startsWith("-"));
      return !listOnly && hasPositional ? "edit" : "read";
    }
    return sub && GIT_EDIT.has(sub)
      ? "edit"
      : sub && GIT_READ.has(sub)
        ? "read"
        : "neutral";
  }
  if (cmd === "pnpm" || cmd === "npm" || cmd === "yarn" || cmd === "bun") {
    return sub && PKG_EDIT.has(sub)
      ? "edit"
      : sub && PKG_READ.has(sub)
        ? "read"
        : "neutral";
  }
  if (
    cmd === "pip" ||
    cmd === "pip3" ||
    cmd === "uv" ||
    cmd === "cargo" ||
    cmd === "brew" ||
    cmd === "apt" ||
    cmd === "apt-get"
  ) {
    return sub && PKG_EDIT.has(sub) ? "edit" : "neutral";
  }
  if (READ_VERBS.has(cmd)) return "read";
  return "neutral";
}

/** A command of the folded command: where its text is, its role, and what the record says of its run. */
export interface Statement<C extends RecordedCommand = RecordedCommand> {
  line: number;
  start: number;
  endLine: number;
  end: number;
  role: Role;
  pipedTo?: string | undefined;
  /** The last time it ran (a loop's body runs more than once), or "skipped": it never did. */
  ran: C | "skipped";
}

/** A line that is only structure: a closing keyword or bracket, or the `k=$(` that opens a command substitution. */
export const NOT_A_COMMAND =
  /^(?:(?:done|fi|esac|\}|\)|else|then|do)\W*|(?:[A-Za-z_]\w*=\S*\s+)*(?:[A-Za-z_]\w*=)?\$\()$/;

/** Where a line's command ends: before a trailing `&&`, `||`, `|`, `;` or `&`. */
const endOf = (line: string) =>
  line.trimEnd().replace(/\s*(?:&&|\|\||\|&|\||;|&)$/, "").length;

/**
 * Which lines go on with a command an earlier line started: inside a quote it
 * opened (`node -e '` and its script), or after its trailing backslash.
 * Heredoc lines (`commandLine` false) are read past.
 */
function quotedLines(lines: string[], commandLine: boolean[]): boolean[] {
  let quote = "";
  /** The line before ended in a backslash outside quotes: this one goes on with its command. */
  let continued = false;
  return lines.map((line, i) => {
    const inside = quote !== "" || continued;
    continued = false;
    if (!inside && !commandLine[i]) return false;
    for (let j = 0; j < line.length; j++) {
      const c = line[j]!;
      if (quote === "'") {
        if (c === "'") quote = "";
      } else if (quote === "$'") {
        // ANSI-C quoting: a backslash escapes the next character, `\'` included.
        if (c === "\\") j++;
        else if (c === "'") quote = "";
      } else if (quote === '"') {
        if (c === "\\") j++;
        else if (c === '"') quote = "";
      } else if (c === "\\") {
        // Only a backslash that ends the line continues it (`my\\ ` escapes a space).
        if (j === line.length - 1) continued = true;
        j++;
      } else if (c === "$" && line[j + 1] === "'") {
        quote = "$'";
        j++;
      } else if (c === "'" || c === '"') quote = c;
      else if (c === "#" && (j === 0 || /[\s;&|()]/.test(line[j - 1]!))) break;
    }
    return inside;
  });
}

/**
 * The commands of the folded command, one a line as cmdfold lays them out:
 * its text without its indentation, an `if`/`do` around it, or the `&&` or
 * `;` after it; a heredoc's command reaches to its closing word, and one
 * with a quoted multi-line argument to the line that closes it. Recorded
 * commands match lines in order, from the top again when a loop goes round;
 * a command line no record matches never ran.
 */
export function statementsOf<C extends RecordedCommand>(
  lines: string[],
  pieces: Piece[],
  recorded: C[],
): Statement<C>[] {
  const keys = lines.map(bare);
  const commandLine = lines.map((line) => !NOT_A_COMMAND.test(line.trim()));
  const closes = new Map<number, number>();
  for (const [i, piece] of pieces.entries()) {
    const count = piece.text.split("\n").length;
    if (piece.body || piece.closes) {
      for (let j = piece.from; j < piece.from + count; j++)
        commandLine[j] = false;
    }
    if (piece.opens) {
      // The command reaches to the last closing word of the heredocs its line opens.
      let last = -1;
      for (const next of pieces.slice(i + 1)) {
        if (!next.body && !next.closes) break;
        if (next.closes) last = next.from;
      }
      closes.set(piece.from + count - 1, last);
    }
  }
  // A line that starts inside a quote an earlier line opened (`node -e '` and its script) continues that command.
  const quoted = quotedLines(lines, commandLine);
  quoted.forEach((inside, i) => {
    if (inside) commandLine[i] = false;
  });
  const ran = new Map<number, C>();
  const paren = new Set<number>();
  let at = 0;
  for (const command of recorded) {
    const key = bare(command.text);
    const match = (i: number) => {
      if (!commandLine[i]) return false;
      if (keys[i] === key) return true;
      if (keys[i]!.replace(/\)+$/, "") !== key) return false;
      paren.add(i);
      return true;
    };
    let i = keys.findIndex((_, j) => j >= at && match(j));
    if (i < 0) i = keys.findIndex((_, j) => match(j));
    if (i < 0) continue;
    ran.set(i, command);
    at = i + 1;
  }
  const out: Statement<C>[] = [];
  lines.forEach((line, i) => {
    if (!commandLine[i] || !line.trim()) return;
    let start = line.length - line.trimStart().length;
    let end = line.trimEnd().length;
    for (let was = -1; was !== start + end * 1e4;) {
      was = start + end * 1e4;
      const head = /^(?:[({!]|(?:if|elif|while|until|then|do|else)\s)\s*/.exec(
        line.slice(start, end),
      );
      if (head) start += head[0].length;
      const tail = /\s*(?:(?:&&|\|\||\|&|\||;|&)|;\s*(?:then|do))$/.exec(
        line.slice(start, end),
      );
      if (tail) end -= tail[0].length;
      if (paren.has(i) && line[end - 1] === ")" && ran.has(i)) end--;
    }
    const close = closes.get(i);
    let last = close !== undefined && close >= 0 ? close : i;
    while (quoted[last + 1]) last++;
    const hit = ran.get(i) ?? "skipped";
    const pipes =
      /(?:^|[^|])\|&?$/.test(lines[i]!.trimEnd()) ||
      (last !== i && /(?:^|[^|])\|&?$/.test(lines[last]!.trimEnd()));
    out.push({
      line: i,
      start,
      endLine: last,
      end: last === i ? end : endOf(lines[last]!),
      role: statementRole(
        // A quoted multi-line argument: the whole command, so what follows its closing quote counts too.
        quoted[last] && last !== i
          ? [
              line.slice(start),
              ...lines.slice(i + 1, last),
              lines[last]!.slice(0, endOf(lines[last]!)),
            ]
              // A continuation's backslash goes with its newline.
              .map((piece) => piece.replace(/(?<!\\)\\$/, ""))
              .join(" ")
          : line.slice(start, end),
        hit,
      ),
      ...(pipes && { pipedTo: "" }),
      ran: hit,
    });
  });
  for (let i = 0; i < out.length; i++) {
    if (out[i]!.pipedTo === "") {
      const next = out[i + 1];
      out[i]!.pipedTo = next
        ? lines[next.line]!.slice(
            next.start,
            next.endLine === next.line ? next.end : undefined,
          ).trim()
        : undefined;
    }
  }
  return out;
}

export const statementState = (statement: Statement) =>
  statement.ran === "skipped"
    ? "skipped"
    : statement.ran.exit_code === undefined
      ? "unknown"
      : statement.ran.exit_code === 0
        ? "done"
        : "failed";
