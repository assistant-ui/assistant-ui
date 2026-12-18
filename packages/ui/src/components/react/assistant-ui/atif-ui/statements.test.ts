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
});
