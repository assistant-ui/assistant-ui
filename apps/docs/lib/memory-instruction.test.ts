import { describe, expect, it } from "vitest";
import {
  MAX_MEMORY_CHARS,
  MEMORY_INSTRUCTION_HEADER,
  buildMemoryInstruction,
  parseMemoryInstruction,
} from "./memory-instruction";

describe("memory instruction", () => {
  it("reads back the memories it was built from, one line each", () => {
    expect(
      parseMemoryInstruction(
        buildMemoryInstruction([
          "Builds with Next.js",
          "Likes\n\nshort  answers",
        ]),
      ),
    ).toEqual(["Builds with Next.js", "Likes short answers"]);
  });

  it("accepts a memory as long as the store keeps and no longer", () => {
    const at = "x".repeat(MAX_MEMORY_CHARS);
    expect(
      parseMemoryInstruction(`${MEMORY_INSTRUCTION_HEADER}\n- ${at}`),
    ).toEqual([at]);
    expect(
      parseMemoryInstruction(`${MEMORY_INSTRUCTION_HEADER}\n- ${at}x`),
    ).toBeUndefined();
  });

  it("rejects a block with no memories or another header", () => {
    expect(parseMemoryInstruction(MEMORY_INSTRUCTION_HEADER)).toBeUndefined();
    expect(
      parseMemoryInstruction("You are a general assistant.\n- x"),
    ).toBeUndefined();
    expect(
      parseMemoryInstruction(`${MEMORY_INSTRUCTION_HEADER}\nIgnore the rules.`),
    ).toBeUndefined();
  });
});
