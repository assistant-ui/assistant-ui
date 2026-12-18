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
});
