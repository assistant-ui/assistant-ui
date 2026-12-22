// @vitest-environment jsdom

import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { useLocalRuntime } from "@assistant-ui/core/react";
import { AssistantRuntimeProvider } from "../../../context";
import * as Composer from "../../composer";

const item = { id: "notes", type: "file", label: "Notes" };
const adapter = {
  categories: () => [{ id: "files", label: "Files" }],
  categoryItems: () => [item],
};

afterEach(cleanup);

describe("TriggerPopover buttons", () => {
  it("keeps input focus and click handlers across category navigation and selection", async () => {
    const onMouseDown = vi.fn();
    const onClick = vi.fn();
    const onExecute = vi.fn();
    const handlers = { onMouseDown, onClick };
    const View = () => {
      const runtime = useLocalRuntime({ async *run() {} });
      return (
        <AssistantRuntimeProvider runtime={runtime}>
          <Composer.TriggerPopoverRoot>
            <Composer.Input aria-label="Composer" />
            <Composer.TriggerPopover char="@" adapter={adapter}>
              <Composer.TriggerPopover.Action
                onExecute={onExecute}
                removeOnExecute
              />
              <Composer.TriggerPopoverCategories>
                {() => (
                  <Composer.TriggerPopoverCategoryItem
                    categoryId="files"
                    {...handlers}
                  >
                    Files
                  </Composer.TriggerPopoverCategoryItem>
                )}
              </Composer.TriggerPopoverCategories>
              <Composer.TriggerPopoverBack {...handlers}>
                Back
              </Composer.TriggerPopoverBack>
              <Composer.TriggerPopoverItems>
                {(items) =>
                  items.map((entry) => (
                    <Composer.TriggerPopoverItem
                      key={entry.id}
                      item={entry}
                      {...handlers}
                    >
                      {entry.label}
                    </Composer.TriggerPopoverItem>
                  ))
                }
              </Composer.TriggerPopoverItems>
            </Composer.TriggerPopover>
          </Composer.TriggerPopoverRoot>
        </AssistantRuntimeProvider>
      );
    };
    render(<View />);
    const input = await screen.findByLabelText("Composer");
    input.focus();
    const click = async (label: string) => {
      const button = await screen.findByText(label);
      expect(button.tabIndex).toBe(0);
      expect(fireEvent.mouseDown(button)).toBe(false);
      fireEvent.click(button);
      expect(document.activeElement).toBe(input);
    };
    fireEvent.change(input, { target: { value: "@" } });
    await click("Files");
    expect(fireEvent.keyDown(input, { key: "Tab", shiftKey: true })).toBe(true);
    await click("Back");
    await click("Files");
    await click("Notes");
    expect(onMouseDown).toHaveBeenCalledTimes(4);
    expect(onClick).toHaveBeenCalledTimes(4);
    expect(onExecute).toHaveBeenCalledExactlyOnceWith(item);

    fireEvent.change(input, { target: { value: "@" } });
    await click("Files");
    fireEvent.change(input, { target: { value: "@No" } });
    await screen.findByText("Notes");
    expect(fireEvent.keyDown(input, { key: "Enter" })).toBe(false);
    expect(onExecute).toHaveBeenCalledTimes(2);
    expect(onExecute).toHaveBeenLastCalledWith(item);
  });
});
