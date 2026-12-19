// @vitest-environment jsdom

import { act, screen } from "@testing-library/react";
import { expect, it, vi } from "vitest";
import { renderXuluxThread } from "../../../test/xulux-thread";
import { XuluxThread } from "./XuluxThread";

const load = vi.hoisted(() => vi.fn<() => Promise<void>>());
vi.mock("./XuluxMarkdownText", async (importOriginal) => {
  await load();
  return { ...(await importOriginal<typeof import("./XuluxMarkdownText")>()) };
});

it("continues displaying streamed text if Markdown fails to load", async () => {
  const onCaughtError = vi.fn();
  const { reply } = renderXuluxThread(XuluxThread, { onCaughtError });
  load.mockRejectedValueOnce(new Error("Markdown unavailable"));
  reply("**First**");
  await act(() => vi.dynamicImportSettled());
  expect(onCaughtError).toHaveBeenCalledOnce();
  expect(screen.getByText("**First**")).toBeTruthy();
  reply("**First** and **second**");
  expect(screen.getByText("**First** and **second**")).toBeTruthy();
  expect(screen.getByText("Hello")).toBeTruthy();
});
