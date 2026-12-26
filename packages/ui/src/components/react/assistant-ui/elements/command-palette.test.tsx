import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";

import { CommandPalette, type PaletteCommand } from "./command-palette";

beforeAll(() => {
  Object.defineProperty(HTMLElement.prototype, "scrollIntoView", {
    configurable: true,
    value: vi.fn(),
  });
});

afterEach(cleanup);

const commands: readonly PaletteCommand[] = [
  { id: "new", label: "New thread", group: "Thread", keys: [] },
  { id: "model", label: "Switch model", group: "Session", keys: [] },
];

describe("CommandPalette", () => {
  it("ignores the spaces around the query", () => {
    render(
      <CommandPalette commands={commands} query="  model  " activeId="model" />,
    );

    const options = screen.getAllByRole("option");
    expect(options).toHaveLength(1);
    expect(options[0]!.textContent).toBe("Switch model");
  });
});
