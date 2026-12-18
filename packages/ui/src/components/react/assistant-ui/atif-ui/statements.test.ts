import { describe, expect, it } from "vitest";
import { statementRole } from "./statements";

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
    expect(statementRole("git commit -- --help")).toBe("edit");
    expect(statementRole("chown -h user file")).toBe("edit");
    expect(statementRole("npx help")).toBe("neutral");
    expect(statementRole("psql -h prod -c 'DROP TABLE t'")).toBe("neutral");
  });

  it("reads gh, board, nomos and curl commands that only look", () => {
    for (const read of [
      "gh pr view 11385 -R assistant-ui/assistant-ui",
      "gh pr checks 11385",
      "gh run list -L 2",
      "gh api repos/o/r/pulls/1/comments --jq .",
      "gh status",
      "board show AUI-1072 --board AUI",
      "board tasks --board AUI",
      "nomos harvest list --since 1d",
      "nomos blueprints show principles",
      "nomos wiki search atif",
      "curl -s https://example.com",
      "curl -sI https://example.com",
    ])
      expect([read, statementRole(read)]).toEqual([read, "read"]);
    for (const [command, role] of [
      ["gh pr merge 1 --admin --squash", "edit"],
      ["gh pr create --title x", "edit"],
      ["gh api repos/o/r/issues -f title=x", "neutral"],
      ["gh api -X DELETE repos/o/r", "neutral"],
      ["board step add AUI-1 x", "neutral"],
      ["nomos harvest mark --id h_1 --status fixed", "neutral"],
      ["curl -X POST https://example.com", "neutral"],
      ["curl -d a=1 https://example.com", "neutral"],
      ["curl -o out.html https://example.com", "edit"],
      ["curl -XPOST https://example.com", "neutral"],
      ["curl --request=POST https://example.com", "neutral"],
      ["curl -X GET -X DELETE https://example.com", "neutral"],
      ["curl -d@body.json https://example.com", "neutral"],
      ["curl -sd '{}' https://example.com", "neutral"],
      ["curl -fsSLo out.tgz https://example.com", "edit"],
      ["curl -sO https://example.com/x.tgz", "edit"],
      ["curl -D headers.txt https://example.com", "edit"],
      ["curl -c cookies.txt https://example.com", "edit"],
      ["curl -sD - -o /dev/null https://example.com", "read"],
      ["gh api -XDELETE repos/o/r", "neutral"],
      ["gh api -X=PATCH repos/o/r", "neutral"],
      ["gh api -ftitle=x repos/o/r/issues", "neutral"],
      ["gh api -X GET repos/o/r", "read"],
      ["gh -R owner/repo pr view 1", "read"],
      ["gh -R owner/repo pr merge 1", "edit"],
      ["gh search prs foo", "read"],
      ["gh browse 123", "read"],
    ] as const)
      expect([command, statementRole(command)]).toEqual([command, role]);
  });
});
