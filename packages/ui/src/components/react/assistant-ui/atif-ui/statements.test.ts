import { describe, expect, it } from "vitest";
import { statementRole, statementsOf } from "./statements";
import { piecesOf } from "./heredoc";

describe("statementRole", () => {
  it("reads git branch as a list unless it names a branch", () => {
    expect(statementRole("git branch")).toBe("read");
    expect(statementRole("git branch &&")).toBe("read");
    expect(statementRole("git branch |")).toBe("read");
    expect(statementRole("git branch 2>/dev/null")).toBe("read");
    expect(statementRole("git branch -a 2> /dev/null | head")).toBe("read");
    expect(statementRole("git branch --show-current;")).toBe("read");
    expect(statementRole("git branch feature &&")).toBe("edit");
    expect(statementRole("git branch -D old")).toBe("edit");
  });

  it("picks a subcommand from the command's own words", () => {
    expect(statementRole("git status &&")).toBe("read");
    expect(statementRole("pnpm 2>&1 |")).toBe("neutral");
    expect(statementRole("ls src > files.txt")).toBe("edit");
  });

  it("splits commands at unquoted operators, attached or not", () => {
    expect(statementRole("git branch; head")).toBe("read");
    expect(statementRole("git branch&")).toBe("read");
    expect(statementRole("git status&")).toBe("read");
    expect(statementRole("git branch>/dev/null")).toBe("read");
    expect(statementRole("git branch <<< names")).toBe("read");
    expect(statementRole("sed -e 's/a/ && /' -i f")).toBe("edit");
    expect(statementRole("sed -n 1p f && sed -i s/a/b/ f")).toBe("edit");
    expect(statementRole("ls src | wc -l")).toBe("read");
    expect(statementRole("FOO=1 sudo -E git branch &&")).toBe("read");
    expect(statementRole("if git branch -a; then")).toBe("read");
    expect(statementRole("ls # && rm old")).toBe("read");
    expect(statementRole("env")).toBe("read");
    expect(statementRole("env | sort")).toBe("read");
  });

  it("classifies --help, standalone -h/--version, and help subcommands as reads unless redirected", () => {
    expect(statementRole("npx alto-sdk --help 2>&1")).toBe("read");
    expect(statementRole("npx alto-sdk pack --help 2>&1")).toBe("read");
    expect(statementRole("npx --yes alto-sdk -h")).toBe("read");
    expect(statementRole("npx -h")).toBe("read");
    expect(statementRole("npx --version")).toBe("read");
    expect(statementRole("git commit --help")).toBe("read");
    expect(statementRole("git --no-pager help commit")).toBe("read");
    expect(statementRole("rm --help")).toBe("read");
    expect(statementRole("rm --version")).toBe("read");
    expect(statementRole("alto-sdk -h")).toBe("read");
    expect(statementRole("npx alto-sdk -h")).toBe("read");
    expect(statementRole("node --version")).toBe("read");
    expect(statementRole("pnpm -V")).toBe("read");
    expect(statementRole("git help commit")).toBe("read");
    expect(statementRole("pnpm help")).toBe("read");
    expect(statementRole("npx alto-sdk --help > help.txt")).toBe("edit");
    expect(statementRole('git commit -m "--help"')).toBe("edit");
    expect(statementRole("git commit -m --help")).toBe("edit");
    for (const [command, role] of [
      ["find $(printf .) -delete", "edit"],
      ["git branch $(echo feature)", "edit"],
      ["echo $(ls) result", "read"],
      ['echo "$(rm -rf x)"', "edit"],
      ["[[ -f a && ( -f b || -f c ) ]] && ls", "read"],
      ["[[ x =~ (rm) ]]", "read"],
      ["files=(rm mv) && echo ok", "read"],
      ["echo $(( ((1)) + (rm) ))", "read"],
      ["cd $(git rev-parse --show-toplevel | head -1)", "read"],
      ["make) &&", "neutral"],
    ] as const)
      expect([command, statementRole(command)]).toEqual([command, role]);
    expect(statementRole("git commit -- --help")).toBe("edit");
    expect(statementRole("chown -h user file")).toBe("edit");
    expect(statementRole("npx help")).toBe("neutral");
    expect(statementRole("psql -h prod -c 'DROP TABLE t'")).toBe("neutral");
  });

  it("reads the commands inside $( ) and ( ) groups", () => {
    expect(statementRole('k=$(board add "Fix it" --board AUI 2>&1 |')).toBe(
      "neutral",
    );
    expect(statementRole('k=$(grep -oE "AUI-[0-9]+" f | head -1)')).toBe(
      "read",
    );
    expect(statementRole("(cd x && ls)")).toBe("read");
    expect(statementRole("head -1);")).toBe("read");
    expect(statementRole("x=$(rm -rf build)")).toBe("edit");
    expect(statementRole("echo $((1 + 2))")).toBe("read");
    expect(statementRole('echo "$(ls)"')).toBe("read");
    expect(statementRole("git commit -m --help")).toBe("edit");
    for (const [command, role] of [
      ["find $(printf .) -delete", "edit"],
      ["git branch $(echo feature)", "edit"],
      ["echo $(ls) result", "read"],
      ['echo "$(rm -rf x)"', "edit"],
      ["[[ -f a && ( -f b || -f c ) ]] && ls", "read"],
      ["[[ x =~ (rm) ]]", "read"],
      ["files=(rm mv) && echo ok", "read"],
      ["echo $(( ((1)) + (rm) ))", "read"],
      ["cd $(git rev-parse --show-toplevel | head -1)", "read"],
      ["make) &&", "neutral"],
    ] as const)
      expect([command, statementRole(command)]).toEqual([command, role]);
  });

  it("matches the commands of a command substitution laid out on lines of their own", () => {
    const command = [
      "k=$(",
      '  board add "Fix it" 2>&1 |',
      '    grep -oE "AUI-[0-9]+" |',
      "    head -1",
      ");",
      "echo $k",
    ].join("\n");
    const statements = statementsOf(command.split("\n"), piecesOf(command), [
      { text: 'board add "Fix it" 2>&1', exit_code: 0 },
      { text: 'grep -oE "AUI-[0-9]+"', exit_code: 0 },
      { text: "head -1", exit_code: 0 },
      { text: "echo $k", exit_code: 0 },
    ]);
    expect(
      statements.map((s) => [s.line, s.ran === "skipped", s.role]),
    ).toEqual([
      [1, false, "neutral"],
      [2, false, "read"],
      [3, false, "read"],
      [5, false, "read"],
    ]);
  });

  it("keeps a quoted multi-line argument in its command", () => {
    const command =
      "cd /work &&\n  node -e '\nconst a = 1;\nconsole.log(a)' &&\n  ls";
    const lines = command.split("\n");
    const statements = statementsOf(lines, piecesOf(command), [
      { text: "cd /work", exit_code: 0 },
      { text: "node -e '\nconst a = 1;\nconsole.log(a)'", exit_code: 0 },
      { text: "ls", exit_code: 0 },
    ]);
    expect(
      statements.map((s) => [s.line, s.endLine, s.ran === "skipped", s.role]),
    ).toEqual([
      [0, 0, false, "read"],
      [1, 3, false, "neutral"],
      [4, 4, false, "read"],
    ]);
    expect(statements[1]!.end).toBe("console.log(a)'".length);
  });

  it("reads what follows a quoted multi-line argument's closing quote", () => {
    const command = "node -e '\nconsole.log(1)' > out.txt &&\n  ls";
    const lines = command.split("\n");
    const [node] = statementsOf(lines, piecesOf(command), []);
    expect([node!.endLine, node!.role]).toEqual([1, "edit"]);
  });

  it("knows ANSI-C quotes and comments after operators", () => {
    for (const command of [
      "printf %s $'it\\'s' &&\n  ls",
      "echo ok;# don't\nls",
    ]) {
      const lines = command.split("\n");
      const statements = statementsOf(lines, piecesOf(command), []);
      expect([command, statements.map((s) => s.line)]).toEqual([
        command,
        [0, 1],
      ]);
    }
  });
});
