import { inlineCodeOf } from "./parts.ts";

/** What a command does to the files it touches. */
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
  "mkfifo",
  "mknod",
  "mktemp",
  "chattr",
  "setfattr",
  "scp",
  "aria2c",
  "strip",
  "objcopy",
  "ranlib",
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
  "getfattr",
  "lsattr",
  "zipinfo",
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
  "groups",
  "who",
  "w",
  "users",
  "logname",
  "tty",
  "arch",
  "nproc",
  "getconf",
  "locale",
  "uptime",
  "sw_vers",
  "vm_stat",
  "vmstat",
  "iostat",
  "free",
  "lscpu",
  "lsblk",
  "ioreg",
  "kextstat",
  "system_profiler",
  "mdfind",
  "mdls",
  "netstat",
  "ss",
  "nslookup",
  "dig",
  "host",
  "whois",
  "traceroute",
  "traceroute6",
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
  "break",
  "continue",
  "ps",
  "pgrep",
  "lsof",
  "sleep",
  "wait",
  ":",
  "md5",
  "zcat",
  "gzcat",
  "bzcat",
  "xzcat",
  "fold",
  "fmt",
  "expand",
  "unexpand",
  "iconv",
  "cksum",
  "sha1sum",
  "sha512sum",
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
    const said = args.map(shellWord);
    const { options, words } = optionsOf(said, GH_TAKES);
    if (words[0] === "api") {
      const method = lastOf(options, ["X", "method"]);
      if (method && method !== "GET") return "neutral";
      const fields = options.filter(([name]) => GH_SENDS.has(name));
      // With `-X GET` its fields are the query string; a GraphQL query (not a mutation) written out inline only looks.
      if (method === "GET" || fields.length === 0) return "read";
      return words[1] === "graphql" &&
        fields.every(
          ([name, value]) =>
            name !== "input" &&
            !/^[^=]*=@/.test(value ?? "") &&
            !UNSEEN.test(value ?? "") &&
            !/\bmutation\b/.test(value ?? ""),
        )
        ? "read"
        : "neutral";
    }
    if (words[0] === "status" || words[0] === "search" || words[0] === "browse")
      return "read";
    const action = words[1];
    if (action && GH_READ.has(action)) return "read";
    if (action && GH_EDIT.has(action)) return "edit";
    return conventionalRole(tokens) ?? "neutral";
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
/** `npm config get registry`, `pnpm config list`. */
const CONFIG_READS = new Set(["get", "list", "ls"]);
/** `brew --prefix node`: where Homebrew keeps things. */
const BREW_PATHS = new Set([
  "--prefix",
  "--cellar",
  "--repository",
  "--repo",
  "--cache",
  "--caskroom",
  "--env",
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
  "push",
  "pull",
  "fetch",
  "clean",
  "gc",
  "prune",
  "repack",
  "pack-refs",
  "update-ref",
  "am",
  "fast-import",
  "filter-branch",
  "quiltimport",
  "update-server-info",
]);
const GIT_READ = new Set([
  "status",
  "diff",
  "diff-tree",
  "diff-index",
  "diff-files",
  "log",
  "show",
  "show-branch",
  "grep",
  "rev-parse",
  "rev-list",
  "ls-files",
  "ls-tree",
  "ls-remote",
  "cat-file",
  "show-ref",
  "for-each-ref",
  "describe",
  "blame",
  "annotate",
  "shortlog",
  "merge-base",
  "name-rev",
  "count-objects",
  "var",
  "check-ignore",
  "check-attr",
  "check-mailmap",
  "check-ref-format",
  "cherry",
  "range-diff",
  "whatchanged",
  "verify-commit",
  "verify-tag",
  "verify-pack",
  "show-index",
  "archive",
  "help",
  "version",
]);
/** git's options before its subcommand that take the next word (`git -C ~/x status`). */
const GIT_GLOBAL_TAKES = new Set([
  "-C",
  "-c",
  "--git-dir",
  "--work-tree",
  "--namespace",
  "--config-env",
  "--super-prefix",
]);
/** Text whose value only the shell knows: a variable or a substitution (`$Q`, `` `cmd` ``). */
const UNSEEN = /[$`]/;
/** git settings whose value is a program git runs (`core.pager`, `alias.x`, `diff.x.textconv`). */
const GIT_RUNS = (setting: string) =>
  /^(?:alias\.|pager\.|filter\.|credential\.|gpg\.|core\.(?:pager|editor|sshcommand|fsmonitor|hookspath|askpass|gitproxy)=|sequence\.editor=|diff\.(?:external=|[^=]*\.(?:textconv|command)=)|merge\.[^=]*\.driver=|interactive\.difffilter=|uploadpack\.packobjectshook=|include)/i.test(
    setting,
  );
/** `-c` given a program git runs, except a pager that only prints (`core.pager=cat`). */
const runsProgram = (setting: string) =>
  GIT_RUNS(setting) &&
  !/^(?:core\.pager|pager\.[\w-]+)=["']?(?:cat|less(?: -[A-Za-z]+)*|more)?["']?$/i.test(
    setting,
  );
/** `git diff --output=f` writes the diff to that file. */
const GIT_WRITES_OUTPUT = /^--output(?:=|$)/;
/** Options of git's looking subcommands that take the next word (`git log --grep --output`). */
const GIT_READ_TAKES = new Set([
  "-e",
  "-S",
  "-G",
  "-L",
  "--grep",
  "--author",
  "--committer",
  "--max-count",
  "--skip",
  "--format",
  "--output",
]);
/** Subcommands that only look when their first word is one of these (`git stash list`); `""` is none. */
const GIT_READ_WORDS: Record<string, ReadonlySet<string>> = {
  stash: new Set(["list", "show"]),
  worktree: new Set(["list"]),
  submodule: new Set(["", "status", "summary"]),
  notes: new Set(["", "list", "show"]),
  remote: new Set(["", "show", "get-url"]),
  bundle: new Set(["", "list-heads", "verify"]),
  bisect: new Set(["", "log", "visualize", "terms"]),
  "sparse-checkout": new Set(["", "list"]),
  rerere: new Set(["status", "diff", "remaining"]),
  "multi-pack-index": new Set(["", "verify"]),
};
/** Options of `git clean`/`push`/`fetch` that take the next word, so it isn't read as a flag (`git clean -e n`). */
const GIT_DRY_TAKES = new Set(["-e", "--exclude", "--repo", "--upload-pack"]);
/** Their options before that word that take the next one (`git notes --ref x show`). */
const GIT_WORD_TAKES = new Set(["--ref"]);
const GIT_REFLOG_EDITS = new Set(["expire", "delete", "drop", "write"]);
/** `git branch`/`git tag` options that list (or verify a tag), so a word after them is a commit or pattern, not a new name. */
const GIT_LISTS =
  /^(?:-[lar]+$|-n\d*$|--(?:list|all|remotes|show-current|(?:no-)?contains|(?:no-)?merged|points-at)(?:=|$))/;
const GIT_TAG_VERIFIES = /^(?:-v|--verify)$/;
/** Their options that take the next word. */
const GIT_LIST_TAKES = new Set(["--points-at", "--sort", "--format"]);
const GIT_TAG_EDIT_FLAGS =
  /^(?:-[a-zA-Z]*[asufdmFe][a-zA-Z]*|--(?:annotate|sign|local-user|force|delete|message|file|edit|cleanup|create-reflog|trailer)(?:=|$))/;
/** `git config` options that take the next word. */
const GIT_CONFIG_TAKES = new Set([
  "-f",
  "--file",
  "--blob",
  "--type",
  "--default",
  "--comment",
  "--value",
  "--url",
]);
const GIT_CONFIG_READS =
  /^(?:-l|--list|--get(?:-all|-regexp|-urlmatch|-color|-colorbool)?)$/;
const GIT_CONFIG_EDITS =
  /^(?:-e|--edit|--add|--unset(?:-all)?|--replace-all|--rename-section|--remove-section)$/;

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

/** A word as the program gets it, its quotes taken off (`'a b'`, `"x"y`); a `$` or backtick stays, for `UNSEEN`. */
function shellWord(word: string): string {
  let out = "";
  for (let i = 0; i < word.length; i++) {
    const c = word[i]!;
    if (c === "'") {
      const end = word.indexOf("'", i + 1);
      if (end < 0) return out + word.slice(i);
      out += word.slice(i + 1, end);
      i = end;
    } else if (c === '"') {
      for (i++; i < word.length && word[i] !== '"'; i++) {
        if (word[i] === "\\" && /["\\$`]/.test(word[i + 1] ?? "")) i++;
        out += word[i];
      }
    } else if (c === "\\" && i + 1 < word.length) out += word[++i];
    else out += c;
  }
  return out;
}

/** The options of `args`, without the values of options in `takes` (`--sort -committerdate` is one option). */
function optionsIn(
  args: readonly string[],
  takes: ReadonlySet<string>,
): string[] {
  const options: string[] = [];
  for (let i = 0; i < args.length; i++) {
    const t = args[i]!;
    if (t === "--") break;
    if (!t.startsWith("-")) continue;
    options.push(t);
    if (takes.has(t)) i++;
  }
  return options;
}

/** The words of `args` that aren't options, skipping the values of options in `takes`. */
function wordsOf(
  args: readonly string[],
  takes: ReadonlySet<string>,
): string[] {
  const words: string[] = [];
  for (let i = 0; i < args.length; i++) {
    const t = args[i]!;
    if (t === "--") {
      words.push(...args.slice(i + 1));
      break;
    }
    if (takes.has(t)) i++;
    else if (!t.startsWith("-")) words.push(t);
  }
  return words;
}

