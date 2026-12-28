import { useState } from "react";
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

  it("runs the first match on Enter once the query filters out the active command", () => {
    const onActiveChange = vi.fn();
    const onRun = vi.fn();
    function Palette() {
      const [query, setQuery] = useState("");
      const [activeId, setActiveId] = useState("new");
      return (
        <CommandPalette
          commands={commands}
          query={query}
          activeId={activeId}
          onQueryChange={setQuery}
          onActiveChange={(id) => {
            onActiveChange(id);
            setActiveId(id);
          }}
          onRun={onRun}
        />
      );
    }
    render(<Palette />);

    const input = screen.getByRole("combobox");
    fireEvent.change(input, { target: { value: "e" } });
    fireEvent.change(input, { target: { value: "missing" } });
    expect(onActiveChange).not.toHaveBeenCalled();

    fireEvent.change(input, { target: { value: "model" } });
    fireEvent.keyDown(input, { key: "Enter" });
    expect(onRun).toHaveBeenCalledExactlyOnceWith("model");
  });

  it("keeps the active command when typing cannot change the query", () => {
    const onActiveChange = vi.fn();
    render(
      <CommandPalette
        commands={commands}
        query=""
        activeId="new"
        onActiveChange={onActiveChange}
      />,
    );

    fireEvent.change(screen.getByRole("combobox"), {
      target: { value: "model" },
    });
    expect(onActiveChange).not.toHaveBeenCalled();
  });
});
