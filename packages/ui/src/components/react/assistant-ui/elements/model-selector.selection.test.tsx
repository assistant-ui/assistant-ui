import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import * as BaseModelSelector from "./model-selector";
import * as RadixModelSelector from "./model-selector.radix";

beforeAll(() => {
  globalThis.ResizeObserver ??= class {
    observe() {}
    unobserve() {}
    disconnect() {}
  };
  Element.prototype.scrollIntoView ??= () => {};
});

afterEach(cleanup);

const models = [
  { id: "a", name: "Alpha" },
  { id: "b", name: "Beta" },
  { id: "c", name: "Gamma" },
];

describe.each([
  ["Base UI", BaseModelSelector],
  ["Radix", RadixModelSelector],
])(
  "%s model selection",
  (_, { ModelSelectorRoot, ModelSelectorContent, ModelSelectorTrigger }) => {
    function renderSelector(options = models) {
      const onValueChange = vi.fn();
      render(
        <ModelSelectorRoot
          models={options}
          defaultOpen
          onValueChange={onValueChange}
        >
          <ModelSelectorTrigger />
          <ModelSelectorContent searchable />
        </ModelSelectorRoot>,
      );
      return {
        input: screen.getByPlaceholderText("Search models..."),
        onValueChange,
      };
    }

    it("filters the list, shows empty results, and selects a match by click", () => {
      const { input, onValueChange } = renderSelector();
      expect(screen.getAllByRole("option")).toHaveLength(3);

      fireEvent.change(input, { target: { value: "xyz" } });
      expect(screen.queryAllByRole("option")).toHaveLength(0);
      expect(screen.getByText("No models found.")).toBeTruthy();

      fireEvent.change(input, { target: { value: "gam" } });
      expect(screen.getAllByRole("option")).toHaveLength(1);
      fireEvent.click(screen.getByRole("option", { name: "Gamma" }));
      expect(onValueChange).toHaveBeenCalledExactlyOnceWith("c");
      expect(
        screen.getByRole("combobox", { name: "Model: Gamma" }).textContent,
      ).toBe("Gamma");
    });

    it("shows the empty state for a blank search with no models", () => {
      renderSelector([]);
      expect(screen.getByText("No models found.")).toBeTruthy();
    });

    it("moves the active option with the arrow keys and selects it with Enter", () => {
      const { input, onValueChange } = renderSelector();
      fireEvent.keyDown(input, { key: "ArrowDown" });
      fireEvent.keyDown(input, { key: "ArrowDown" });
      expect(input.getAttribute("aria-activedescendant")).toBe(
        screen.getByRole("option", { name: "Gamma" }).id,
      );

      fireEvent.keyDown(input, { key: "ArrowUp" });
      expect(input.getAttribute("aria-activedescendant")).toBe(
        screen.getByRole("option", { name: "Beta" }).id,
      );
      expect(onValueChange).not.toHaveBeenCalled();

      fireEvent.keyDown(input, { key: "Enter" });
      expect(onValueChange).toHaveBeenCalledExactlyOnceWith("b");
      expect(
        screen.getByRole("combobox", { name: "Model: Beta" }).textContent,
      ).toBe("Beta");
    });
  },
);
