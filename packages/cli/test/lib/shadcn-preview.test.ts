import { describe, expect, it } from "vitest";
import { parseAddPreview } from "../../src/lib/shadcn-preview";

const preview = (count: number) => `- Resolving items.
┌ shadcn add https://r.assistant-ui.com/base/thread.json (dry run)
│
├ Files (${count}) +1 new, ~1 overwrite, =1 skip
│ = components/ui/button.tsx       skip (identical)
│ + app/my create folder/a.tsx     create
│ ~ ../shared/lib/utils.ts         overwrite
│
├ Dependencies (1)
│ + zustand
│
⚠ 1 file will be overwritten.
└ Run without --dry-run to apply.
`;

describe("parseAddPreview", () => {
  it("reads each file and what happens to it", () => {
    expect(parseAddPreview(preview(3))).toEqual([
      { path: "app/my create folder/a.tsx", action: "create" },
      { path: "../shared/lib/utils.ts", action: "overwrite" },
      { path: "components/ui/button.tsx", action: "skip" },
    ]);
  });

  it("throws rather than return part of the list", () => {
    expect(() => parseAddPreview(preview(4))).toThrow();
    expect(() => parseAddPreview("")).toThrow();
    expect(() => parseAddPreview("┌ shadcn add (dry run)\n")).toThrow();
  });
});
