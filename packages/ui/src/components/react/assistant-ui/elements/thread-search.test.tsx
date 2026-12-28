import { useState } from "react";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { ThreadSearch, type SearchableThread } from "./thread-search";

const scrollIntoView = vi.fn();
Object.defineProperty(HTMLElement.prototype, "scrollIntoView", {
  configurable: true,
  value: scrollIntoView,
});

afterEach(() => {
  cleanup();
  scrollIntoView.mockClear();
});

const threads: readonly SearchableThread[] = [
  {
    id: "pinned",
    title: "Pinned plan",
    group: "Earlier",
    preview: "Always first",
    pinned: true,
  },
  {
    id: "release",
    title: "Release notes",
    group: "Today",
    preview: "Ready to publish",
  },
  {
    id: "migration",
    title: "Migration",
    group: "Yesterday",
    preview: "Three steps",
  },
];

describe("ThreadSearch", () => {
  it("moves the highlight without activating until Enter", () => {
    const onActiveChange = vi.fn();
    const onSelect = vi.fn();

    function ControlledThreadSearch() {
      const [activeId, setActiveId] = useState("pinned");

      return (
        <ThreadSearch
          threads={threads}
          query=""
          activeId={activeId}
          onActiveChange={(id) => {
            onActiveChange(id);
            setActiveId(id);
          }}
          onSelect={onSelect}
        />
      );
    }

    render(<ControlledThreadSearch />);

    const input = screen.getByRole("combobox", { name: "Search threads" });
    const listbox = screen.getByRole("listbox", { name: "Threads" });
    const pinned = screen.getByRole("option", { name: /Pinned plan/ });
    const release = screen.getByRole("option", { name: /Release notes/ });
    const migration = screen.getByRole("option", { name: /Migration/ });

    expect(input.getAttribute("aria-controls")).toBe(listbox.id);
    expect(input.getAttribute("aria-expanded")).toBe("true");
    expect(input.getAttribute("aria-activedescendant")).toBe(pinned.id);
    expect(scrollIntoView).not.toHaveBeenCalled();

    fireEvent.keyDown(input, { key: "ArrowDown" });

    expect(onActiveChange).toHaveBeenCalledExactlyOnceWith("release");
    expect(onSelect).not.toHaveBeenCalled();
    expect(scrollIntoView).toHaveBeenCalledOnce();
    expect(input.getAttribute("aria-activedescendant")).toBe(release.id);
    expect(release.getAttribute("aria-selected")).toBe("true");

    expect(fireEvent.keyDown(input, { key: "Enter" })).toBe(false);

    expect(onSelect).toHaveBeenCalledExactlyOnceWith("release");

    input.focus();
    expect(fireEvent.mouseDown(migration)).toBe(false);
    fireEvent.click(migration);

    expect(document.activeElement).toBe(input);
    expect(onSelect).toHaveBeenNthCalledWith(2, "migration");
    expect(onActiveChange).toHaveBeenLastCalledWith("migration");
    expect(migration.getAttribute("aria-selected")).toBe("true");

    fireEvent.keyDown(input, { key: "Enter" });
    expect(onSelect).toHaveBeenNthCalledWith(3, "migration");
  });

  it("does not activate the highlighted thread on an IME confirmation Enter", () => {
    const onActiveChange = vi.fn();
    const onSelect = vi.fn();
    render(
      <ThreadSearch
        threads={threads}
        query=""
        activeId="pinned"
        onActiveChange={onActiveChange}
        onSelect={onSelect}
      />,
    );

    const input = screen.getByRole("combobox", { name: "Search threads" });
    fireEvent.keyDown(input, {
      key: "Enter",
      keyCode: 229,
      isComposing: false,
    });

    expect(onSelect).not.toHaveBeenCalled();
  });

  it("does not activate a result filtered away from the active id", () => {
    const onActiveChange = vi.fn();
    const onSelect = vi.fn();
    render(
      <ThreadSearch
        threads={threads}
        query="release"
        activeId="pinned"
        onActiveChange={onActiveChange}
        onSelect={onSelect}
      />,
    );

    const input = screen.getByRole("combobox", { name: "Search threads" });
    expect(input.getAttribute("aria-activedescendant")).toBeNull();

    expect(fireEvent.keyDown(input, { key: "Enter" })).toBe(true);
    expect(onSelect).not.toHaveBeenCalled();

    fireEvent.keyDown(input, { key: "ArrowDown" });
    expect(onActiveChange).toHaveBeenCalledExactlyOnceWith("release");
    expect(onSelect).not.toHaveBeenCalled();
  });

  it.each([
    ["the only match", "pinned", "release", "release"],
    ["a pinned match listed after another match", "migration", "pl", "pinned"],
    ["the active thread while it still matches", "release", "pl", "release"],
  ])("activates %s on Enter after a search", (_, active, search, expected) => {
    const onSelect = vi.fn();
    function Search() {
      const [query, setQuery] = useState("");
      const [activeId, setActiveId] = useState(active);
      return (
        <ThreadSearch
          threads={[
            { ...threads[1]!, preview: "Ready to deploy" },
            threads[0]!,
            threads[2]!,
          ]}
          query={query}
          activeId={activeId}
          onQueryChange={setQuery}
          onActiveChange={setActiveId}
          onSelect={onSelect}
        />
      );
    }
    render(<Search />);

    const input = screen.getByRole("combobox", { name: "Search threads" });
    fireEvent.change(input, { target: { value: search } });
    fireEvent.keyDown(input, { key: "Enter" });
    expect(onSelect).toHaveBeenCalledExactlyOnceWith(expected);
  });

  it("keeps the active thread when typing cannot change the query", () => {
    const onActiveChange = vi.fn();
    render(
      <ThreadSearch
        threads={threads}
        query=""
        activeId="pinned"
        onActiveChange={onActiveChange}
      />,
    );

    fireEvent.change(screen.getByRole("combobox"), {
      target: { value: "release" },
    });
    expect(onActiveChange).not.toHaveBeenCalled();
  });

  it("ignores the spaces around the query", () => {
    render(
      <ThreadSearch threads={threads} query="  release  " activeId="release" />,
    );

    const options = screen.getAllByRole("option");
    expect(options).toHaveLength(1);
    expect(options[0]!.textContent).toContain("Release notes");
  });

  it("keeps the empty status outside the collapsed listbox", () => {
    render(
      <ThreadSearch threads={threads} query="missing" activeId="pinned" />,
    );

    const input = screen.getByRole("combobox", { name: "Search threads" });
    const listbox = screen.getByRole("listbox", { name: "Threads" });
    const status = screen.getByRole("status");

    expect(input.getAttribute("aria-expanded")).toBe("false");
    expect(listbox.children).toHaveLength(0);
    expect(listbox.contains(status)).toBe(false);
    expect(status.textContent).toBe("No thread matches “missing”");
  });

  it("hides the empty listbox so it adds no gap above the status", () => {
    render(
      <ThreadSearch threads={threads} query="missing" activeId="pinned" />,
    );

    const listbox = screen.getByRole("listbox", { name: "Threads" });
    const input = screen.getByRole("combobox", { name: "Search threads" });

    expect(listbox.matches(":empty")).toBe(true);
    expect(listbox.classList.contains("empty:hidden")).toBe(true);
    expect(input.getAttribute("aria-controls")).toBe(listbox.id);
  });

  it("says there are no threads yet when the list is empty", () => {
    render(<ThreadSearch threads={[]} query="" activeId="" />);

    expect(screen.getByRole("status").textContent).toBe("No threads yet");
  });
});
