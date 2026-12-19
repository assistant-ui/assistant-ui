import { describe, expect, it } from "vitest";
import { heredocLanguage, partsOf } from "./parts.ts";
import { roleOf } from "./roles.ts";

const shown = (command: string) =>
  partsOf(command).map((p) => [
    p.kind === "code" ? p.language : p.kind,
    command.slice(p.start, p.end),
  ]);

describe("partsOf", () => {
  it("finds the plumbing: pipes, separators, fd duplications and /dev/null", () => {
    expect(shown("board run beat LIFE-3890 2>&1 | tail -1")).toEqual([
      ["plumbing", "2>&1"],
      ["plumbing", "|"],
    ]);
    expect(
      shown("a 2>/dev/null && b > /dev/null; c >&2 || d > out.log"),
    ).toEqual([
      ["plumbing", "2>/dev/null"],
      ["plumbing", "&&"],
      ["plumbing", "> /dev/null"],
      ["plumbing", ";"],
      ["plumbing", ">&2"],
      ["plumbing", "||"],
    ]);
  });

  it("leaves operators inside quotes alone", () => {
    expect(shown(`grep "a|b" x; echo 'c && d'`)).toEqual([["plumbing", ";"]]);
  });

  it("finds inline code in its language, inside its quotes", () => {
    const command = `board tasks --all --board AUI --json 2>/dev/null | python3 -c "import json,sys;d=json.load(sys.stdin)
for b in d['boards']: print(b)" | tail -8`;
    expect(shown(command)).toEqual([
      ["plumbing", "2>/dev/null"],
      ["plumbing", "|"],
      [
        "python",
        "import json,sys;d=json.load(sys.stdin)\nfor b in d['boards']: print(b)",
      ],
      ["plumbing", "|"],
    ]);
    expect(shown("node -e 'console.log(1)'")).toEqual([
      ["javascript", "console.log(1)"],
    ]);
    expect(
      shown("ruby -e 'puts 1'; perl -E 'say 1'; php -r 'echo 1;'"),
    ).toEqual([
      ["ruby", "puts 1"],
      ["plumbing", ";"],
      ["perl", "say 1"],
      ["plumbing", ";"],
      ["php", "echo 1;"],
    ]);
    expect(shown(`psql -d app -c "select 1"`)).toEqual([["sql", "select 1"]]);
    expect(shown(`sqlite3 app.db "select * from t"`)).toEqual([
      ["sql", "select * from t"],
    ]);
    expect(shown(`awk -F: '{print $1}' /etc/passwd`)).toEqual([
      ["awk", "{print $1}"],
    ]);
    expect(shown("deno eval 'console.log(1)'")).toEqual([
      ["typescript", "console.log(1)"],
    ]);
  });

  it("reads sh -c's code again for its own parts", () => {
    expect(shown("sh -c 'ls | wc -l'")).toEqual([
      ["bash", "ls | wc -l"],
      ["plumbing", "|"],
    ]);
  });

  it("finds code in a command substitution", () => {
    expect(shown(`x=$(node -p '1+1')`)).toEqual([["javascript", "1+1"]]);
  });

  it("passes over quotes, escapes, comments and groups to find the plumbing", () => {
    expect(shown(`echo "$(printf '%s' "a)b" \\) (x))" | wc -l`)).toEqual([
      ["plumbing", "|"],
    ]);
    expect(shown("echo a\\|b | wc")).toEqual([["plumbing", "|"]]);
    expect(shown("ls \\\n  -la | head\ncat x")).toEqual([["plumbing", "|"]]);
    expect(shown("ls # a | b\nwc -l")).toEqual([]);
    expect(shown("{ ls; pwd; } | sort")).toEqual([
      ["plumbing", ";"],
      ["plumbing", ";"],
      ["plumbing", "|"],
    ]);
    expect(shown("a 2>&1 >out.log")).toEqual([["plumbing", "2>&1"]]);
  });

  it("finds code after a wrapper, in a subshell, or unquoted", () => {
    expect(shown(`echo "x\\"$(node -e '1')" | cat`)).toEqual([
      ["javascript", "1"],
      ["plumbing", "|"],
    ]);
    expect(shown("(cd a && node -e 1) | cat")).toEqual([
      ["plumbing", "&&"],
      ["javascript", "1"],
      ["plumbing", "|"],
    ]);
    expect(shown("timeout 5 node -e 'console.log(1)'")).toEqual([
      ["javascript", "console.log(1)"],
    ]);
    expect(shown("awk NR==1 f")).toEqual([["awk", "NR==1"]]);
    expect(shown("node -e $'console.log(1)'")).toEqual([]);
  });

  it("stops reading substitutions nested past what's worth reading", () => {
    const deep = (n: number) =>
      "echo " + "$(".repeat(n) + "ls | wc" + ")".repeat(n);
    expect(shown(deep(3))).toEqual([["plumbing", "|"]]);
    expect(shown(deep(20))).toEqual([]);
  });
});

