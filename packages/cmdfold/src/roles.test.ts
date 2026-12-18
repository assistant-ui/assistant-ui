import { describe, expect, it } from "vitest";
import { fold } from "./index.ts";
import { roleOf, rolesIn, type PlacedCommand } from "./roles.ts";

/** Each non-structure line of a folded command as one command. */
function placed(lines: string[]): PlacedCommand[] {
  return lines.flatMap((text, line) =>
    /^\s*(?:done|fi|esac|\}|\)|else)\W*$/.test(text) || !text.trim()
      ? []
      : [{ line, endLine: line, text: text.trim() }],
  );
}

describe("roleOf", () => {
  it("tells reads, edits and the rest apart", () => {
    expect(roleOf("grep -qiE 'a|b' $f &&")).toBe("read");
    expect(roleOf("rm -f RELAUNCH-NEXT.md;")).toBe("edit");
    expect(roleOf("ls > out.txt")).toBe("edit");
    expect(roleOf("pnpm build")).toBe("neutral");
  });

  it("reads a loop's header, break and seq", () => {
    expect(roleOf("for i in $(seq 1 360); do")).toBe("read");
    expect(roleOf("break;")).toBe("read");
    expect(roleOf("for f in *.ts; do rm $f; done")).toBe("edit");
  });
});

describe("rolesIn", () => {
  it("quiets a loop whose every command reads, its done included", () => {
    const lines = fold(
      'for i in $(seq 1 360); do grep -qiE "logged in|error" $f && break; sleep 5; done; tail -3 $f;',
    ).split("\n");
    const commands = placed(lines);
    const { roles, quiet } = rolesIn(lines, commands);
    expect(roles.every((role) => role === "read")).toBe(true);
    expect(lines[4]).toBe("done;");
    expect(quiet.get(4)).toBe(0);
  });

  it("keeps a loop's structure when one of its commands writes", () => {
    const lines = fold("for f in *.ts; do cat $f; rm $f; done").split("\n");
    expect(rolesIn(lines, placed(lines)).quiet.size).toBe(0);
  });

  it("quiets an if and a group that only read", () => {
    const lines = fold("if [ -f x ]; then cat x; else ls; fi").split("\n");
    expect([...rolesIn(lines, placed(lines)).quiet.keys()]).toEqual([2, 4]);
    const group = fold("( cd ~/a && ls -la & ) ; pnpm build").split("\n");
    const { quiet } = rolesIn(group, placed(group));
    expect(group[quiet.keys().next().value!]!.trim()).toMatch(/^\)/);
  });

  it("keeps a cd that a write runs after, and reads one only reads follow", () => {
    const lines = fold(
      "cd ~/.nomos/coordinator; rm -f RELAUNCH-NEXT.md;",
    ).split("\n");
    expect(rolesIn(lines, placed(lines)).roles).toEqual(["neutral", "edit"]);
    const reads = fold("cd ~/a && ls; cat b").split("\n");
    expect(rolesIn(reads, placed(reads)).roles).toEqual([
      "read",
      "read",
      "read",
    ]);
  });

  it("ends a cd's reach at the end of its subshell", () => {
    const lines = fold("( cd ~/a && ls ); rm x").split("\n");
    const { roles } = rolesIn(lines, placed(lines));
    expect(roles[0]).toBe("read");
    expect(roles.at(-1)).toBe("edit");
    const inside = fold("( cd ~/a && pnpm build )").split("\n");
    expect(rolesIn(inside, placed(inside)).roles[0]).toBe("neutral");
  });
});

describe("stream filters", () => {
  it("reads a filter in a pipeline unless it writes a file", () => {
    expect(
      roleOf(
        'gh api repos/assistant-ui/alto/contents/.github/workflows/npm-publish.yml --jq .content | base64 -d | grep -nE "environment|id-token" | head',
      ),
    ).toBe("read");
    expect(roleOf("base64 -i in.bin -o out.txt")).toBe("edit");
    expect(roleOf("gunzip -c logs.gz | tail -5")).toBe("read");
    expect(roleOf("gunzip logs.gz")).toBe("edit");
    expect(roleOf("zcat a.gz | fold -w 80 | sha1sum")).toBe("read");
    expect(roleOf("timeout 5 tail -f log")).toBe("read");
    expect(roleOf("timeout 120 rm -rf x")).toBe("edit");
  });
});
