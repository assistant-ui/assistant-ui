import { cleanup, fireEvent, render, screen } from "@testing-library/react";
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

  it("runs the first match on Enter when the query hides the active command", () => {
    const onActiveChange = vi.fn();
    const onRun = vi.fn();
    render(
      <CommandPalette
        commands={commands}
        query="model"
        activeId="new"
        onActiveChange={onActiveChange}
        onRun={onRun}
      />,
    );

    const input = screen.getByRole("combobox");
    const model = screen.getByRole("option", { name: "Switch model" });
    expect(model.getAttribute("aria-selected")).toBe("true");
    expect(input.getAttribute("aria-activedescendant")).toBe(model.id);

    fireEvent.keyDown(input, { key: "Enter" });
    expect(onRun).toHaveBeenCalledExactlyOnceWith("model");
    expect(onActiveChange).not.toHaveBeenCalled();
  });

  it("reports only the query when typing hides the active command", () => {
    const onQueryChange = vi.fn();
    const onActiveChange = vi.fn();
    render(
      <CommandPalette
        commands={commands}
        query=""
        activeId="new"
        onQueryChange={onQueryChange}
        onActiveChange={onActiveChange}
      />,
    );

    fireEvent.change(screen.getByRole("combobox"), {
      target: { value: "model" },
    });
    expect(onQueryChange).toHaveBeenCalledExactlyOnceWith("model");
    expect(onActiveChange).not.toHaveBeenCalled();
  });

  it("highlights nothing without a query when no command is active", () => {
    render(<CommandPalette commands={commands} query="" activeId="" />);

    expect(screen.queryByRole("option", { selected: true })).toBeNull();
  });
});