describe("heredocLanguage", () => {
  it("names the language the program fed by a heredoc reads it as", () => {
    expect(heredocLanguage("python3 - <<'EOF'", 0)).toBe("python");
    expect(heredocLanguage("node <<EOF", 0)).toBe("javascript");
    expect(heredocLanguage("psql -d app <<SQL", 0)).toBe("sql");
    expect(heredocLanguage("python3 script.py <<EOF", 0)).toBeUndefined();
    expect(heredocLanguage("cat > x.py <<EOF", 0)).toBeUndefined();
    expect(heredocLanguage("cat <<A > a; node <<-B", 1)).toBe("javascript");
    expect(heredocLanguage("cat <<A", 1)).toBeUndefined();
  });
});

describe("inline code's role", () => {
  it("reads code that only computes and prints", () => {
    expect(
      roleOf(
        `board tasks --json 2>/dev/null | python3 -c "import json,sys;d=json.load(sys.stdin); print(len(d))" | tail -8`,
      ),
    ).toBe("read");
    expect(roleOf(`node -e 'console.log(\`\${1}\`)'`)).toBe("read");
    expect(roleOf(`python3 -c "import sys; sys.stdout.write('1')"`)).toBe(
      "read",
    );
    expect(roleOf(`sh -c 'ls | wc -l'`)).toBe("read");
    expect(roleOf(`sh -c 'rm x'`)).toBe("edit");
    expect(roleOf(`sqlite3 app.db "select * from t"`)).toBe("read");
    expect(roleOf(`sqlite3 app.db "delete from t"`)).toBe("neutral");
  });

  it("edits when the code writes files, and is neutral when it runs what it can't follow", () => {
    expect(roleOf(`python3 -c "open('x','w').write('1')"`)).toBe("edit");
    expect(roleOf(`node -e "require('fs').writeFileSync('x', '1')"`)).toBe(
      "edit",
    );
    expect(roleOf(`ruby -e 'File.write("x", 1)'`)).toBe("edit");
    expect(roleOf(`perl -e 'unlink "x"'`)).toBe("edit");
    expect(roleOf(`bun -e 'await Bun.write("x", "1")'`)).toBe("edit");
    expect(roleOf(`perl -pi -e 's/a/b/' f.txt`)).toBe("edit");
    expect(roleOf(`perl -lne 'print if /a/' f.txt`)).toBe("read");
    expect(
      roleOf(`python3 -c "import subprocess; subprocess.run(['ls'])"`),
    ).toBe("neutral");
    expect(roleOf(`node -e "require('./scripts/build.js')"`)).toBe("neutral");
    expect(
      roleOf(`tsx -e 'import { main } from "./src/main.ts"; main()'`),
    ).toBe("neutral");
    expect(roleOf("ruby -e 'puts `ls`'")).toBe("neutral");
  });
});

describe("inline scripts", () => {
  it("finds each program's script, clustered switches too", () => {
    for (const [command, language, code] of [
      ["node --eval 'a()'", "javascript", "a()"],
      ["node -pe 'a()'", "javascript", "a()"],
      ["python -c 'a()'", "python", "a()"],
      ["python3 -c 'a()'", "python", "a()"],
      ["bash -c 'a'", "bash", "a"],
      ["sh -c 'a'", "bash", "a"],
      ["ruby -ne 'a'", "ruby", "a"],
      ["perl -lne 'a'", "perl", "a"],
      ["deno eval 'a()'", "typescript", "a()"],
      ["bun -e 'a()'", "javascript", "a()"],
      ["tsx -e 'a()'", "typescript", "a()"],
    ] as const)
      expect([command, shown(command)]).toEqual([command, [[language, code]]]);
  });
});
