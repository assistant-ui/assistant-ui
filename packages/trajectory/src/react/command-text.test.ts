import { describe, expect, it } from "vitest";
import { glued, plain, shortPathsIn } from "./command-text.ts";

const LOG =
  "/private/tmp/claude-501/-Users-yonom--nomos-coordinator/11a77779-d707-493d-8d64-6a36c5449997/scratchpad/aui-login.log";

describe("glued", () => {
  it("joins every two characters but spaces, so a line wraps only at its spaces", () => {
    const text = glued("pnpm ship --app > /a/b-c.log");
    expect(plain(text)).toBe("pnpm ship --app > /a/b-c.log");
    for (const word of text.split(" "))
      expect(word).toMatch(/^.(?:\u2060.)*$/u);
    expect(glued("x", "a")).toBe("\u2060x");
    expect(glued("x", " ")).toBe("x");
  });
});

describe("shortPathsIn", () => {
  it("draws a scratchpad as …/scratchpad and the home as ~, the whole path its title", () => {
    const line = `( cd /Users/yonom/code/nomos && pnpm ship --app > ${LOG} 2>&1 & ) ;`;
    const paths = shortPathsIn(line);
    expect(
      paths.map((p) => [
        p.shown,
        p.hidden,
        line.slice(p.at + p.hidden.length, p.end),
        p.title,
      ]),
    ).toEqual([
      ["~", "/Users/yonom", "/code/nomos", "/Users/yonom/code/nomos"],
      [
        "…",
        "/private/tmp/claude-501/-Users-yonom--nomos-coordinator/11a77779-d707-493d-8d64-6a36c5449997",
        "/scratchpad/aui-login.log",
        LOG,
      ],
    ]);
  });

  it("keeps a home in quotes whole, as bash reads it literally there", () => {
    expect(shortPathsIn("cat '/Users/yonom/x' /Users/yonom/y")).toMatchObject([
      { shown: "~", title: "/Users/yonom/y" },
    ]);
  });

  it("leaves a path that only has a home inside it", () => {
    expect(shortPathsIn("ls /mnt/Users/yonom/x")).toEqual([]);
  });
});
