import { describe, expect, it } from "vitest";
import { joinLines, mcpNameOf, noticeBlocks, withoutUsage } from "./scan.ts";

const N = 200_000;
const fast = <T>(f: () => T): T => {
  const start = performance.now();
  const value = f();
  expect(performance.now() - start).toBeLessThan(200);
  return value;
};

describe("mcpNameOf", () => {
  it("splits at the first separator after the server's first character", () => {
    expect(mcpNameOf("mcp__github__get_pr")).toEqual({
      server: "github",
      tool: "get_pr",
    });
    expect(mcpNameOf("mcp_____x")).toEqual({ server: "_", tool: "x" });
    expect(mcpNameOf("mcp__a__")).toEqual({});
    expect(mcpNameOf("Bash")).toEqual({});
    expect(fast(() => mcpNameOf(`mcp__a${"__a".repeat(N)}`)).server).toBe("a");
  });
});

describe("withoutUsage", () => {
  it("drops each closed block and keeps a start that never closes", () => {
    expect(withoutUsage("a<usage>x</usage>b<usage>y</usage>c")).toBe("abc");
    expect(withoutUsage("a<usage>x")).toBe("a<usage>x");
    const text = "<usage>".repeat(N);
    expect(fast(() => withoutUsage(text))).toBe(text);
  });
});

describe("noticeBlocks", () => {
  it("reads each block in order, each closed by its own tag", () => {
    const text =
      "a <system-reminder>r</system-reminder> b <task-notification>n<system-reminder></task-notification>";
    expect(
      [...noticeBlocks(text)].map(({ tag, body, start, end }) => [
        tag,
        body,
        text.slice(start, end),
      ]),
    ).toEqual([
      ["system-reminder", "r", "<system-reminder>r</system-reminder>"],
      [
        "task-notification",
        "n<system-reminder>",
        "<task-notification>n<system-reminder></task-notification>",
      ],
    ]);
    expect(
      fast(() => [
        ...noticeBlocks(
          `<system-reminder>${"<system-reminder>a".repeat(N)}<task-notification>t</task-notification>`,
        ),
      ]),
    ).toMatchObject([{ tag: "task-notification", body: "t" }]);
  });
});

describe("joinLines", () => {
  it("joins lines and keeps other spaces", () => {
    expect(joinLines("a: 1 \n\n b:  2")).toBe("a: 1 · b:  2");
    expect(fast(() => joinLines(`${" ".repeat(N)}x`))).toBe(
      `${" ".repeat(N)}x`,
    );
  });
});
