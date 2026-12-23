import { fold } from "cmdfold";
import { describe, expect, it } from "vitest";
import { codeGuidesOf, piecesOf } from "./heredoc.ts";
import { statementsOf } from "./statements.ts";

const shape = (command: string) =>
  piecesOf(command).map(
    ({ text, language, shift, body, closes, quoted, stripTabs, target }) => ({
      text,
      language,
      shift,
      ...(body && { body, quoted, stripTabs }),
      ...(closes && { closes }),
      ...(target && { target }),
    }),
  );

describe("piecesOf", () => {
  it("keeps a folded heredoc's body and closing word where bash reads them", () => {
    const script = [
      "p='letter.html'; s=open(p).read()",
      "for a,b in [('x','y')]:",
      "  assert s.count(a)==1; s=s.replace(a,b)",
      "open(p,'w').write(s)",
    ].join("\n");
    const command = `cd $D && python3 - <<'EOF'\n${script}\nEOF\nopen letter.html`;
    const folded = fold(command).text;
    expect(folded).toBe(
      `cd $D &&\n  python3 - <<'EOF'\n${script}\nEOF\nopen letter.html`,
    );
    expect(shape(folded)).toEqual([
      { text: "cd $D &&\n  python3 - <<'EOF'", language: "bash", shift: 0 },
      {
        text: script,
        language: "python",
        shift: 0,
        body: true,
        quoted: true,
        stripTabs: false,
      },
      { text: "EOF", language: "bash", shift: 0, closes: true },
      { text: "open letter.html", language: "bash", shift: 0 },
    ]);
  });

  it("draws a multi-line inline script as a body in its language, under its command", () => {
    const script =
      'const fs = require("fs");\nconsole.log(fs.readdirSync("."));';
    const folded = fold(`cd /work && node -e '\n${script}\n' > out.txt && ls`);
    const pieces = piecesOf(folded.text, folded.parts);
    expect(
      pieces.map(({ text, language, body, under, quote, from }) => ({
        text,
        language,
        from,
        ...(body && { body }),
        ...(under !== undefined && { under }),
        ...(quote !== undefined && { quote }),
      })),
    ).toEqual([
      { text: "cd /work &&\n  node -e '", language: "bash", from: 0 },
      { text: script, language: "javascript", from: 2, body: true, under: 2 },
      { text: "' > out.txt &&", language: "bash", from: 4, under: 2, quote: 0 },
      { text: "  ls", language: "bash", from: 5 },
    ]);
    // Its lines are the script's command's, which reaches to its closing quote.
    const statements = statementsOf(folded.text.split("\n"), pieces, []);
    expect(statements.map((s) => [s.line, s.endLine])).toEqual([
      [0, 0],
      [1, 4],
      [5, 5],
    ]);
  });

  it("keeps code on an inline script's first and last lines in their own pieces", () => {
    const command = `python3 -c "import json,sys\nd = json.load(sys.stdin)\nprint(d)" | tail -1`;
    const pieces = piecesOf(command);
    expect(
      pieces.map(({ text, language, body, quote, parts }) => ({
        text,
        language,
        ...(body && { body }),
        ...(quote !== undefined && { quote }),
        code: parts
          ?.filter((p) => p.kind === "code")
          .map((p) => text.slice(p.start, p.end)),
      })),
    ).toEqual([
      {
        text: 'python3 -c "import json,sys',
        language: "bash",
        code: ["import json,sys"],
      },
      { text: "d = json.load(sys.stdin)", language: "python", body: true },
      {
        text: 'print(d)" | tail -1',
        language: "bash",
        quote: 8,
        code: ["print(d)"],
      },
    ]);
    // A one-line script stays in its command.
    expect(piecesOf(`node -e 'console.log(1)' && ls`)).toHaveLength(1);
  });

  it("reads quoted, unquoted and escaped delimiters", () => {
    for (const [open, quoted] of [
      ["<<'EOF'", true],
      ['<<"EOF"', true],
      ["<<\\EOF", true],
      ["<< EOF", false],
      ["<<EOF", false],
    ] as const) {
      const [, body] = piecesOf(`cat ${open} > a.ts\n  x = $y\nEOF`);
      expect([open, body]).toMatchObject([
        open,
        { text: "  x = $y", body: true, quoted, target: "a.ts" },
      ]);
    }
  });

  it("closes <<- at a tab-indented word, and keeps the tabs", () => {
    const command = "if true; then\n  cat <<-EOF\n\tone\n\t\ttwo\n\tEOF\nfi";
    expect(shape(command)).toEqual([
      { text: "if true; then\n  cat <<-EOF", language: "bash", shift: 0 },
      {
        text: "\tone\n\t\ttwo",
        language: "text",
        shift: 0,
        body: true,
        quoted: false,
        stripTabs: true,
      },
      { text: "\tEOF", language: "bash", shift: 0, closes: true },
      { text: "fi", language: "bash", shift: 0 },
    ]);
    // Without `-`, a tab-indented word isn't the end.
    expect(piecesOf("cat <<EOF\n\tEOF\nEOF")[1]!.text).toBe("\tEOF");
  });

  it("splits a line's heredocs into their bodies, in order", () => {
    const command =
      "cat <<'A' > a.py; cat <<B >> b.md\nprint(1)\nA\n# $x\nB\nls";
    expect(shape(fold(command).text)).toEqual([
      {
        text: "cat <<'A' > a.py; cat <<B >> b.md",
        language: "bash",
        shift: 0,
      },
      {
        text: "print(1)",
        language: "python",
        shift: 0,
        body: true,
        quoted: true,
        stripTabs: false,
        target: "a.py",
      },
      { text: "A", language: "bash", shift: 0, closes: true },
      {
        text: "# $x",
        language: "markdown",
        shift: 0,
        body: true,
        quoted: false,
        stripTabs: false,
        target: "b.md",
      },
      { text: "B", language: "bash", shift: 0, closes: true },
      { text: "ls", language: "bash", shift: 0 },
    ]);
    const opens = piecesOf(command)[0]!.opens!;
    expect(
      opens.map(({ at, length }) => command.slice(at, at + length)),
    ).toEqual(["<<'A'", "<<B"]);
  });

  it("reaches a command with several heredocs to its last closing word", () => {
    const command = "cat <<A <<B\none\nA\ntwo\nB\nls";
    const lines = command.split("\n");
    const statements = statementsOf(lines, piecesOf(command), []);
    expect(statements.map((s) => [s.line, s.endLine])).toEqual([
      [0, 4],
      [5, 5],
    ]);
  });

  it("takes a here-string for no heredoc", () => {
    expect(shape("grep x <<< EOF\nEOF")).toEqual([
      { text: "grep x <<< EOF\nEOF", language: "bash", shift: 0 },
    ]);
  });

  it("finds the file a heredoc writes past a quoted separator", () => {
    const [, body] = piecesOf("python3 - >out.py 'x;y' <<'EOF'\nprint(1)\nEOF");
    expect(body).toMatchObject({
      body: true,
      target: "out.py",
      language: "python",
    });
    const [, after] = piecesOf("cat <<'EOF' 'a|b' > notes.md\n# hi\nEOF");
    expect(after).toMatchObject({ target: "notes.md", language: "markdown" });
  });

  it("finds a tee target past a pipe, and no target in quoted text", () => {
    const [, teed] = piecesOf("cat <<'EOF' | tee out.md\n# hi\nEOF");
    expect(teed).toMatchObject({ target: "out.md", language: "markdown" });
    const [, quoted] = piecesOf("cat <<'EOF' 'a > fake.py'\nx\nEOF");
    expect(quoted).not.toHaveProperty("target");
    expect(quoted).toMatchObject({ language: "text" });
  });

  it("never opens a heredoc at an arithmetic shift or inside quotes", () => {
    for (const command of [
      "echo $((1<<2))\n2\nls",
      'echo "$((1<<2))"\n2\nls',
      "(( x << 1 )) && echo a\n1\nls",
      "echo $(( (1 + 2) <<EOF ))\nEOF",
      "echo $((1 \\\n<<2))\n2\nls",
      'echo "a <<b"\nb',
      "echo 'x <<EOF'\nEOF",
    ]) {
      expect(piecesOf(command), command).toHaveLength(1);
    }
    const [opener, body] = piecesOf("echo $((1<<2)) && cat <<EOF\nhi\nEOF");
    expect(opener!.opens).toEqual([{ at: 22, length: 5 }]);
    expect(body).toMatchObject({ body: true, text: "hi" });
    const [, quoted] = piecesOf('echo "((x" && cat <<EOF\nhi\nEOF');
    expect(quoted).toMatchObject({ body: true, text: "hi" });
  });

  it("still opens a heredoc in a quoted $( ), and after a comment or quotes", () => {
    for (const command of [
      "git commit -m \"$(cat <<'EOF'\nmsg\nEOF\n)\"",
      "x=$(cat <<EOF\nmsg\nEOF\n)",
      "# it's needed\ncat <<'EOF' > c.json\nmsg\nEOF",
      "echo 'a' \"b\" $'c\\'d' && cat <<EOF\nmsg\nEOF",
      "echo $((1<<2)) \"$(echo ')')\" && cat <<EOF\nmsg\nEOF",
      "(cd a && cat <<EOF\nmsg\nEOF\n)",
    ]) {
      expect(
        piecesOf(command).find((piece) => piece.body),
        command,
      ).toMatchObject({ text: "msg" });
    }
  });
});

describe("codeGuidesOf", () => {
  it("draws a guide at each indent step a line sits in, the step the body's own", () => {
    // Two spaces, its shared 4 left out.
    expect(
      codeGuidesOf([
        '    import("./a.ts").then(({ parse }) => {',
        "      const fs = 1;",
        "      if (fs) {",
        "        go();",
        "      }",
        "    });",
      ]),
    ).toEqual([[], [0], [0], [0, 2], [0], []]);
    // Four spaces.
    expect(
      codeGuidesOf(["def f():", "    if x:", "        y()", "    return"]),
    ).toEqual([[], [0], [0, 4], [0]]);
    // A tab, as wide as the `<pre>` draws it.
    expect(codeGuidesOf(["{", "\tx;", "\t\ty;", "}"])).toEqual([
      [],
      [0],
      [0, 8],
      [],
    ]);
  });

  it("runs a guide through a blank line, and draws none for one line or flat code", () => {
    expect(codeGuidesOf(["f() {", "  a();", "", "  b();", "}"])).toEqual([
      [],
      [0],
      [0],
      [0],
      [],
    ]);
    expect(codeGuidesOf(["  x();"])).toEqual([[]]);
    expect(codeGuidesOf(["a();", "b();"])).toEqual([[], []]);
  });
});