/**
 * A git command's role, judged by its subcommand past git's own options
 * (`git -C ~/x grep`, `git -c core.pager=cat log`): an edit when it writes
 * the repository or its files, a read when it only looks.
 */
function gitRole(words: string[]): Role {
  const args = words.map(shellWord);
  let i = 0;
  while (i < args.length && args[i]!.startsWith("-")) {
    const option = args[i]!.split("=", 1)[0]!;
    const inline = args[i]!.includes("=");
    if (option === "-c" || option === "--config-env") {
      const setting = inline
        ? args[i]!.slice(option.length + 1)
        : (args[i + 1] ?? "");
      // A setting that runs a program can make any subcommand act; one from a variable or the environment can't be seen.
      if (
        UNSEEN.test(setting) ||
        (option === "--config-env" ? GIT_RUNS : runsProgram)(setting)
      )
        return "neutral";
    }
    i += GIT_GLOBAL_TAKES.has(args[i]!) ? 2 : 1;
  }
  const sub = args[i];
  const rest = args.slice(i + 1);
  // `git --version`, `git --exec-path`: git's own options alone only print.
  if (sub === undefined) return "read";
  // `git format-patch` writes patch files unless told to print them.
  if (sub === "format-patch")
    return rest.includes("--stdout") ? "read" : "edit";
  // A dry run only reports what it would do (`git clean -n`, `git push --dry-run`).
  // Short `-n` is a dry run for `clean`, `push` and `prune`; for `fetch` it is
  // `--no-tags`, and only `--dry-run` reports without fetching.
  if (sub === "clean" || sub === "push" || sub === "fetch" || sub === "prune") {
    const options = optionsIn(rest, GIT_DRY_TAKES);
    if (
      options.some((t) => t === "--dry-run") ||
      (sub !== "fetch" && hasShort(options, "n"))
    )
      return "read";
  }
  if (GIT_EDIT.has(sub)) return "edit";
  if (GIT_READ.has(sub))
    return optionsIn(rest, GIT_READ_TAKES).some(
      (t) =>
        GIT_WRITES_OUTPUT.test(t) ||
        // `git archive -o out.tar` writes the archive to that file.
        (sub === "archive" && /^-[a-zA-Z]*o/.test(t)),
    )
      ? "edit"
      : "read";
  const looks = Object.hasOwn(GIT_READ_WORDS, sub)
    ? GIT_READ_WORDS[sub]
    : undefined;
  if (looks) {
    const words = wordsOf(rest, GIT_WORD_TAKES);
    // `git submodule foreach` runs a command of its own.
    if (sub === "submodule" && words[0] === "foreach") return "neutral";
    return looks.has(words[0] ?? "") ? "read" : "edit";
  }
  switch (sub) {
    case "reflog":
      return GIT_REFLOG_EDITS.has(wordsOf(rest, GIT_READ_TAKES)[0] ?? "")
        ? "edit"
        : "read";
    case "fsck":
      return rest.includes("--lost-found") ? "edit" : "read";
    case "branch":
    case "tag": {
      const options = optionsIn(rest, GIT_LIST_TAKES);
      const edits =
        sub === "branch"
          ? hasShort(options, "dDmMcCu") ||
            options.some(
              (t) =>
                GIT_BRANCH_EDIT_FLAGS.has(t) ||
                t.startsWith("--set-upstream-to="),
            )
          : options.some((t) => GIT_TAG_EDIT_FLAGS.test(t));
      if (edits) return "edit";
      const lists = options.some(
        (t) => GIT_LISTS.test(t) || (sub === "tag" && GIT_TAG_VERIFIES.test(t)),
      );
      return lists || wordsOf(rest, GIT_LIST_TAKES).length === 0
        ? "read"
        : "edit";
    }
    case "config": {
      const options = optionsIn(rest, GIT_CONFIG_TAKES);
      if (options.some((t) => GIT_CONFIG_EDITS.test(t))) return "edit";
      if (options.some((t) => GIT_CONFIG_READS.test(t))) return "read";
      const words = wordsOf(rest, GIT_CONFIG_TAKES);
      // `git config get|list` (git 2.46), or `git config key` reads it; a value sets it.
      if (words[0] === "get" || words[0] === "list") return "read";
      return words.length === 1 &&
        !/^(?:set|unset|edit|rename-section|remove-section)$/.test(words[0]!)
        ? "read"
        : "edit";
    }
  }
  return "neutral";
}

/**
 * What one command does: `"edit"` when it writes files (an output redirection,
 * `rm`, `git commit`, `sed -i`), `"read"` when it only looks (`ls`, `grep`,
 * `git status`, `gh pr view`), and `"neutral"` otherwise (a build, a script).
 * A line of several commands (`a && b | c`, a `$( )`) reads only when every
 * one of them does, and edits when any does.
 */
