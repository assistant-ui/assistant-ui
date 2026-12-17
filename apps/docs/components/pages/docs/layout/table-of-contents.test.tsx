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

it("loads the Markdown for Copy page only when requested", async () => {
  vi.stubGlobal("matchMedia", () => new EventTarget());
  const fetchMarkdown = vi.fn(async () => new Response("# Overview"));
  vi.stubGlobal("fetch", fetchMarkdown);
  const writeText = vi.fn(async () => {});
  vi.stubGlobal("navigator", { clipboard: { writeText } });
  render(
    <AssistantPanelProvider>
      <TableOfContents
        items={[{ title: "Overview", url: "#overview", depth: 2 }]}
        markdownUrl="/docs.md"
      />
    </AssistantPanelProvider>,
  );
  expect(fetchMarkdown).not.toHaveBeenCalled();
  fireEvent.click(screen.getByRole("button", { name: "Copy page" }));
  await waitFor(() => expect(writeText).toHaveBeenCalledWith("# Overview"));
  expect(fetchMarkdown).toHaveBeenCalledWith("/docs.md");
  expect(fetchMarkdown).toHaveBeenCalledOnce();
});
