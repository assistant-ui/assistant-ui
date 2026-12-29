import { execFileSync } from "node:child_process";
import { describe, expect, it } from "vitest";
import { fold as foldCommand } from "./index.ts";

const fold = (command: string) => foldCommand(command).text;

const lines = (...l: string[]) => l.join("\n");

const LAYOUTS: [name: string, command: string, folded: string][] = [
  [
    "chains and lists",
    "cd apps/web && pnpm install && pnpm test 2>&1 | tail -20; echo done",
    lines(
      "cd apps/web &&",
      "  pnpm install &&",
      "  pnpm test 2>&1 |",
      "  tail -20;",
      "echo done",
    ),
  ],
  [
    "or, and a background job",
    "server & sleep 2 && curl localhost || exit 1",
    lines("server &", "sleep 2 &&", "  curl localhost ||", "  exit 1"),
  ],
  [
    "a for loop",
    'for f in *.ts; do wc -l "$f"; done',
    lines("for f in *.ts; do", '  wc -l "$f";', "done"),
  ],
  [
    "if and else",
    "if [ -f x ]; then echo yes; else echo no; fi",
    lines("if [ -f x ]; then", "  echo yes;", "else", "  echo no;", "fi"),
  ],
  [
    "elif",
    "if a; then b; elif c; then d; fi",
    lines("if a; then", "  b;", "elif c; then", "  d;", "fi"),
  ],
  [
    "a loop inside a pipeline",
    'cat f | while read l; do echo "$l"; done | sort',
    lines(
      "cat f |",
      "  while read l; do",
      '    echo "$l";',
      "  done |",
      "  sort",
    ),
  ],
  [
    "a brace group",
    "{ a; b; } 2>&1 | tee log",
    lines("{", "  a;", "  b;", "} 2>&1 |", "  tee log"),
  ],
  [
    "a subshell",
    "(cd x && make) && echo ok",
    lines("(cd x &&", "  make) &&", "  echo ok"),
  ],
  [
    "a subshell inside a chain",
    "test -d node_modules || (cd .. && pnpm install)",
    lines("test -d node_modules ||", "  (cd .. &&", "    pnpm install)"),
  ],
  [
    "a command substitution that runs a pipeline",
    'k=$(board add "Fix it" 2>&1 | grep -oE "AUI-[0-9]+"|head -1); echo $k',
    lines(
      "k=$(",
      '  board add "Fix it" 2>&1 |',
      '    grep -oE "AUI-[0-9]+"|',
      "    head -1",
      ");",
      "echo $k",
    ),
  ],
  [
    "a command substitution with one command, or quoted",
    'x=$(date) && cd "$(git rev-parse --show-toplevel | head -1)" && n=$(ls &>/dev/null)',
    lines(
      "x=$(date) &&",
      '  cd "$(git rev-parse --show-toplevel | head -1)" &&',
      "  n=$(ls &>/dev/null)",
    ),
  ],
  [
    "a substitution inside another command stays whole",
    "cd $(git rev-parse --show-toplevel | head -1) && find $(git ls-files | xargs dirname) -delete; export K=$(a | b)",
    lines(
      "cd $(git rev-parse --show-toplevel | head -1) &&",
      "  find $(git ls-files | xargs dirname) -delete;",
      "export K=$(a | b)",
    ),
  ],
  [
    "an assigned substitution with a here-string, a group or a # in a word",
    'x=$(tr a-z A-Z <<< "$v" | head -1); y=$(echo x#y | cat)',
    lines(
      "x=$(",
      '  tr a-z A-Z <<< "$v" |',
      "    head -1",
      ");",
      "y=$(",
      "  echo x#y |",
      "    cat",
      ")",
    ),
  ],
  [
    "an assigned substitution reading a descriptor stays whole",
    "x=$(cat <&3) && echo $x",
    lines("x=$(cat <&3) &&", "  echo $x"),
  ],
  [
    "an assigned substitution after an assignment prefix",
    "A=1 k=$(a | b)",
    lines("A=1 k=$(", "  a |", "    b", ")"),
  ],
  [
    "an assignment's substitution before a command stays whole",
    "SHA=$(a | b) make",
    lines("SHA=$(a | b) make"),
  ],
  [
    "a function",
    'f() { local x=$1; echo "$x"; }; f a',
    lines("f() {", "  local x=$1;", '  echo "$x";', "};", "f a"),
  ],
  [
    "quotes and escapes",
    `echo "a && b" 'c | d' e\\;f \\&\\& && echo "it's \\"x; y\\""`,
    lines(`echo "a && b" 'c | d' e\\;f \\&\\& &&`, `  echo "it's \\"x; y\\""`),
  ],
  [
    "command substitution and backticks",
    "x=$(git rev-parse HEAD && echo; true) && echo `date && whoami` ${y:-a;b}",
    lines(
      "x=$(",
      "  git rev-parse HEAD &&",
      "    echo;",
      "  true",
      ") &&",
      "  echo `date && whoami` ${y:-a;b}",
    ),
  ],
  [
    "process substitution and arithmetic",
    "diff <(sort a | uniq) <(sort b) || echo $((1 + (2 * 3))); for ((i=0; i<3; i++)); do echo $i; done",
    lines(
      "diff <(sort a | uniq) <(sort b) ||",
      "  echo $((1 + (2 * 3)));",
      "for ((i=0; i<3; i++)); do",
      "  echo $i;",
      "done",
    ),
  ],
  [
    "a [[ ]] test",
    "[[ -f a && ( -f b || -f c ) ]] && echo yes",
    lines("[[ -f a && ( -f b || -f c ) ]] &&", "  echo yes"),
  ],
  [
    "a case statement over lines",
    'case "$1" in\n-h|--help) usage; exit 0;;\n*) run "$@";;\nesac',
    lines(
      'case "$1" in',
      "  -h|--help) usage; exit 0;;",
      '  *) run "$@";;',
      "esac",
    ),
  ],
  [
    "a case statement",
    "case $x in a|b) echo ab;; *) echo other;; esac; echo after",
    lines("case $x in a|b) echo ab;; *) echo other;; esac;", "echo after"),
  ],
  [
    "comments",
    "a && # why a\nb # why b; not a break\n# alone",
    lines("a && # why a", "  b # why b; not a break", "# alone"),
  ],
  [
    "a heredoc, with no break before its body",
    "cat <<EOF > out && echo wrote\nhello $USER; a && b\n  EOF\nEOF\nls",
    lines(
      "cat <<EOF > out && echo wrote",
      "hello $USER; a && b",
      "  EOF",
      "EOF",
      "ls",
    ),
  ],
  [
    "a here-string",
    'grep x <<< "$v" && echo a\necho b',
    lines('grep x <<< "$v" &&', "  echo a", "echo b"),
  ],
  [
    "a quoted, tab-stripped heredoc",
    "cat <<-'END' | wc -l\n\tx | y\n\tEND\necho next",
    lines("cat <<-'END' | wc -l", "\tx | y", "\tEND", "echo next"),
  ],
  [
    "a heredoc inside $( )",
    'git commit -m "$(cat <<\'EOF\'\nFix: don\'t break (really) && "go"\n\nEOF\n)" && git push',
    lines(
      "git commit -m \"$(cat <<'EOF'",
      'Fix: don\'t break (really) && "go"',
      "",
      "EOF",
      ')" &&',
      "  git push",
    ),
  ],
  [
    "a multi-line string",
    "echo 'one\n  two' && true",
    lines("echo 'one", "  two' &&", "  true"),
  ],
  [
    "line continuations between flags",
    "docker run \\\n    -v a:b \\\n -p 80:80 \\\n  img && echo ok",
    lines(
      "docker run \\",
      "  -v a:b \\",
      "  -p 80:80 \\",
      "  img &&",
      "  echo ok",
    ),
  ],
  [
    "a continuation before an operator",
    "a \\\n  && b \\\n  | c",
    lines("a &&", "  b |", "  c"),
  ],
  [
    "a continuation inside a word",
    "ec\\\nho hi && true",
    lines("ec\\", "ho hi &&", "  true"),
  ],
  [
    "already laid out",
    "set -e\n\nif true\nthen\n    a &&\n        b\nfi\n",
    lines("set -e", "if true", "then", "  a &&", "    b", "fi"),
  ],
  [
    "an escaped blank at the end",
    "echo a\\ \necho b",
    lines("echo a\\ ", "echo b"),
  ],
  [
    "background jobs in subshells",
    "(npx tsx server.ts > /tmp/api.log 2>&1 &); (npx vite --port 5173 > /tmp/web.log 2>&1 &);",
    lines(
      "(npx tsx server.ts > /tmp/api.log 2>&1 &);",
      "(npx vite --port 5173 > /tmp/web.log 2>&1 &);",
    ),
  ],
  [
    "a background job last in a subshell of several",
    "(cd web && pnpm dev & ) ; ls",
    lines("(cd web &&", "  pnpm dev & ) ;", "ls"),
  ],
  [
    "a background job in a { } group",
    "{ sleep 1 & }; echo hi",
    lines("{", "  sleep 1 &", "};", "echo hi"),
  ],
  ["blank input", "  \n\t\n", ""],
];