export function roleOf(command: string): Role {
  const first = command.split("\n", 1)[0]!.trim();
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

/** Code that writes, moves or deletes files: `open(…, "w")`, `fs.writeFileSync`, `File.write`, `shutil.rmtree`. */
const CODE_WRITES =
  /\bopen\s*\([^)]*,\s*(?:mode\s*=\s*)?['"](?:[wax]|r\+)|\bopen\s*\(?\s*(?:my\s+)?\$?\w+\s*,\s*['"]\+?>|(?<!\b(?:stdout|stderr))\.write(?:lines)?\s*\(|\bwrite_(?:text|bytes)\b|\b(?:writeFile|appendFile|copyFile|writeTextFile)(?:Sync)?\b|\bcreateWriteStream\b|\b(?:unlink|rmdir|mkdir|makedirs|rename|truncate|symlink|touch|rmSync|rmtree)(?:Sync)?\s*\(|\b(?:unlink|rmdir|mkdir|rename)\s+["'$]|\b(?:fs|fsp|os|Deno)\.(?:rm|cp|remove|replace|chmod)\w*\s*\(|\bshutil\.(?:copy|move|rmtree|make_archive)|\bFile\.(?:write|delete|rename|open\s*\([^)]*,\s*['"][wa])|\bFileUtils\.|\bBun\.write\b/;
/** Code that runs other programs or code of its own, or reaches out: what it does cmdfold can't follow. */
const CODE_RUNS =
  /\bsubprocess\b|\bos\.(?:system|popen|exec\w*)|child_process|\bexec(?:Sync|File)?\s*\(|\bspawn|\bfetch\s*\(|\brequests\.|\burllib\b|\bhttpx?\.|\bsystem\s*\(|\bdo shell script\b|\bDeno\.(?:run|Command)\b|\brequire\s*\(\s*['"]\.{1,2}\/|\bimport\s*\(\s*['"]\.|\bfrom\s+['"]\.{1,2}\/|\bfrom\s+\.|\b(?:runpy|importlib)\b/;
/** Backticks run a command in these languages (in JavaScript they quote a string). */
const BACKTICK_RUNS = new Set(["ruby", "perl", "php"]);
const SQL_READS =
  /^\s*(?:select|with|explain|show|describe|pragma|\\d|\.tables|\.schema)\b/i;
const SQL_WRITES =
  /\b(?:insert|update|delete|create|drop|alter|replace|truncate|vacuum|attach)\b/i;

/**
 * Inline code's role, as far as its text tells: an edit when it writes files,
 * neutral when it runs other programs or code of its own, or reaches out, and
 * a read when it only computes and prints (parsing JSON in a pipeline).
 */
function codeRole(language: string, code: string): Role {
  if (language === "bash") return roleOf(code.replace(/\n/g, "; "));
  if (language === "sql")
    return SQL_READS.test(code) && !SQL_WRITES.test(code) ? "read" : "neutral";
  if (language === "awk")
    return /\bsystem\s*\(|\bprintf?\b[^;{}]*>\s*["$\w]|\|\s*["$]/.test(code)
      ? "neutral"
      : "read";
  if (CODE_WRITES.test(code)) return "edit";
  if (
    CODE_RUNS.test(code) ||
    (BACKTICK_RUNS.has(language) && code.includes("`"))
  )
    return "neutral";
  return "read";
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
  /** Past a case arm's pattern (`completed*)`, `a|b)`, `(x)`) that starts at `i`, or `i`: a pattern runs nothing. */
  const pastPattern = (i: number): number => {
    const m = CASE_PATTERN.exec(line.slice(i));
    return m ? i + m[0].length : i;
  };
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
      // `case WORD in`: the first arm's pattern follows.
      const current = commands[commands.length - 1]!;
      if (current[0] === "case" && current.at(-1) === "in") {
        commands.push([]);
        i = pastPattern(i);
      }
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
      // `;;` ends a case arm: the next arm's pattern follows.
      if (control[0] === ";;") i = pastPattern(i + (line[i] === "&" ? 1 : 0));
      continue;
    }
    word += c;
    i++;
  }
  push();
  return [...commands, ...inner].filter((words) => words.length > 0);
}

/** A case arm's pattern and its `)`, blanks before it: words joined by `|`, optionally opened by `(`. */
const CASE_PATTERN = /^\s*\(?\s*[^\s()|;&<>]+(?:\s*\|\s*[^\s()|;&<>]+)*\s*\)/;

/** A case arm's line (`completed*) break;;`) without its pattern: what the arm runs. */
export const armOf = (line: string) => line.replace(CASE_PATTERN, "");

/**
 * Wrappers that run the command after them (`sudo -u www rm f`, `timeout -s
 * KILL 5 rm f`): the short option letters and long options that take the next
 * word, and a positional word before the command (timeout's duration).
 */
const WRAPPER_TAKES: Record<
  string,
  {
    short: string;
    long: ReadonlySet<string>;
    positional?: (token: string) => boolean;
  }
> = {
  sudo: {
    short: "ughpCTtDRr",
    long: new Set([
      "user",
      "group",
      "host",
      "prompt",
      "close-from",
      "command-timeout",
      "type",
      "chdir",
      "chroot",
      "role",
    ]),
  },
  command: { short: "", long: new Set() },
  builtin: { short: "", long: new Set() },
  exec: { short: "a", long: new Set() },
  time: { short: "of", long: new Set(["output", "format"]) },
  env: { short: "uCS", long: new Set(["unset", "chdir", "split-string"]) },
  stdbuf: { short: "ioe", long: new Set(["input", "output", "error"]) },
  setsid: { short: "", long: new Set() },
  ionice: {
    short: "cnpPu",
    long: new Set(["class", "level", "pid", "pgid", "uid"]),
  },
  chrt: {
    short: "p",
    long: new Set(["pid"]),
    positional: (token) => /^\d+$/.test(token),
  },
  taskset: {
    short: "cp",
    long: new Set(["cpu-list", "pid"]),
    // A mask is hexadecimal with an optional `0x` prefix (`taskset ff rm f`).
    positional: (token) =>
      /^(0x)?[0-9a-fA-F]+$/.test(token) || /^[0-9][0-9,-]*$/.test(token),
  },
  timeout: {
    short: "ks",
    long: new Set(["kill-after", "signal"]),
    positional: () => true,
  },
};

/**
 * Drops a wrapper and its options from `tokens`, leaving the command it runs
 * (`sudo -u www rm f` → `rm f`); a wrapper with no command after it
 * (`sudo -v`, bare `env`) is left as itself.
 */
function unwrapWrapper(tokens: string[]): boolean {
  const name = tokens[0] ?? "";
  const spec = Object.hasOwn(WRAPPER_TAKES, name)
    ? WRAPPER_TAKES[name]
    : undefined;
  if (!spec || tokens.length < 2) return false;
  let i = 1;
  for (; i < tokens.length; i++) {
    const token = tokens[i]!;
    if (token === "--") {
      i++;
      break;
    }
    if (token.startsWith("--")) {
      const name = token.slice(2).split("=", 1)[0]!;
      if (!token.includes("=") && spec.long.has(name)) i++;
      continue;
    }
    if (token.startsWith("-") && token.length > 1) {
      const letters = token.slice(1);
      for (let j = 0; j < letters.length; j++) {
        if (!spec.short.includes(letters[j]!)) continue;
        if (j === letters.length - 1) i++;
        break;
      }
      continue;
    }
    break;
  }
  if (spec.positional && i < tokens.length && spec.positional(tokens[i]!)) i++;
  if (i >= tokens.length) return false;
  tokens.splice(0, i);
  return true;
}

/**
 * Whether `time` writes its report to a file (`time -o timing.log ls`):
 * unwrapping would discard the option, but the file is written either way.
 * GNU time treats `-` as a literal filename here, not stdout.
 */
function timeWritesOutput(tokens: readonly string[]): boolean {
  for (let i = 1; i < tokens.length; i++) {
    const token = tokens[i]!;
    if (token === "--") return false;
    if (token.startsWith("--")) {
      const eq = token.indexOf("=");
      const name = eq === -1 ? token.slice(2) : token.slice(2, eq);
      if (name === "output") {
        const value = eq === -1 ? tokens[i + 1] : token.slice(eq + 1);
        return value !== undefined && value !== "";
      }
      if (name === "format" && eq === -1) i++;
      continue;
    }
    if (token.startsWith("-") && token.length > 1) {
      // In a cluster, `f` and `o` each take the rest of the word as their
      // value (`-fo` sets format `o`; `-of` names output file `f`).
      const letters = token.slice(1);
      for (let j = 0; j < letters.length; j++) {
        const letter = letters[j]!;
        if (letter === "o") {
          const value =
            j === letters.length - 1 ? tokens[i + 1] : letters.slice(j + 1);
          return value !== undefined;
        }
        if (letter === "f") {
          if (j === letters.length - 1) i++;
          break;
        }
      }
      continue;
    }
    return false;
  }
  return false;
}

/** Splits an `env -S` value the way `env` does: quoted spans stay one word. */
function splitEnvWords(value: string): string[] {
  const words: string[] = [];
  let word = "";
  let started = false;
  for (let i = 0; i < value.length; i++) {
    const c = value[i]!;
    if (c === " " || c === "\t" || c === "\n") {
      if (started) words.push(word);
      word = "";
      started = false;
    } else if (c === "'") {
      started = true;
      const close = value.indexOf("'", i + 1);
      word += close === -1 ? value.slice(i + 1) : value.slice(i + 1, close);
      i = close === -1 ? value.length : close;
    } else if (c === '"') {
      started = true;
      for (i++; i < value.length && value[i] !== '"'; i++) {
        if (value[i] === "\\" && i + 1 < value.length) i++;
        word += value[i];
      }
    } else if (c === "\\" && i + 1 < value.length) {
      started = true;
      word += value[++i];
    } else {
      started = true;
      word += c;
    }
  }
  if (started) words.push(word);
  return words;
}

/**
 * Replaces `env -S 'touch made'` with the command its split string names:
 * the value is the command, so consuming it as an option value would leave
 * `env` itself, which only prints. Words after the value stay after it.
 */
function splitEnvString(tokens: string[]): boolean {
  if (tokens[0] !== "env") return false;
  for (let i = 1; i < tokens.length; i++) {
    const token = tokens[i]!;
    if (token === "--") return false;
    let value: string | undefined;
    let end = i + 1;
    if (token === "-S" || token === "--split-string") {
      value = tokens[i + 1];
      end = i + 2;
    } else if (token.startsWith("--split-string=")) {
      value = token.slice("--split-string=".length);
    } else if (/^-[a-zA-Z]+$/.test(token)) {
      // In a cluster, `S`, `u` and `C` each take the rest of the word as
      // their value (`-uFOO`), or the next word when they end it.
      const letters = token.slice(1);
      for (let j = 0; j < letters.length; j++) {
        const letter = letters[j]!;
        if (letter !== "S" && letter !== "u" && letter !== "C") continue;
        const attached = letters.slice(j + 1);
        if (letter === "S") {
          value = attached === "" ? tokens[i + 1] : attached;
          if (attached === "") end = i + 2;
        } else if (attached === "") {
          i++;
        }
        break;
      }
      if (value === undefined) continue;
    } else if (token === "--unset" || token === "--chdir") {
      i++;
      continue;
    } else if (token.startsWith("--unset=") || token.startsWith("--chdir=")) {
      continue;
    } else {
      return false;
    }
    if (value === undefined) return false;
    // The token still carries its shell quotes; `env` sees the value with
    // that one layer removed, then splits what remains.
    const unquoted =
      value.length >= 2 && value.startsWith("'") && value.endsWith("'")
        ? value.slice(1, -1)
        : value.length >= 2 && value.startsWith('"') && value.endsWith('"')
          ? value.slice(1, -1).replace(/\\(["\\$`])/g, "$1")
          : value;
    const words = splitEnvWords(unquoted);
    if (words.length === 0) return false;
    tokens.splice(0, end, ...words);
    return true;
  }
  return false;
}
const RUNNER_VERBS = new Set(["npx", "pnpx", "bunx", "uvx"]);
/** Package managers' subcommands that run a package's program: `pnpm exec`, `yarn dlx`, `bun x`. */
const RUNNER_SUBCOMMANDS: Record<string, ReadonlySet<string>> = {
  pnpm: new Set(["exec", "dlx"]),
  yarn: new Set(["exec", "dlx"]),
  npm: new Set(["exec"]),
  bun: new Set(["x"]),
};
/** A runner's options that take the next word: the package to install (`npx -p wrangler wrangler …`). */
const RUNNER_TAKES = new Set(["-p", "--package", "-c", "--call"]);

/**
 * The program a package runner runs, and its words (`npx --no-install
 * wrangler@4 deployments list` → `wrangler deployments list`), or none when
 * the words aren't a runner's.
 */
function programOf(tokens: readonly string[]): string[] | undefined {
  const [first = "", second = ""] = tokens;
  const name = first.split("/").pop()!;
  let i: number;
  if (RUNNER_VERBS.has(name)) i = 1;
  else if (
    Object.hasOwn(RUNNER_SUBCOMMANDS, name) &&
    RUNNER_SUBCOMMANDS[name]!.has(second)
  )
    i = 2;
  else return undefined;
  while (i < tokens.length && tokens[i]!.startsWith("-")) {
    if (tokens[i] === "--") {
      i++;
      break;
    }
    i += RUNNER_TAKES.has(tokens[i]!) ? 2 : 1;
  }
  const program = tokens[i];
  if (!program) return undefined;
  // A package spec's version (`wrangler@4`, `@scope/cli@1.2`) isn't the program's name.
  return [program.replace(/(?<=.)@[^/]*$/, ""), ...tokens.slice(i + 1)];
}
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
        flags[0] === "-V" ||
        flags[0] === "-v"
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
  // A program given only a version or help flag prints and exits (`node -v`, `rm --version`).
  if (
    flags.length === 1 &&
    SOLE_READ_FLAGS.has(flags[0]!) &&
    !(flags[0] === "-v" && V_IS_VERBOSE.has(cmd))
  )
    return true;
  // `kubectl version`, `npm version`; `changeset version` bumps versions instead.
  if (flags.length === 1 && flags[0] === "version" && !VERSION_BUMPERS.has(cmd))
    return true;
  if (EDIT_VERBS.has(cmd)) return false;
  return flags.find((t) => !t.startsWith("-")) === "help";
}

/** Programs whose `-v` means verbose, so `pytest -v` runs the suite; their `--version` still reads. */
const V_IS_VERBOSE = new Set([
  "pytest",
  "py.test",
  "python",
  "python2",
  "python3",
  "vitest",
  "jest",
  "mocha",
  "go",
  "make",
  "rsync",
  "tar",
  "ssh",
  "curl",
]);
const SOLE_READ_FLAGS = new Set([
  "-v",
  "-V",
  "--version",
  "-h",
  "--help",
  "-help",
]);
/** Tools whose `version` subcommand writes new versions rather than printing their own. */
const VERSION_BUMPERS = new Set([
  "changeset",
  "changesets",
  "lerna",
  "standard-version",
  "release-it",
  "poetry",
  "nx",
  "rush",
]);

/** Subcommands that by convention only look, in any CLI: `ant auth status`, `vercel ls`, `kubectl describe`. */
const CONVENTIONAL_READS = new Set([
  "status",
  "whoami",
  "help",
  "list",
  "ls",
  "show",
  "view",
  "info",
  "describe",
]);
/** Subcommands that act: one before a read word makes what follows its arguments (`docker run img ls`). */
const ACTS = new Set([
  "run",
  "exec",
  "start",
  "stop",
  "restart",
  "kill",
  "apply",
  "deploy",
  "delete",
  "del",
  "rm",
  "remove",
  "destroy",
  "create",
  "add",
  "set",
  "update",
  "upgrade",
  "install",
  "uninstall",
  "push",
  "pull",
  "publish",
  "release",
  "rollback",
  "promote",
  "login",
  "logout",
  "put",
  "patch",
  "edit",
  "scale",
  "cp",
  "mv",
  "sync",
  "build",
  "up",
  "down",
  "reset",
  "revoke",
  "rotate",
  "import",
  "export",
  "upload",
  "download",
  "init",
  "enable",
  "disable",
  "link",
  "unlink",
  "merge",
  "cancel",
  "purge",
  "prune",
  "clean",
  "tag",
  "write",
  "send",
  "invoke",
  "call",
  "trigger",
  "execute",
  "eval",
  "attach",
  "ssh",
  "serve",
  "dev",
  "rename",
  "archive",
  "drain",
  "cordon",
  "label",
  "annotate",
  "expose",
  "rollout",
  "replace",
  "port-forward",
  "proxy",
  "commit",
]);
/** An action named with its object (`delete-bucket`, `set-context`). */
const ACTS_ON =
  /^(?:delete|create|put|update|set|start|stop|run|terminate|invoke|send|deploy|attach|detach|modify|reset|restore|remove|add|enable|disable|tag|untag|upload|import|export|register|deregister|rotate|revoke|cancel|copy|restart|reboot|execute)-/;
/** Programs whose words are a script, another command or a task, not a CLI's subcommands. */
const RUNS_OTHERS = new Set([
  "sh",
  "bash",
  "zsh",
  "fish",
  "dash",
  "ksh",
  "node",
  "python",
  "python2",
  "python3",
  "ruby",
  "php",
  "lua",
  "deno",
  "tsx",
  "ts-node",
  "osascript",
  "eval",
  "source",
  ".",
  "ssh",
  "xargs",
  "parallel",
  "nohup",
  "nice",
  "watch",
  "make",
  "just",
  "rake",
  "task",
  "gradle",
  "gradlew",
  "mvn",
  "npx",
  "pnpx",
  "bunx",
  "uvx",
]);

interface KnownCli {
  /** Words that act in this CLI though other CLIs read with them (`jj describe` sets a description). */
  acts?: ReadonlySet<string>;
  /** Words that read in this CLI besides the conventional ones (a RegExp tests a word; a string with spaces is a path the words start with). */
  reads?: (string | RegExp)[];
  takes?: { short: string; long: ReadonlySet<string> };
  /** Only its first word (or a path) names what it does: a read word later is an argument (`launchctl setenv K print`). */
  first?: true;
  /** First words that name a group of commands, not an action (`gcloud run services list`). */
  groups?: ReadonlySet<string>;
  /** How many words in a read word may come (default 3). */
  depth?: number;
}
const KNOWN_CLIS: Record<string, KnownCli> = {
  ant: {
    reads: ["retrieve", "auth print-credentials"],
    takes: { short: "", long: new Set(["profile", "format"]) },
  },
  kubectl: {
    reads: [
      "get",
      "logs",
      "top",
      "explain",
      "api-resources",
      "api-versions",
      "cluster-info",
      "current-context",
      "get-contexts",
      "get-clusters",
      "can-i",
    ],
    takes: {
      short: "nlocLs",
      long: new Set([
        "namespace",
        "context",
        "cluster",
        "user",
        "kubeconfig",
        "selector",
        "output",
        "container",
        "server",
        "token",
      ]),
    },
  },
  vercel: {
    reads: ["inspect", "logs"],
    takes: {
      short: "tSA",
      long: new Set([
        "scope",
        "token",
        "cwd",
        "team",
        "local-config",
        "global-config",
      ]),
    },
  },
  wrangler: {
    reads: [
      "tail",
      "whoami",
      "kv key get",
      "kv:key get",
      "kv key list",
      "kv:key list",
      "deployments list",
      "deployments status",
      "versions list",
      "versions view",
    ],
    takes: { short: "ce", long: new Set(["config", "env", "cwd"]) },
  },
  gcloud: {
    groups: new Set(["run", "deploy", "builds"]),
    depth: 4,
    reads: [
      "config get-value",
      "config get",
      "logging read",
      "auth print-access-token",
      "auth print-identity-token",
    ],
    takes: {
      short: "",
      long: new Set([
        "project",
        "account",
        "configuration",
        "format",
        "filter",
        "region",
        "zone",
        "limit",
        "impersonate-service-account",
        "verbosity",
      ]),
    },
  },
  aws: {
    // `get-object` and the like write the outfile they name.
    reads: [
      /^(?:list|describe)-[a-z0-9-]+$/,
      /^get-(?!(?:object|object-torrent|export|sdk|job-output|media)$)[a-z0-9-]+$/,
      "configure list",
      "configure get",
    ],
    takes: {
      short: "",
      long: new Set([
        "profile",
        "region",
        "output",
        "query",
        "endpoint-url",
        "color",
        "ca-bundle",
        "cli-read-timeout",
        "cli-connect-timeout",
        "cli-binary-format",
      ]),
    },
  },
  tailscale: {
    first: true,
    reads: [
      "status",
      "ip",
      "version",
      "whois",
      "netcheck",
      "ping",
      "licenses",
      "serve status",
      "funnel status",
      "dns status",
      "dns query",
      "exit-node list",
      "lock status",
      "lock log",
    ],
    takes: { short: "", long: new Set(["socket"]) },
  },
  launchctl: {
    first: true,
    reads: [
      "list",
      "print",
      "print-cache",
      "print-disabled",
      "blame",
      "getenv",
      "managername",
      "managerpid",
      "manageruid",
      "hostinfo",
    ],
  },
  defaults: {
    first: true,
    reads: ["read", "read-type", "domains", "find", "help"],
  },
  diskutil: {
    first: true,
    reads: [
      "list",
      "info",
      "activity",
      "listFilesystems",
      "apfs list",
      "cs list",
      "ar list",
    ],
  },
  docker: {
    first: true,
    reads: [
      "ps",
      "images",
      "inspect",
      "logs",
      "top",
      "port",
      "history",
      "stats",
      "diff",
      "info",
      "search",
      "container ls",
      "container list",
      "container ps",
      "container inspect",
      "container logs",
      "container top",
      "container port",
      "container stats",
      "image ls",
      "image list",
      "image inspect",
      "image history",
      "network ls",
      "network inspect",
      "volume ls",
      "volume inspect",
      "context ls",
      "context show",
      "context inspect",
      "system df",
      "system info",
      "compose ps",
      "compose ls",
      "compose logs",
      "compose images",
      "compose top",
      "compose version",
      "buildx ls",
      "manifest inspect",
    ],
    takes: {
      short: "Hclfp",
      long: new Set([
        "host",
        "context",
        "config",
        "log-level",
        "file",
        "project-name",
        "project-directory",
        "env-file",
        "filter",
        "format",
      ]),
    },
  },
  jj: {
    first: true,
    acts: new Set(["describe", "desc"]),
    reads: [
      "log",
      "diff",
      "st",
      "evolog",
      "obslog",
      "interdiff",
      "root",
      "op log",
      "op show",
      "operation log",
      "operation show",
      "bookmark list",
      "branch list",
      "tag list",
      "file list",
      "file show",
      "file annotate",
      "config get",
      "config list",
      "workspace list",
      "workspace root",
      "git remote list",
    ],
    takes: {
      short: "R",
      long: new Set([
        "repository",
        "at-operation",
        "at-op",
        "color",
        "config",
        "config-toml",
        "config-file",
      ]),
    },
  },
  brew: {
    reads: ["outdated", "config", "doctor", "deps", "uses", "leaves", "desc"],
  },
};
const NO_VALUES = { short: "", long: new Set<string>() };

/**
 * A CLI command read by convention: a read when one of its first subcommand
 * words only looks (`ant auth status`, `vercel env ls`, `kubectl get pods`)
 * and no word before it acts. Undefined when unsure.
 */
function conventionalRole(tokens: string[]): Role | undefined {
  const program = tokens[0]!;
  const cmd = program.split("/").pop()!;
  // A script (`./deploy.sh status`) or a program that runs others: its words aren't subcommands.
  if (program.includes("/") || cmd.includes(".") || RUNS_OTHERS.has(cmd))
    return undefined;
  const known = Object.hasOwn(KNOWN_CLIS, cmd) ? KNOWN_CLIS[cmd] : undefined;
  const { words } = optionsOf(
    tokens.slice(1).map(shellWord),
    known?.takes ?? NO_VALUES,
  );
  const paths = (known?.reads ?? []).filter(
    (read): read is string => typeof read === "string" && read.includes(" "),
  );
  const said = `${words.join(" ")} `;
  if (paths.some((path) => said.startsWith(`${path} `))) return "read";
  for (const [i, word] of words
    .slice(0, known?.first ? 1 : (known?.depth ?? 3))
    .entries()) {
    if (i === 0 && known?.groups?.has(word)) continue;
    if (ACTS.has(word) || ACTS_ON.test(word) || known?.acts?.has(word))
      return undefined;
    if (
      CONVENTIONAL_READS.has(word) ||
      known?.reads?.some((read) =>
        typeof read === "string" ? read === word : read.test(word),
      )
    )
      return "read";
  }
  return undefined;
}
/** A short option cluster that holds one of `letters` (`-qc` holds `c`). */
const hasShort = (args: readonly string[], letters: string) =>
  args.some(
    (t) =>
      /^-[A-Za-z0-9]+$/.test(t) &&
      [...t.slice(1)].some((c) => letters.includes(c)),
  );

const SCUTIL_READS = new Set(["--get", "--dns", "--proxy", "-r", "--nwi"]);
const IFCONFIG_SHOWS = /^-[aludLmrvs]+$/;
const CODESIGN_LOOKS =
  /^(?:-[dvR]+|--display|--verify|--verbose(?:=\d+)?|--deep|--strict|--check-notarization)$/;
const SPCTL_CHANGES =
  /^--(?:add|remove|enable|disable|master-|global-|reset-default|label)/;
const PKGUTIL_READS = new Set([
  "--pkgs",
  "--packages",
  "--pkgs-plist",
  "--files",
  "--pkg-info",
  "--pkg-info-plist",
  "--file-info",
  "--file-info-plist",
  "--export-plist",
  "--payload-files",
  "--check-signature",
  "--pkg-groups",
  "--groups",
  "--groups-plist",
  "--group-pkgs",
]);
const PKGUTIL_WRITES = new Set([
  "--forget",
  "--learn",
  "--expand",
  "--expand-full",
  "--flatten",
  "--bom",
]);
const SECURITY_READS = new Set([
  "dump-keychain",
  "show-keychain-info",
  "dump-trust-settings",
  "verify-cert",
]);
/** These print the keychain list, or set it with `-s`. */
const SECURITY_KEYCHAINS = new Set([
  "list-keychains",
  "default-keychain",
  "login-keychain",
]);

/**
 * System tools judged by their flags and words: a read when they only look
 * (`ipconfig getifaddr en0`, `sysctl -n hw.ncpu`, `ifconfig en0`), neutral
 * when they change a setting (`sysctl -w`, `ifconfig en0 down`). Undefined
 * for other programs.
 */
function systemRole(cmd: string, args: string[]): Role | undefined {
  const words = args.filter((t) => !t.startsWith("-"));
  const reads = (looks: boolean): Role => (looks ? "read" : "neutral");
  switch (cmd) {
    case "hostname":
      // A name, or `-F file`/`-b`, sets it.
      return reads(
        words.length === 0 &&
          !hasShort(args, "Fb") &&
          !args.some((t) => t === "--file" || t === "--boot"),
      );
    case "ipconfig":
      return reads(
        /^get[a-z0-9]*$/.test(words[0] ?? "") || words[0] === "ifcount",
      );
    case "scutil":
      return reads(
        SCUTIL_READS.has(args[0] ?? "") ||
          (args[0] === "--nc" &&
            ["list", "status", "show"].includes(args[1] ?? "")),
      );
    case "networksetup":
      return reads(
        /^-(?:get|list)/.test(args[0] ?? "") ||
          ["-printcommands", "-version", "-help"].includes(args[0] ?? ""),
      );
    case "ifconfig":
      // An interface alone shows it; anything after it (`down`, `inet 10.0.0.2`) sets it.
      return reads(
        words.length <= 1 &&
          args.every((t) => !t.startsWith("-") || IFCONFIG_SHOWS.test(t)),
      );
    case "sysctl":
      return reads(
        !args.some(
          (t) =>
            t.includes("=") ||
            t === "--write" ||
            t === "--load" ||
            t === "--system",
        ) && !hasShort(args, "wpf"),
      );
    case "top":
      // Logging (`-l 1`) or batch mode (`-b -n 1`) prints and exits.
      return reads(
        hasShort(args, "l") || (hasShort(args, "b") && hasShort(args, "n")),
      );
    case "ping":
    case "ping6":
      return reads(hasShort(args, "c"));
    case "arp":
      return reads(
        !hasShort(args, "dsSf") &&
          !args.some(
            (t) => t === "--delete" || t === "--set" || t === "--file",
          ),
      );
    case "route":
      // `-f` flushes the routing table, alone or before a command.
      return reads(
        !hasShort(args, "f") &&
          (words.length === 0 || words[0] === "get" || words[0] === "show"),
      );
    case "pmset":
      return reads(args[0] === "-g");
    case "codesign":
      // `-d --entitlements out.plist` writes the entitlements to that file; `-` is stdout.
      return reads(
        args.some((t) => /^(?:-[dvR]+|--display|--verify)$/.test(t)) &&
          args.every(
            (t, i) =>
              CODESIGN_LOOKS.test(t) ||
              !t.startsWith("-") ||
              t === "-" ||
              (t.startsWith("--entitlements") &&
                ["-", ":-"].includes(
                  t.includes("=") ? t.split("=")[1]! : (args[i + 1] ?? ""),
                )) ||
              t === "--xml" ||
              t === "--der",
          ),
      );
    case "spctl":
      return reads(
        args.some((t) => /^(?:-a[v]*|--assess|--status)$/.test(t)) &&
          !args.some((t) => SPCTL_CHANGES.test(t)),
      );
    case "pkgutil":
      return reads(
        args.some((t) => PKGUTIL_READS.has(t)) &&
          !args.some((t) => PKGUTIL_WRITES.has(t)),
      );
    case "security": {
      // `find-generic-password -w` prints a secret, but changes nothing.
      const sub = words[0] ?? "";
      return reads(
        /^find-/.test(sub) ||
          SECURITY_READS.has(sub) ||
          (SECURITY_KEYCHAINS.has(sub) && !args.includes("-s")) ||
          (sub === "authorizationdb" && words[1] === "read"),
      );
    }
  }
  return undefined;
}
/** Builtins that set or print variables, changing no file: `export X=$(…)`, `local x`. */
const DECLARES = new Set(["export", "local", "readonly", "declare", "typeset"]);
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

const NO_TAKES: ReadonlySet<string> = new Set();
/** Options that take the next word, for counting a command's bare words. */
const UNIQ_TAKES = new Set([
  "-f",
  "-s",
  "-w",
  "--skip-fields",
  "--skip-chars",
  "--check-chars",
]);
const ZIP_TAKES = new Set(["-b", "-n", "-P", "-t"]);
const RSYNC_TAKES = new Set([
  "-e",
  "-f",
  "-M",
  "--rsync-path",
  "--exclude",
  "--include",
  "--files-from",
  "--log-file",
  "--write-batch",
  "--only-write-batch",
  "--out-format",
  "--timeout",
  "--contimeout",
  "--bwlimit",
  "--max-size",
  "--min-size",
  "--chmod",
  "--chown",
  "--password-file",
  "--port",
  "--address",
  "--temp-dir",
  "--compare-dest",
  "--copy-dest",
  "--link-dest",
  "--backup-dir",
  "--suffix",
  "--filter",
  "--remote-option",
]);
/** Ruff options that take the next word and may precede the subcommand. */
const RUFF_GLOBAL_TAKES = new Set(["--config", "--cache-dir"]);
/** Black options that take the next word, so it isn't counted as a file. */
const BLACK_TAKES = new Set([
  "-c",
  "--code",
  "-l",
  "--line-length",
  "-t",
  "--target-version",
  "--workers",
  "--config",
  "--exclude",
  "--include",
  "--force-exclude",
  "--extend-exclude",
  "--stdin-filename",
  "--cache-dir",
]);
/** openssl subcommands that print unless `-out` names a file. */
const OPENSSL_READS = new Set([
  "enc",
  "dgst",
  "rand",
  "passwd",
  "genrsa",
  "genpkey",
  "x509",
  "req",
  "pkey",
  "pkeyutl",
  "smime",
  "cms",
  "pkcs12",
  "crl",
  "verify",
  "version",
  "help",
  "list",
]);
const GPG_EDITS = new Set([
  "encrypt",
  "symmetric",
  "sign",
  "detach-sign",
  "clearsign",
  "gen-key",
  "generate-key",
  "full-gen-key",
  "quick-gen-key",
  "quick-generate-key",
  "quick-lsign-key",
  "quick-add-key",
  "quick-add-uid",
  "quick-revoke-uid",
  "quick-set-expire",
  "quick-set-primary-uid",
  "quick-revoke-sig",
  "import",
  "receive-keys",
  "fetch-keys",
  "refresh-keys",
  "import-ownertrust",
  "update-trustdb",
  "check-trustdb",
  "sign-key",
  "quick-sign-key",
  "lsign-key",
  "change-passphrase",
  "delete-keys",
  "delete-secret-keys",
  "delete-secret-and-public-keys",
  "edit-key",
]);
/** ruff subcommands other than `check` and `format`, which only report or serve. */
const RUFF_SUBCOMMANDS = new Set([
  "check",
  "format",
  "rule",
  "config",
  "version",
  "help",
  "clean",
  "server",
  "analyze",
]);
const GPG_READS = new Set([
  "decrypt",
  "verify",
  "list-keys",
  "list-secret-keys",
  "list-packets",
  "check-signatures",
  "export",
  "export-secret-keys",
  "export-ownertrust",
  "fingerprint",
  "print-md",
  "print-mds",
  "version",
]);

/** The words of `args` that aren't options, counting `-` as a word (`zip - …`). */
function bareWords(
  args: readonly string[],
  takes: ReadonlySet<string>,
): string[] {
  const words: string[] = [];
  for (let i = 0; i < args.length; i++) {
    const t = args[i]!;
    if (t === "--") {
      words.push(...args.slice(i + 1));
      break;
    }
    if (takes.has(t)) i++;
    else if (t === "-" || !t.startsWith("-")) words.push(t);
  }
  return words;
}

/** `tar`'s role from its mode: listing reads, creating or extracting writes. */
function tarRole(args: readonly string[]): Role {
  let mode = "";
  let file: string | undefined;
  for (let i = 0; i < args.length; i++) {
    const t = args[i]!;
    // Old-style bundle first: `tar cf out.tar dir`, `tar tf in.tar`.
    if (i === 0 && /^[a-zA-Z]+$/.test(t)) {
      mode = t;
      if (t.includes("f")) file = args[i + 1];
      continue;
    }
    if (t === "--create") mode += "c";
    else if (t === "--extract" || t === "--get") mode += "x";
    else if (t === "--list") mode += "t";
    else if (t === "--append") mode += "r";
    else if (t === "--update") mode += "u";
    else if (t === "--delete") mode += "D";
    else if (t === "--diff" || t === "--compare") mode += "d";
    else if (t === "--concatenate") mode += "A";
    else if (t === "--to-stdout") mode += "O";
    else if (t.startsWith("--file=")) file = t.slice("--file=".length);
    else if (t === "--file" || t === "-f") file = args[i + 1];
    else if (/^-[a-zA-Z]+$/.test(t)) {
      // In a bundle, `f` takes the rest of the word as its file (`-cfout`).
      const letters = t.slice(1);
      const fAt = letters.indexOf("f");
      mode += fAt === -1 ? letters : letters.slice(0, fAt);
      if (fAt !== -1)
        file =
          fAt === letters.length - 1 ? args[i + 1] : letters.slice(fAt + 1);
    }
  }
  if (mode.includes("t") || mode.includes("d")) return "read";
  if (/[cxruAD]/.test(mode)) {
    // Extracting to stdout (`-O`, `--to-stdout`) writes no files.
    if (mode.includes("x") && mode.includes("O")) return "read";
    return mode.includes("c") && file === "-" ? "read" : "edit";
  }
  return "neutral";
}

/** `gpg`'s role: encrypting, signing and key changes write; decrypting prints. */
function gpgRole(args: readonly string[]): Role {
  // `-o` names an output file attached (`-oout`), in a cluster, or as the
  // next word; `-o -` writes to stdout instead.
  const writesOutput = args.some((t, i) => {
    if (t === "--output")
      return args[i + 1] !== undefined && args[i + 1] !== "-";
    if (t.startsWith("--output=")) return t.slice("--output=".length) !== "-";
    if (!/^-[a-zA-Z]+$/.test(t)) return false;
    const letters = t.slice(1);
    for (let j = 0; j < letters.length; j++) {
      const letter = letters[j]!;
      if (letter === "o") {
        const value =
          j === letters.length - 1 ? args[i + 1] : letters.slice(j + 1);
        return value !== undefined && value !== "-";
      }
      // `u`, `r` and `R` take the rest of the cluster as their value.
      if (letter === "u" || letter === "r" || letter === "R") return false;
    }
    return false;
  });
  if (writesOutput) return "edit";
  const longs = args
    .filter((t) => t.startsWith("--"))
    .map((t) => t.slice(2).split("=", 1)[0]!);
  if (longs.some((l) => GPG_EDITS.has(l))) return "edit";
  if (longs.some((l) => GPG_READS.has(l))) return "read";
  const shorts = args.filter((t) => /^-[a-zA-Z]+$/.test(t)).join("");
  if (/[ecsb]/.test(shorts)) return "edit";
  if (shorts.includes("d")) return "read";
  return "neutral";
}

/** One command's role, from its words; none for a bare keyword (`then`, `done`). */
function commandRole(words: string[]): Role | undefined {
  const tokens = [...words];
  /** Whether it sets a variable, which changes no file. */
  let assigns = false;
  // `command -v rm` only says where `rm` is.
  if (tokens[0] === "command" && /^-[vV]$/.test(tokens[1] ?? "")) return "read";
  for (let was = -1; was !== tokens.length;) {
    was = tokens.length;
    if (tokens[0]) tokens[0] = tokens[0].replace(/^[({!]+/, "");
    if (tokens[0] === "") tokens.shift();
    if (KEYWORDS.has(tokens[0] ?? "")) tokens.shift();
    while (/^[A-Za-z_]\w*=/.test(tokens[0] ?? "")) {
      tokens.shift();
      assigns = true;
    }
    if (tokens[0] === "time" && timeWritesOutput(tokens)) return "edit";
    splitEnvString(tokens);
    unwrapWrapper(tokens);
    // `npx --yes wrangler@4 …`, `pnpm exec tsc`: the program a package runner runs.
    const ran = programOf(tokens);
    if (ran) tokens.splice(0, tokens.length, ...ran);
  }
  const cmd = tokens[0]?.split("/").pop();
  // Only assignments (`x=1`, `f=$(…)`): a read, its substitutions commands of their own.
  if (!cmd) return assigns ? "read" : undefined;
  if (DECLARES.has(cmd)) return "read";
  // A loop's header only names its words; a substitution in them is a command of its own.
  if (cmd === "for" || cmd === "select") return "read";
  // `case WORD in`: matching changes no file; its arms (and a substitution in its word) are commands of their own.
  if (cmd === "case") return "read";
  if (isHelpInvocation(cmd, tokens.slice(1))) return "read";
  // `perl -pi -e '…' f`, `ruby -i -pe`: in place, whatever the code.
  if (
    (cmd === "perl" || cmd === "ruby") &&
    tokens.some((t) => /^-[lnpaswTt0-9]*i/.test(t))
  )
    return "edit";
  // `awk -i inplace '…' f` rewrites its files; a plain `awk` only prints.
  if (
    cmd === "awk" &&
    tokens.some(
      (t, i) =>
        ((t === "-i" || t === "--include") && tokens[i + 1] === "inplace") ||
        t === "--include=inplace" ||
        t === "-iinplace",
    )
  )
    return "edit";
  const inline = inlineCodeOf(tokens);
  if (inline) return codeRole(inline.language, inline.code);
  // `mktemp -u` only prints the name it would create.
  if (cmd === "mktemp") {
    return tokens.some(
      (t) =>
        t === "--dry-run" ||
        (/^-[a-zA-Z]*u/.test(t) && !/^-[a-zA-Z]*[pt][a-zA-Z]*u/.test(t)),
    )
      ? "read"
      : "edit";
  }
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
  // A stream filter reads unless an option names a file to write.
  if (cmd === "base64") {
    return tokens.some(
      (t) => /^-[a-zA-Z]*o/.test(t) || t.startsWith("--output"),
    )
      ? "edit"
      : "read";
  }
  if (cmd === "gunzip" || cmd === "gzip" || cmd === "bunzip2" || cmd === "xz") {
    // `-t`/`-l` only test or list the archive; they write nothing.
    // Operands after `--` and values of options that take one don't count.
    const takesValue = new Set([
      "-S",
      "--suffix",
      "-F",
      "--format",
      "-C",
      "--check",
      "-T",
      "--threads",
    ]);
    let toStdout = false;
    let files = 0;
    for (let i = 1; i < tokens.length; i++) {
      const t = tokens[i]!;
      if (t === "--") {
        // Everything after `--` is a file operand, dash-prefixed or not.
        files += tokens.length - i - 1;
        break;
      }
      if (takesValue.has(t)) i++;
      else if (/^-[a-z]*[tl]/.test(t) || t === "--test" || t === "--list")
        return "read";
      else if (
        /^-[a-zA-Z]*c/.test(t) ||
        t === "--stdout" ||
        t === "--to-stdout"
      )
        toStdout = true;
      else if (!t.startsWith("-")) files++;
    }
    return toStdout || files === 0 ? "read" : "edit";
  }
  if (cmd === "sort") {
    return tokens.some(
      (t) => t === "-o" || t.startsWith("-o") || t.startsWith("--output"),
    )
      ? "edit"
      : "read";
  }
  // `uniq in out` writes its second file; one file (or none) only prints.
  if (cmd === "uniq") {
    return bareWords(tokens.slice(1), UNIQ_TAKES).length >= 2 ? "edit" : "read";
  }
  if (cmd === "shuf") {
    return tokens.some(
      (t) => t === "-o" || /^-[a-zA-Z]*o/.test(t) || t.startsWith("--output"),
    )
      ? "edit"
      : "read";
  }
  // `wget` saves what it fetches unless told to print it or only check it.
  if (cmd === "wget") {
    const args = tokens.slice(1);
    // URLs may come from an input file instead of the command line.
    const hasInputFile = args.some(
      (t, i) =>
        ((t === "--input-file" || t === "-i") && args[i + 1] !== undefined) ||
        /^--input-file=.+$/.test(t) ||
        /^-i.+$/.test(t),
    );
    if (!hasInputFile && !args.some((t) => !t.startsWith("-")))
      return "neutral";
    // A log or cookie file is written even when `--spider` only checks.
    const logsToFile = args.some((t, i) => {
      if (
        t === "-o" ||
        t === "-a" ||
        t === "--output-file" ||
        t === "--append-output"
      )
        return args[i + 1] !== undefined && args[i + 1] !== "-";
      if (t === "--save-cookies") return args[i + 1] !== undefined;
      if (t.startsWith("--save-cookies="))
        return t.slice("--save-cookies=".length) !== "";
      const attached = /^-[a-zA-Z]*[oa](.+)$/.exec(t);
      if (attached) return attached[1] !== "-";
      const long = /^--(?:output-file|append-output)=(.+)$/.exec(t);
      return long !== null && long[1] !== "-";
    });
    if (logsToFile) return "edit";
    if (args.some((t) => t === "--spider")) return "read";
    const toStdout = args.some(
      (t, i) =>
        /^-[a-zA-Z]*O-$/.test(t) ||
        ((t === "-O" || t === "--output-document") && args[i + 1] === "-") ||
        t === "--output-document=-",
    );
    return toStdout ? "read" : "edit";
  }
  if (cmd === "tar") return tarRole(tokens.slice(1));
  if (cmd === "unzip") {
    const args = tokens.slice(1);
    // `-d`/`-x`/`-O`/`-P` take the next word (or the rest of their own),
    // so a value like `-Zfoo` after `-d` is a directory, not ZipInfo mode.
    for (let i = 0; i < args.length; i++) {
      const t = args[i]!;
      if (t === "--") break;
      if (!/^-[a-zA-Z]/.test(t)) continue;
      const letters = t.slice(1);
      const head = letters.split(/[dxOP]/, 1)[0]!;
      if (/[lvptzZ]/.test(head)) return "read";
      if (/[dxOP]$/.test(letters)) i++;
    }
    return "edit";
  }
  if (cmd === "zip") {
    const args = tokens.slice(1);
    // Option values and operands after `--` aren't switches themselves.
    const dashDash = args.indexOf("--");
    const switches = args.filter(
      (_t, i) =>
        (dashDash === -1 || i < dashDash) &&
        !(i > 0 && (ZIP_TAKES.has(args[i - 1]!) || args[i - 1] === "--out")),
    );
    // A log file is written even when `-sf` only previews the operation.
    if (switches.some((t) => /^-[a-zA-Z]*l[fa]/.test(t))) return "edit";
    // `-sf`/`-su`/`-sU` show the files to operate on and exit.
    if (
      switches.some(
        (t) => /^-[a-zA-Z]*s[fuU]-?$/.test(t) || t === "--show-files",
      )
    )
      return "read";
    // `-T` alone only tests the archive; with files to add it writes first.
    if (args.some((t) => t === "--test" || /^-[a-zA-Z]*T/.test(t)))
      return bareWords(args, ZIP_TAKES).length >= 2 ? "edit" : "read";
    return bareWords(args, ZIP_TAKES)[0] === "-" ? "read" : "edit";
  }
  if (cmd === "7z" || cmd === "7za" || cmd === "7zr") {
    const sub7 = tokens.slice(1).find((t) => !t.startsWith("-"));
    if (sub7 === "l" || sub7 === "t" || sub7 === "i" || sub7 === "h")
      return "read";
    if (
      sub7 === "a" ||
      sub7 === "x" ||
      sub7 === "e" ||
      sub7 === "d" ||
      sub7 === "u" ||
      sub7 === "rn"
    )
      return "edit";
    return "neutral";
  }
  if (cmd === "rsync") {
    const args = tokens.slice(1);
    const dashDash = args.indexOf("--");
    const beforeDashDash = (i: number) => dashDash === -1 || i < dashDash;
    if (args.some((t, i) => beforeDashDash(i) && t === "--daemon"))
      return "neutral";
    // One path lists it; a source and a destination copy between them.
    const words = bareWords(args, RSYNC_TAKES);
    if (words.length === 0) return "neutral";
    // A log or batch file is written even on a dry run.
    const writesFile = args.some(
      (t, i) =>
        beforeDashDash(i) &&
        (((t === "--log-file" ||
          t === "--write-batch" ||
          t === "--only-write-batch") &&
          args[i + 1] !== undefined) ||
          /^--(?:log-file|write-batch|only-write-batch)=.+$/.test(t)),
    );
    if (writesFile) return "edit";
    if (words.length === 1) return "read";
    return args.some(
      (t, i) =>
        beforeDashDash(i) &&
        !(i > 0 && RSYNC_TAKES.has(args[i - 1]!)) &&
        (t === "--dry-run" || t === "--list-only" || /^-[a-zA-Z]*n/.test(t)),
    )
      ? "read"
      : "edit";
  }
  // Only the `K/N` chunk forms print to stdout; a `-` prefix names the
  // chunk files, so every other split writes them.
  if (cmd === "split") {
    const args = tokens.slice(1);
    const number = args.find(
      (t, i) => (t === "-n" || t === "--number") && args[i + 1] !== undefined,
    );
    const value =
      number !== undefined
        ? args[args.indexOf(number) + 1]
        : args
            .map(
              (t) => /^--number=(.+)$/.exec(t)?.[1] ?? /^-n(.+)$/.exec(t)?.[1],
            )
            .find((v) => v !== undefined);
    return value !== undefined && /^(?:l\/|r\/)?\d+\/\d+$/.test(value)
      ? "read"
      : "edit";
  }
  if (cmd === "ar") {
    // The operation is the first argument, with or without a dash (`-rcs`, `m`).
    const op = (tokens[1] ?? "").replace(/^-/, "").replace(/\d/g, "");
    if (!/^[a-zA-Z]+$/.test(op)) return "neutral";
    if (/[rqdxsm]/.test(op)) return "edit";
    if (/[tp]/.test(op)) return "read";
    return "neutral";
  }
  if (cmd === "gpg" || cmd === "gpg2") return gpgRole(tokens.slice(1));
  if (cmd === "openssl") {
    const args = tokens.slice(1);
    // `-out -` (or `-out=-`) writes to stdout, not a file.
    const writesOut = args.some((t, i) => {
      if (t === "-out" || t === "--out" || t === "-keyout" || t === "--keyout")
        return args[i + 1] !== undefined && args[i + 1] !== "-";
      const eq = /^--?(?:key)?out=(.+)$/.exec(t);
      return eq !== null && eq[1] !== "-";
    });
    if (writesOut) return "edit";
    const subO = args.find((t) => !t.startsWith("-"));
    return subO && OPENSSL_READS.has(subO) ? "read" : "neutral";
  }
  if (cmd === "xattr") {
    const args = tokens.slice(1);
    if (args.some((t) => /^-[a-zA-Z]*[wdc]/.test(t))) return "edit";
    if (args.some((t) => /^-[a-zA-Z]*[lp]/.test(t))) return "read";
    return "neutral";
  }
  if (cmd === "crontab") {
    return tokens.some((t) => t === "-l" || t === "--list") ? "read" : "edit";
  }
  if (cmd === "defaults") {
    const words = bareWords(tokens.slice(1), NO_TAKES);
    const subD = words[0];
    if (subD === "write" || subD === "delete" || subD === "import")
      return "edit";
    if (subD === "export")
      return words[2] && words[2] !== "-" ? "edit" : "read";
    if (
      subD === "read" ||
      subD === "read-type" ||
      subD === "domains" ||
      subD === "find" ||
      subD === "help"
    )
      return "read";
    return "neutral";
  }
  // Formatters only report until a flag tells them to write (`eslint --fix`,
  // `prettier --write`); `black` and `rustfmt` write unless told to check.
  if (cmd === "eslint") {
    const args = tokens.slice(1);
    // An output file is written even when `--fix-dry-run` only reports fixes.
    if (args.some((t) => t === "-o" || t.startsWith("--output-file")))
      return "edit";
    if (args.some((t) => t === "--fix-dry-run")) return "read";
    return args.some((t) => t === "--fix") ? "edit" : "read";
  }
  if (cmd === "prettier") {
    return tokens.some((t) => t === "--write" || t === "-w") ? "edit" : "read";
  }
  if (cmd === "biome") {
    const args = tokens.slice(1);
    const subB = args.find((t) => !t.startsWith("-"));
    if (subB === "migrate" || subB === "init") return "edit";
    if (subB === "check" || subB === "format" || subB === "lint")
      return args.some((t) => t === "--write" || t === "--unsafe")
        ? "edit"
        : "read";
    return "neutral";
  }
  if (cmd === "ruff") {
    const args = tokens.slice(1);
    // A global option's value (`--config ruff.toml`) is not the subcommand.
    const subR = bareWords(args, RUFF_GLOBAL_TAKES)[0];
    if (subR === "format")
      return args.some((t) => t === "--check" || t === "--diff")
        ? "read"
        : "edit";
    if (subR === "clean") return "edit";
    // `ruff src` checks by default; a word that isn't a subcommand is a path.
    // `--unsafe-fixes` only permits fixes; `--fix`, `--fix-only`,
    // `--add-noqa` and `--output-file` write. `--diff` prints the fixes
    // instead of applying them, so it reads unless a report file is named.
    if (subR === "check" || subR === undefined || !RUFF_SUBCOMMANDS.has(subR)) {
      if (
        args.some(
          (t) => t === "--output-file" || t.startsWith("--output-file="),
        )
      )
        return "edit";
      if (args.some((t) => t === "--diff")) return "read";
      return args.some(
        (t) => t === "--fix" || t === "--fix-only" || t === "--add-noqa",
      )
        ? "edit"
        : "read";
    }
    return "neutral";
  }
  if (cmd === "black") {
    const args = tokens.slice(1);
    if (args.some((t) => t === "--check" || t === "--diff")) return "read";
    // `-c` and `-` format to stdout; any named file is rewritten in place.
    const files = bareWords(args, BLACK_TAKES).filter((w) => w !== "-");
    return files.length > 0 ? "edit" : "read";
  }
  if (cmd === "gofmt" || cmd === "shfmt") {
    return tokens.some((t) => /^-[a-zA-Z]*w/.test(t)) ? "edit" : "read";
  }
  if (cmd === "rustfmt") {
    const args = tokens.slice(1);
    if (args.some((t) => t === "--check")) return "read";
    return args.some(
      (t, i) =>
        (t === "--emit" && args[i + 1] === "stdout") || t === "--emit=stdout",
    )
      ? "read"
      : "edit";
  }
  if (cmd === "dprint") {
    const subD = tokens.slice(1).find((t) => !t.startsWith("-"));
    if (subD === "fmt") return "edit";
    if (subD === "check" || subD === "output-file-paths") return "read";
    return "neutral";
  }
  if (cmd === "stylua") {
    return tokens.some((t) => t === "--check") ? "read" : "edit";
  }
  // `date -s` sets the clock; it touches no file, but it doesn't only look.
  if (cmd === "date") {
    return tokens.some((t) => t === "-s" || t.startsWith("--set"))
      ? "neutral"
      : "read";
  }
  if (cmd === "plutil") {
    const args = tokens.slice(1);
    // `-o -` prints; `-o file` writes; with no `-o`, `-convert` and the
    // editing verbs rewrite the plist in place.
    const outAt = args.findIndex((t) => t === "-o" || t.startsWith("-o"));
    const output =
      outAt === -1
        ? undefined
        : args[outAt] === "-o"
          ? args[outAt + 1]
          : args[outAt]!.slice(2);
    if (output !== undefined) return output === "-" ? "read" : "edit";
    // `-create fmt file` writes the new plist; `-create fmt -` prints it.
    const createAt = args.indexOf("-create");
    if (createAt !== -1) {
      const target = args[createAt + 2];
      return target !== undefined && target !== "-" ? "edit" : "read";
    }
    if (
      args.some(
        (t) =>
          t === "-replace" ||
          t === "-insert" ||
          t === "-remove" ||
          t === "-convert",
      )
    )
      return "edit";
    if (args.some((t) => t === "-lint" || t === "-p" || t === "-extract"))
      return "read";
    return "neutral";
  }
  const sub = tokens.slice(1).find((t) => !t.startsWith("-"));
  const cli = cliRole(cmd, tokens) ?? systemRole(cmd, tokens.slice(1));
  if (cli) return cli;
  if (cmd === "git") return gitRole(tokens.slice(1));
  if (cmd === "pnpm" || cmd === "npm" || cmd === "yarn" || cmd === "bun") {
    if (sub === "config") {
      const words = tokens.slice(1).filter((t) => !t.startsWith("-"));
      return CONFIG_READS.has(words[1] ?? "") ? "read" : "neutral";
    }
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
    if (cmd === "brew" && BREW_PATHS.has(tokens[1] ?? "")) return "read";
    return sub && PKG_EDIT.has(sub)
      ? "edit"
      : (conventionalRole(tokens) ?? "neutral");
  }
  if (READ_VERBS.has(cmd)) return "read";
  return conventionalRole(tokens) ?? "neutral";
}

/** A command of a folded command: the lines it spans, its text, and its role when the caller knows better than its text. */
export interface PlacedCommand {
  line: number;
  endLine: number;
  text: string;
  role?: Role | undefined;
}

const OPENER = /^(?:(?:for|select|while|until|if|case)\s|[({](?:\s|$))|\$\($/;
/** The line that opens a command substitution laid over several lines (`f=$(`). */
const SUBSTITUTION_OPENER = /\$\($/;
const MIDDLE = /^(?:else|elif|then|do)(?:\W|$)/;
const CLOSER = /^(?:done|fi|esac|\}|\))(?:\W|$)/;
const CHANGES_DIRECTORY =
  /^(?:(?:[({!]|(?:then|do|else)\s)\s*)*(?:cd|pushd|popd)(?:\s|;|&|$)/;
const indentOf = (line: string) => line.length - line.trimStart().length;

/** The last line of the subshell or substitution `command` runs in, from its own text on: where its `)` closes. */
function groupEnd(lines: readonly string[], command: PlacedCommand): number {
  let depth = 0;
  let quote = "";
  for (let g = command.line; g < lines.length; g++) {
    const line = lines[g]!;
    const from =
      g === command.line
        ? Math.max(0, line.indexOf(command.text.replace(/^[\s({!]+/, "")))
        : 0;
    for (let i = from; i < line.length; i++) {
      const c = line[i]!;
      if (quote) {
        if (c === "\\" && quote === '"') i++;
        else if (c === quote) quote = "";
      } else if (c === "\\") i++;
      else if (c === "'" || c === '"') quote = c;
      else if (c === "(") depth++;
      else if (c === ")" && --depth < 0) return g;
    }
  }
  return lines.length - 1;
}

/** The line that closes the compound command opened on `opener`'s line, or -1. */
function closerOf(lines: readonly string[], opener: PlacedCommand): number {
  const head = lines[opener.line]!;
  if (!OPENER.test(head.trimStart())) return -1;
  const indent = indentOf(head);
  let end = opener.endLine + 1;
  for (; end < lines.length; end++) {
    const line = lines[end]!;
    if (!line.trim() || indentOf(line) > indent) continue;
    if (indentOf(line) === indent && MIDDLE.test(line.trimStart())) continue;
    break;
  }
  const close = lines[end];
  return close !== undefined &&
    indentOf(close) === indent &&
    CLOSER.test(close.trimStart())
    ? end
    : -1;
}

/**
 * The roles of a folded command's commands in context (`lines` is `fold`'s
 * output split at newlines; `commands` are on those lines, in order):
 *
 * - A `cd`, `pushd` or `popd` reads only when every command after it in its
 *   group reads too; one that a write or a build runs after is `"neutral"`,
 *   since that command depends on it.
 * - A loop, `if`, case or group laid over several lines takes the role of
 *   all it runs on its opening command: an edit when any edits, a read when
 *   every one reads, else neutral.
 * - `structure` holds its structure lines (`done`, `fi`, `else`, `esac`, a
 *   group's `)`), each with the index of the command on its opening line,
 *   whose role they share; `quiet`, those of the ones that read.
 */
export function rolesIn(
  lines: readonly string[],
  commands: readonly PlacedCommand[],
): {
  roles: Role[];
  quiet: Map<number, number>;
  structure: Map<number, number>;
} {
  const own = commands.map((command) => command.role ?? roleOf(command.text));
  const roles = own.map((role, i) => {
    const command = commands[i]!;
    if (role !== "read" || !CHANGES_DIRECTORY.test(command.text.trimStart()))
      return role;
    const last = groupEnd(lines, command);
    return commands.some(
      (later, j) => j > i && later.line <= last && own[j] !== "read",
    )
      ? "neutral"
      : role;
  });
  // A substitution laid over several lines takes the role of all it runs, so `f=$(`, its commands and its `)` read
  // alike; innermost first, so an outer one counts an inner one's.
  for (let i = commands.length - 1; i >= 0; i--) {
    const opener = commands[i]!;
    if (!SUBSTITUTION_OPENER.test(lines[opener.line]!)) continue;
    const end = closerOf(lines, opener);
    const inside = roles.filter(
      (_, j) => j > i && commands[j]!.line <= (end < 0 ? Infinity : end),
    );
    const all = [roles[i]!, ...inside];
    roles[i] = all.includes("edit")
      ? "edit"
      : all.every((role) => role === "read")
        ? "read"
        : "neutral";
  }
  // A loop, `if`, case or group laid over several lines reads as one: its opening command and its structure lines
  // (`done`, `fi`, `else`, `esac`, a group's `)`) take the role of all it runs, so it never shows split colours.
  const base = [...roles];
  const structure = new Map<number, number>();
  // Innermost first, so a nested block's `done` is its own, not the outer one's.
  for (let index = commands.length - 1; index >= 0; index--) {
    const opener = commands[index]!;
    const end = closerOf(lines, opener);
    if (end < 0) continue;
    const inside = commands
      .map((command, i) => ({ command, i }))
      .filter(
        ({ command }) => command.line >= opener.line && command.line <= end,
      );
    roles[index] = roleOfAll(inside.map(({ i }) => base[i]!));
    const covered = new Set<number>();
    for (const { command } of inside)
      for (let g = command.line; g <= command.endLine; g++) covered.add(g);
    for (let g = opener.line; g <= end; g++)
      if (!covered.has(g) && lines[g]!.trim() && !structure.has(g))
        structure.set(g, index);
  }
  const quiet = new Map(
    [...structure].filter(([, index]) => roles[index] === "read"),
  );
  return { roles, quiet, structure };
}

/** Roles as one: an edit when any edits, a read when every one reads, else neutral. */
const roleOfAll = (roles: readonly Role[]): Role =>
  roles.includes("edit")
    ? "edit"
    : roles.length > 0 && roles.every((role) => role === "read")
      ? "read"
      : "neutral";
