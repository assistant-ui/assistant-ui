// @vitest-environment jsdom

import { act, renderHook } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

const KEY = "aui-library-saved";

const load = async () => {
  vi.resetModules();
  return import("./saved-items");
};

const thread = { href: "/library/components/thread", title: "Thread" };
const composer = { href: "/library/components/composer", title: "Composer" };

beforeEach(() => {
  localStorage.clear();
  vi.restoreAllMocks();
});

describe("saved items", () => {
  it("saves newest first and removes an item on its second toggle", async () => {
    const { toggleSavedItem, useSavedItems } = await load();
    const { result } = renderHook(() => useSavedItems());

    act(() => toggleSavedItem(thread));
    act(() => toggleSavedItem(composer));
    expect(result.current).toEqual([composer, thread]);

    act(() => toggleSavedItem(thread));
    expect(result.current).toEqual([composer]);
    expect(JSON.parse(localStorage.getItem(KEY)!)).toEqual([composer]);
  });

  it.each([
    ["malformed JSON", "{not json"],
    ["a value that is not a list", JSON.stringify({ href: "/x" })],
  ])("reads %s as nothing saved", async (_, raw) => {
    localStorage.setItem(KEY, raw);
    const { useSavedItems } = await load();

    expect(renderHook(() => useSavedItems()).result.current).toEqual([]);
  });

  it("drops entries without a string href and title", async () => {
    localStorage.setItem(
      KEY,
      JSON.stringify([thread, { href: "/library/x" }, { title: "No link" }, 4]),
    );
    const { useSavedItems } = await load();

    expect(renderHook(() => useSavedItems()).result.current).toEqual([thread]);
  });

  it("keeps saving for the page when storage is blocked", async () => {
    vi.spyOn(Storage.prototype, "getItem").mockImplementation(() => {
      throw new Error("blocked");
    });
    vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => {
      throw new Error("blocked");
    });
    const { toggleSavedItem, useSavedItems } = await load();
    const { result } = renderHook(() => useSavedItems());

    act(() => toggleSavedItem(thread));
    expect(result.current).toEqual([thread]);
  });
});