/** Commands of the kind agents write, for the checks that hold for every command. */
const MORE = [
  "gh pr view 123 --json number,url -q '.url' | xargs open",
  "find . -name '*.ts' -not -path './node_modules/*' -exec grep -l 'foo' {} \\; | head -20",
  'for i in 1 2 3; do curl -s "http://localhost:$PORT/health" && break || sleep 1; done',
  'npm test 2>&1 | tee /tmp/out.log; echo "exit: ${PIPESTATUS[0]}"',
  'while IFS= read -r line; do echo "${line%%:*}"; done < <(git log --oneline -5)',
  'trap \'rm -f "$tmp"\' EXIT; tmp=$(mktemp) && echo hi > "$tmp" && cat "$tmp"',
  "python3 - <<'PY' && echo ran\nimport sys; print(sys.argv) # not a comment to bash\nPY",
  'f() { local x=$1; echo "$x"; }; f a && f b',
  "test -d node_modules || (cd .. && pnpm install --frozen-lockfile)",
  "ls -la ~/.config | grep -v '^d' |& tee >(wc -l) >/dev/null",
  "echo $'it\\'s; a && b' && echo \"x\"",
  "function f { a; b; }; f && function g() { (x) }",
  "until [ -f done.txt ]; do sleep 1; done & wait",
  "x=(a b 'c d') && echo \"${#x[@]}\" >&2 &>/dev/null",
  "if ! git diff --quiet; then git stash push -m wip && git pull --rebase; fi",
  'x=$(tr a-z A-Z <<< "$v" | head -1) && echo "$x"\necho done',
];

