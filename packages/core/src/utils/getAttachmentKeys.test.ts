import { describe, expect, it } from "vitest";
import { getAttachmentKeys } from "./getAttachmentKeys";

describe("getAttachmentKeys", () => {
  it("keeps duplicate keys with their objects across reorders and removals", () => {
    const a = { id: "shared" };
    const b = { id: "shared" };
    const c = { id: "shared" };
    const keys = getAttachmentKeys([a, b, c]);
    expect(new Set(keys).size).toBe(3);
    expect(getAttachmentKeys([c, b])).toEqual([keys[2], keys[1]]);
    expect(getAttachmentKeys([b])).toEqual(["attachment:shared"]);
  });

  it("distinguishes repeated references from each other and from unique ids", () => {
    const repeated = { id: "x" };
    const other = { id: "x" };
    const keys = getAttachmentKeys([repeated, other, repeated]);
    const unique = { id: keys[0]! };
    expect(
      new Set(getAttachmentKeys([repeated, unique, repeated, other])).size,
    ).toBe(4);
    expect(getAttachmentKeys([repeated, repeated])).toEqual([keys[0], keys[2]]);
  });
});
