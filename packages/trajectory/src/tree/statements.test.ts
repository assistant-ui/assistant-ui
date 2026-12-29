import { describe, expect, it } from "vitest";
import { statementsOf } from "./statements.ts";
import { piecesOf } from "./heredoc.ts";

describe("statementsOf", () => {
  it("finds a line's end before its operators, however many spaces it holds", () => {
    const ends = (command: string) =>
      statementsOf([command], piecesOf(command), []).map(({ end }) => end);
    expect(ends("ls -a  && ")).toEqual([5]);
    expect(ends("ls -a | ; ")).toEqual([5]);
    expect(ends("while ls -a ;  do")).toEqual([11]);
    expect(ends("ls undo")).toEqual([7]);
    const start = performance.now();
    const spaces = " ".repeat(100_000);
    expect(ends(`ls${spaces}x`)).toEqual([100_003]);
    expect(ends(`ls${spaces}&&`)).toEqual([2]);
    expect(performance.now() - start).toBeLessThan(500);
  });

  it("joins a line to the next only at a backslash that ends it", () => {
    const roles = (command: string) => {
      const lines = command.split("\n");
      return statementsOf(lines, piecesOf(command), []).map((s) => [
        s.line,
        s.role,
      ]);
    };
    // `my\ ` escapes a space: the next line is a command of its own.
    expect(roles("cat my\\ \nrm -rf build")).toEqual([
      [0, "read"],
      [1, "edit"],
    ]);
    // An unindented continuation keeps -d an option.
    expect(roles("curl -s https://x.test \\\n-d '{}'")).toEqual([
      [0, "neutral"],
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
      // A script that only computes and prints reads, and so does the cd before it.
      [0, 0, false, "read"],
      [1, 3, false, "read"],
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

  it("leaves a statement nested past reading as plain text instead of throwing", () => {
    const deep = "echo " + "$(".repeat(1000) + "rm x" + ")".repeat(1000);
    expect(() => statementsOf([deep], piecesOf(deep), [])).not.toThrow();
  });
});

describe("statementsOf on long runs of spaces", () => {
  it("matches a recorded command in linear time", () => {
    const text = `a${" ".repeat(50_000)}b`;
    const start = performance.now();
    statementsOf(["ls"], piecesOf("ls"), [{ text, exit_code: 0 }]);
    expect(performance.now() - start).toBeLessThan(500);
  });
});
