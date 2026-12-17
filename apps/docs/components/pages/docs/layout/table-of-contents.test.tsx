// @vitest-environment jsdom

import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { AssistantPanelProvider } from "../assistant/context";
import { TableOfContents } from "./table-of-contents";

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

function renderActions() {
  vi.stubGlobal("matchMedia", () => new EventTarget());
  const fetchMarkdown = vi.fn(async () => new Response("# Overview"));
  vi.stubGlobal("fetch", fetchMarkdown);
  render(
    <AssistantPanelProvider>
      <TableOfContents
        items={[{ title: "Overview", url: "#overview", depth: 2 }]}
        markdownUrl="/docs.md"
      />
    </AssistantPanelProvider>,
  );
  return fetchMarkdown;
}

it("loads Markdown on demand and falls back to text if the clipboard rejects the item", async () => {
  const writeText = vi.fn(async () => {});
  const write = vi.fn(async () => {
    throw new DOMException("Denied", "NotAllowedError");
  });
  vi.stubGlobal("ClipboardItem", class {});
  vi.stubGlobal("navigator", { clipboard: { write, writeText } });
  const fetchMarkdown = renderActions();
  expect(fetchMarkdown).not.toHaveBeenCalled();
  fireEvent.click(screen.getByRole("button", { name: "Copy page" }));
  expect(write).toHaveBeenCalledOnce();
  await waitFor(() => expect(writeText).toHaveBeenCalledWith("# Overview"));
  expect(fetchMarkdown).toHaveBeenCalledWith("/docs.md");
  expect(fetchMarkdown).toHaveBeenCalledOnce();
});

it("has Markdown ready during the click when only writeText is available", async () => {
  const writeText = vi.fn(async () => {});
  vi.stubGlobal("ClipboardItem", undefined);
  vi.stubGlobal("navigator", { clipboard: { writeText } });
  const fetchMarkdown = renderActions();
  expect(fetchMarkdown).toHaveBeenCalledWith("/docs.md");
  fireEvent.click(await screen.findByRole("button", { name: "Copy page" }));
  expect(writeText).toHaveBeenCalledWith("# Overview");
  expect(fetchMarkdown).toHaveBeenCalledOnce();
});