/**
 * The command as bash parses it, without comments or layout; null when bash rejects it. macOS's bash 3.2 rejects a
 * heredoc inside `$( )` whose body holds a lone quote, which bash 5 parses.
 */
function parse(command: string): string | null {
  try {
    return execFileSync(
      "bash",
      ["-c", 'eval "__f() {\n$1\n}" && declare -f __f', "_", command],
      {
        encoding: "utf8",
        stdio: ["ignore", "pipe", "ignore"],
      },
    );
  } catch {
    return null;
  }
}

describe("fold", () => {
  it.each(LAYOUTS)("lays out %s", (_, command, folded) => {
    expect(fold(command)).toBe(folded);
  });

  const commands = [
    ...LAYOUTS.map(([, command]) => command).filter((command) =>
      command.trim(),
    ),
    ...MORE,
  ];

  // Bash prints a function's body in one canonical form, so the same print means the same command.
  // Bash 3.2 prints a `$( )`'s text as written, so there a fold inside one shows as the blanks it adds. Only the
  // blanks inside a `$( )` (and around its operators) are evened out; the rest is compared exactly.
  const evenSubstitutions = (printed: string | null) => {
    if (printed === null) return null;
    let out = "";
    for (let i = 0; i < printed.length; i++) {
      if (!printed.startsWith("$(", i)) {
        out += printed[i];
        continue;
      }
      let depth = 0;
      let j = i + 1;
      for (; j < printed.length; j++) {
        if (printed[j] === "(") depth++;
        else if (printed[j] === ")" && --depth === 0) break;
      }
      out += `$(${printed
        .slice(i + 2, j)
        .replace(/\s+/g, " ")
        .replace(/ ?(\|\||&&|\||;) ?/g, "$1 ")
        .trim()})`;
      i = j;
    }
    return out;
  };
  it.each(commands)("parses to the same command: %j", (command) => {
    expect(evenSubstitutions(parse(fold(command)))).toBe(
      evenSubstitutions(parse(command)),
    );
  });

  /** Growth, not milliseconds, which measure the machine: four times the size, where a square takes sixteen times as long. */
  const expectLinear = (commandOf: (size: number) => string, size: number) => {
    const timeOf = (command: string) => {
      const start = performance.now();
      fold(command);
      return performance.now() - start;
    };
    const best = (command: string) =>
      Math.min(...Array.from({ length: 5 }, () => timeOf(command)));
    expect(best(commandOf(size))).toBeLessThan(
      10 * Math.max(best(commandOf(size / 4)), 1),
    );
  };

  it("takes linear time over long runs of blanks", () => {
    expectLinear(
      (size) =>
        [";", "&&", "|", "<<", "<<-", "\\\n"]
          .map((part) => `a ${part}${" \t".repeat(size)}`)
          .join("\nb "),
      100_000,
    );
  });

  it.each([";", "{ ", "( ", "if a; then "])(
    "takes linear time over many %j",
    (part) =>
      expectLinear((size) => `ls; ${part.repeat(size / part.length)}x`, 20_000),
  );

  // Each `;;` looks for the next arm's pattern: one that is there, or one whose `)` never comes.
  it.each(["a) ls;; ", "a ;;", "${a ;; "])(
    "takes linear time over a case of many %j",
    (arm) =>
      expectLinear(
        (size) => `case x in ${arm.repeat(size / arm.length)}esac`,
        80_000,
      ),
  );

  it.each(["${", "$(", '"$(', "$((", "`$("])(
    "folds %j opened 20,000 times without overflowing the stack",
    (open) => {
      const command = `ls ${open.repeat(20_000)}x`;
      expect(fold(command).replace(/\s/g, "")).toBe(command.replace(/\s/g, ""));
    },
  );

  it("keeps a command nested deeper than 40 levels as written", () => {
    const nested = (count: number) =>
      `${"{ ".repeat(count)}case x in rm) echo ok;; esac${"; }".repeat(count)}`;
    expect(foldCommand(nested(30)).text).toContain("\n");
    expect(foldCommand(nested(41)).text).toBe(nested(41));
    const roles = [30, 38, 39, 40, 41].map((n) => foldCommand(nested(n)).role);
    expect(new Set(roles)).toEqual(new Set(["read", "neutral"]));
  });

  it.each<[string, (paths: string) => string]>([
    ["edit", (paths) => `case x in\n  a)\n    rm -rf ${paths}\n    ;;\nesac`],
    ["edit", (paths) => `case x in a) ls;; b) rm ${paths};; esac`],
    ["read", (paths) => `case x in a) ls;; esac | cat ${paths}`],
  ])("reads a case with a long command as %s, like a short one", (role, of) => {
    for (const count of [1, 600])
      expect(foldCommand(of("a ".repeat(count))).role).toBe(role);
  });

  it.each([
    ["case x in ${p:-;rm x;}) echo ok;; esac", "read"],
    ["case x in a) echo ok;; ${p:-&rm x}) echo ok;; esac", "read"],
    ["case x in ${p:-)|rm x;}) echo ok;; esac", "read"],
    ["case x in ${p:-(}) echo ok;; esac", "read"],
    ["case x in a) echo ok;; esac; rm x", "edit"],
    [`case x in ${"a".repeat(1_000)}|rm) echo ok;; esac`, "neutral"],
  ])("tells a case's patterns from its commands: %s", (command, role) => {
    expect(foldCommand(command).role).toBe(role);
  });

  it("reads a case by its arms, and gives a block's opener and structure lines the role of all it runs", () => {
    // The wait loop: every command reads, the case's arms only break and echo, so it all reads, `done` too.
    const loop = foldCommand(
      `for i in $(seq 1 40); do s=$(gh run view 1 --json status -q .status); case "$s" in completed*) break;; waiting*) echo "WAITING approval"; break;; esac; sleep 20; done; echo end`,
    );
    expect(loop.text).toBe(
      [
        "for i in $(seq 1 40); do",
        "  s=$(gh run view 1 --json status -q .status);",
        '  case "$s" in completed*) break;; waiting*) echo "WAITING approval"; break;; esac;',
        "  sleep 20;",
        "done;",
        "echo end",
      ].join("\n"),
    );
    expect(loop.commands.map((c) => c.role)).toEqual([
      "read",
      "read",
      "read",
      "read",
      "read",
    ]);
    expect(loop.commands[0]).toMatchObject({ structure: [4], quiet: [4] });
    // An edit inside an `if`: its opener and `fi` are edits too, not reads beside it.
    const edit = foldCommand("if grep -q x f; then rm f; fi");
    expect(edit.text).toBe("if grep -q x f; then\n  rm f;\nfi");
    expect(edit.commands[0]).toMatchObject({
      role: "edit",
      structure: [2],
      quiet: [],
    });
    // Nested loops: the inner one's role counts in the outer one's.
    const nested = foldCommand(
      "for a in 1 2; do for b in 3 4; do echo $a$b; done; done; for c in 5; do pnpm build; done",
    );
    expect(nested.text).toBe(
      [
        "for a in 1 2; do",
        "  for b in 3 4; do",
        "    echo $a$b;",
        "  done;",
        "done;",
        "for c in 5; do",
        "  pnpm build;",
        "done",
      ].join("\n"),
    );
    expect(
      nested.commands.map((c) => [c.line, c.role, c.structure, c.quiet]),
    ).toEqual([
      [0, "read", [4], [4]],
      [1, "read", [3], [3]],
      [2, "read", [], []],
      [5, "neutral", [7], []],
      [6, "neutral", [], []],
    ]);
    // A case laid over lines: each arm by what it runs, the case by all its arms.
    const arms = foldCommand(
      'case "$s" in\n  completed*) echo done; break;;\n  *) rm x;;\nesac',
    );
    expect(arms.commands.map((c) => [c.line, c.role, c.structure])).toEqual([
      [0, "edit", [3]],
      [1, "read", []],
      [2, "edit", []],
    ]);
  });

  it("tells each command's lines and role, in context", () => {
    const folded = foldCommand(
      "cd app && rm -f out; for f in *.md; do wc -l $f; done",
    );
    expect(folded.text).toBe(
      lines(
        "cd app &&",
        "  rm -f out;",
        "for f in *.md; do",
        "  wc -l $f;",
        "done",
      ),
    );
    expect(folded.role).toBe("edit");
    expect(folded.commands).toEqual([
      // The rm depends on the cd: not a read.
      { line: 0, endLine: 0, role: "neutral", structure: [], quiet: [] },
      { line: 1, endLine: 1, role: "edit", structure: [], quiet: [] },
      // A loop that only reads: its `done` reads with it.
      { line: 2, endLine: 2, role: "read", structure: [4], quiet: [4] },
      { line: 3, endLine: 3, role: "read", structure: [], quiet: [] },
    ]);
    expect(foldCommand("ls | wc -l").role).toBe("read");
    expect(foldCommand("pnpm build").role).toBe("neutral");
    expect(foldCommand("").role).toBe("neutral");
  });

  it("keeps an inline script as written, its quotes' lines in its command", () => {
    const script = [
      'const fs = require("fs");',
      "for (const f of files) {",
      "  console.log(f);",
      "}",
    ].join("\n");
    const command = `cd /work/alto && node -e '\n${script}\n' && ls`;
    const folded = foldCommand(command);
    expect(folded.text).toBe(
      `cd /work/alto &&\n  node -e '\n${script}\n' &&\n  ls`,
    );
    expect(folded.commands.map((c) => [c.line, c.endLine, c.role])).toEqual([
      [0, 0, "read"],
      [1, 6, "read"],
      [7, 7, "read"],
    ]);
    const [code] = folded.parts.filter((p) => p.kind === "code");
    expect(code).toMatchObject({ language: "javascript" });
    expect(folded.text.slice(code!.start, code!.end)).toBe(`\n${script}\n`);
  });

  it("reads a command over its continuations, quoted lines and heredoc bodies", () => {
    const folded = foldCommand(
      "node -e '\nconsole.log(1)' > out.txt && cat <<'EOF' | tee a.md\n# hi\nEOF\nls",
    );
    expect(folded.commands.map((c) => [c.line, c.endLine, c.role])).toEqual([
      [0, 1, "edit"],
      [2, 4, "edit"],
      [5, 5, "read"],
    ]);
  });

  it("reads each row of a substitution laid over several rows as a command", () => {
    const folded = foldCommand(
      lines(
        "k=$(",
        "  ls 2>&1 | # it's a comment",
        "    rm -f x",
        ");",
        "echo $k",
      ),
    );
    // `k=$(` takes the role of all it runs, an edit here.
    expect(folded.commands.map((c) => [c.line, c.role])).toEqual([
      [0, "edit"],
      [1, "read"],
      [2, "edit"],
      [4, "read"],
    ]);
  });

  it("gives an assignment the role of its substitutions, its lines quiet with them", () => {
    const folded = foldCommand(
      'cd /work/node_modules/@assistant-ui/core/dist && f=$(grep -rl "ThreadPrimitiveMessages" --include=*.d.ts . | grep -i ThreadMessages | head -1); echo $f;',
    );
    expect(folded.text).toBe(
      lines(
        "cd /work/node_modules/@assistant-ui/core/dist &&",
        "  f=$(",
        '    grep -rl "ThreadPrimitiveMessages" --include=*.d.ts . |',
        "      grep -i ThreadMessages |",
        "      head -1",
        "  );",
        "echo $f;",
      ),
    );
    expect(folded.role).toBe("read");
    expect(folded.commands).toEqual([
      { line: 0, endLine: 0, role: "read", structure: [], quiet: [] },
      { line: 1, endLine: 1, role: "read", structure: [5], quiet: [5] },
      { line: 2, endLine: 2, role: "read", structure: [], quiet: [] },
      { line: 3, endLine: 3, role: "read", structure: [], quiet: [] },
      { line: 4, endLine: 4, role: "read", structure: [], quiet: [] },
      { line: 6, endLine: 6, role: "read", structure: [], quiet: [] },
    ]);
    // One that runs a build is neutral, opening line and all, and its `)` isn't quiet.
    const build = foldCommand("v=$(pnpm build | tail -1); echo $v");
    expect(build.commands.map((c) => [c.line, c.role, c.quiet])).toEqual([
      [0, "neutral", []],
      [1, "neutral", []],
      [2, "read", []],
      [4, "read", []],
    ]);
    // An outer substitution counts an inner one's.
    const nested = foldCommand("x=$(a=$(ls | head -1 && wc -l f) && rm $a)");
    expect(nested.commands.map((c) => c.role)).toEqual([
      "edit",
      "read",
      "read",
      "read",
      "read",
      "edit",
    ]);
  });

  it("finds the plumbing and the code in other languages, heredoc bodies too", () => {
    const folded = foldCommand(
      `gh api x 2>/dev/null | python3 -c "print(1)" && python3 - <<'EOF'\nimport os\nEOF`,
    );
    expect(
      folded.parts.map((part) => [
        part.kind === "code" ? part.language : part.kind,
        folded.text.slice(part.start, part.end),
      ]),
    ).toEqual([
      ["plumbing", "2>/dev/null"],
      ["plumbing", "|"],
      ["python", "print(1)"],
      ["plumbing", "&&"],
      ["python", "import os"],
    ]);
  });

  it("keeps a background job's subshell as written, its role and plumbing", () => {
    const command =
      "(npx tsx server.ts > /tmp/api.log 2>&1 &); (npx vite --port 5173 > /tmp/web.log 2>&1 &);";
    const folded = foldCommand(command);
    expect(folded.text.replace(/\n/g, " ")).toBe(command);
    // Each writes its log.
    expect(folded.commands.map((c) => [c.line, c.role])).toEqual([
      [0, "edit"],
      [1, "edit"],
    ]);
    expect(
      folded.parts.map((part) => folded.text.slice(part.start, part.end)),
    ).toEqual(["2>&1", ";", "2>&1", ";"]);
    expect(foldCommand("(pnpm dev &) && ls").commands).toEqual([
      { line: 0, endLine: 0, role: "neutral", structure: [], quiet: [] },
      { line: 1, endLine: 1, role: "read", structure: [], quiet: [] },
    ]);
  });

  it.each(commands)("folds its own output to itself: %j", (command) => {
    expect(fold(fold(command))).toBe(fold(command));
  });
});
