// @vitest-environment jsdom

import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { Unstable_TriggerItem } from "@assistant-ui/core";

const item: Unstable_TriggerItem = {
  id: "item-1",
  type: "file",
  label: "Item",
};

const scope = vi.hoisted(() => ({
  open: true,
  isSearchMode: false,
  activeCategoryId: "files" as string | null,
  highlightedIndex: 0,
  items: [] as Unstable_TriggerItem[],
  categories: [{ id: "files", label: "Files" }],
  popoverId: "popover",
  selectItem: vi.fn(),
  selectCategory: vi.fn(),
  highlightIndex: vi.fn(),
  goBack: vi.fn(),
}));

vi.mock("./TriggerPopover", async (importOriginal) => ({
  ...(await importOriginal<typeof import("./TriggerPopover")>()),
  useTriggerPopoverScopeContext: () => scope,
}));

import { ComposerPrimitiveTriggerPopoverBack } from "./TriggerPopoverBack";
import { ComposerPrimitiveTriggerPopoverCategoryItem } from "./TriggerPopoverCategories";
import { ComposerPrimitiveTriggerPopoverItem } from "./TriggerPopoverItems";

afterEach(cleanup);

describe("TriggerPopover buttons", () => {
  it.each([
    [
      "Item",
      <ComposerPrimitiveTriggerPopoverItem key="item" item={item}>
        Item
      </ComposerPrimitiveTriggerPopoverItem>,
    ],
    [
      "Files",
      <ComposerPrimitiveTriggerPopoverCategoryItem
        key="category"
        categoryId="files"
      >
        Files
      </ComposerPrimitiveTriggerPopoverCategoryItem>,
    ],
    [
      "Back",
      <ComposerPrimitiveTriggerPopoverBack key="back">
        Back
      </ComposerPrimitiveTriggerPopoverBack>,
    ],
  ])(
    "keeps focus in the composer input when %s is pressed",
    (label, button) => {
      render(
        <>
          <textarea aria-label="Composer" />
          {button}
        </>,
      );
      const input = screen.getByRole("textbox", { name: "Composer" });
      input.focus();

      const notPrevented = fireEvent.mouseDown(screen.getByText(label));

      expect(notPrevented).toBe(false);
      expect(document.activeElement).toBe(input);
    },
  );
});
