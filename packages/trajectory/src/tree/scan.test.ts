import { describe, expect, it } from "vitest";
import {
  insideTag,
  joinLines,
  mcpNameOf,
  noticeBlocks,
  withoutTag,
} from "./scan.ts";
import { linear } from "../testUtils.ts";

const N = 200_000;

describe("mcpNameOf", () => {
  it("splits at the first separator after the server's first character", () => {
    expect(mcpNameOf("mcp__github__get_pr")).toEqual({
      server: "github",
      tool: "get_pr",
    });
    expect(mcpNameOf("mcp_____x")).toEqual({ server: "_", tool: "x" });
    expect(mcpNameOf("mcp__a__")).toEqual({});
    expect(mcpNameOf("Bash")).toEqual({});
    expect(linear(N, (n) => mcpNameOf(`mcp__a${"__a".repeat(n)}`)).server).toBe(
      "a",
    );
  });
});

describe("withoutTag", () => {
  it("drops each closed block and keeps a start that never closes", () => {
    const without = (text: string) => withoutTag(text, "usage");
    expect(without("a<usage>x</usage>b<usage>y</usage>c")).toBe("abc");
    expect(without("a<usage>x")).toBe("a<usage>x");
    const open = (n: number) => "<usage>".repeat(n);
    expect(linear(N, (n) => without(open(n)))).toBe(open(N));
  });
});

describe("insideTag", () => {
  it("reads the first closed block, and nothing where none closes", () => {
    expect(insideTag("a<b>x<b>y</b>z</b>", "b")).toBe("x<b>y");
    expect(insideTag("</b><b>x", "b")).toBeUndefined();
    expect(linear(N, (n) => insideTag("<b>".repeat(n), "b"))).toBeUndefined();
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
      linear(N, (n) => [
        ...noticeBlocks(
          `<system-reminder>${"<system-reminder>a".repeat(n)}<task-notification>t</task-notification>`,
        ),
      ]),
    ).toMatchObject([{ tag: "task-notification", body: "t" }]);
  });
});

describe("joinLines", () => {
  it("joins lines and keeps other spaces", () => {
    expect(joinLines("a: 1 \n\n b:  2")).toBe("a: 1 · b:  2");
    expect(linear(N, (n) => joinLines(`${" ".repeat(n)}x`))).toBe(
      `${" ".repeat(N)}x`,
    );
  });
});
