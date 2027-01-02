import { afterEach, expect, it, vi } from "vitest";
import { forget, getMemories, getRequestFacts, remember } from "./memory";

afterEach(() => {
  vi.unstubAllGlobals();
});

it("does not restore a fact forgotten elsewhere after a refused write", () => {
  let stored = '["Blue"]';
  let full = true;
  vi.stubGlobal("localStorage", {
    getItem: () => stored,
    setItem: (_key: string, value: string) => {
      if (full) throw new DOMException("Quota exceeded", "QuotaExceededError");
      stored = value;
    },
  });
  remember(["Tea"]);
  stored = "[]";
  expect(getRequestFacts()).toEqual(["Tea"]);
  full = false;
  remember(["Coffee"]);
  expect(getMemories().map((chip) => chip.text)).toEqual(["Tea", "Coffee"]);
  expect(JSON.parse(stored)).toEqual(["Tea", "Coffee"]);
  full = true;
  forget("Coffee");
  expect(getMemories().map((chip) => chip.text)).toContain("Coffee");
});

it("limits stored facts to what the chat endpoint accepts", () => {
  const facts = Array.from({ length: 55 }, (_, i) => String(i));
  vi.stubGlobal("localStorage", {
    getItem: () => JSON.stringify([...facts, "x".repeat(201)]),
    setItem: () => {},
  });
  remember(["Tea"]);
  expect(getMemories()).toHaveLength(50);
  expect(getMemories().every((chip) => chip.text.length <= 200)).toBe(true);
});
