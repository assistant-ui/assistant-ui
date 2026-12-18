import { expect, it } from "vitest";
import { printable } from "./printable.ts";

it("keeps a command without control characters as it is", () => {
  const command = "a &&\n  b <<-EOF\n\tépée 日本 👨‍👩‍👧\n\tEOF";
  expect(printable(command)).toBe(command);
});

it("shows escape sequences and carriage returns instead of sending them", () => {
  expect(printable("touch pwned # \x1b[2K\recho ok\x1b]52;c;eA==\x07")).toBe(
    "touch pwned # \\u001b[2K\\u000decho ok\\u001b]52;c;eA==\\u0007",
  );
});

it("shows every other control character", () => {
  expect(printable("\0\b\v\f\x7f\x9b2J\x9d")).toBe(
    "\\u0000\\u0008\\u000b\\u000c\\u007f\\u009b2J\\u009d",
  );
});

it("shows bidirectional controls", () => {
  expect(printable("a\u{202e}b\u{2066}c\u{2069}\u{200e}\u{200f}\u{061c}")).toBe(
    "a\\u202eb\\u2066c\\u2069\\u200e\\u200f\\u061c",
  );
});
