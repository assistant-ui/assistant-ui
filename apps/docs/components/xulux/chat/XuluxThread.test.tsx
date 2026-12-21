// @vitest-environment jsdom

import { act, screen, waitFor } from "@testing-library/react";
import { expect, it, vi } from "vitest";
import { renderXuluxThread } from "../../../test/xulux-thread";

const chunks = vi.hoisted(() => ({
  markdown: vi.fn<() => Promise<void>>(),
  shiki: vi.fn(),
}));

vi.mock("./XuluxMarkdownText", async (importOriginal) => {
  await chunks.markdown();
  return { ...(await importOriginal<typeof import("./XuluxMarkdownText")>()) };
});

vi.mock("react-shiki", async (importOriginal) => {
  chunks.shiki();
  return { ...(await importOriginal<typeof import("react-shiki")>()) };
});

it("loads Markdown on first assistant text and Shiki on the first highlighted block", async () => {
  const { XuluxThread } = await import("./XuluxThread");
  const { reply, container } = renderXuluxThread(XuluxThread);
  expect(screen.getByText("Hello")).toBeTruthy();
  expect(chunks.markdown).not.toHaveBeenCalled();
  expect(chunks.shiki).not.toHaveBeenCalled();

  let finish!: () => void;
  const pending = new Promise<void>((resolve) => {
    finish = resolve;
  });
  chunks.markdown.mockReturnValueOnce(pending);
  try {
    reply("**First**");
    expect(screen.getByText("**First**")).toBeTruthy();
    reply("**First** and **second**");
    expect(screen.getByText("**First** and **second**")).toBeTruthy();
  } finally {
    await act(async () => {
      finish();
      await vi.dynamicImportSettled();
    });
  }
  expect(
    screen.getByText("second").closest('[data-streamdown="strong"]'),
  ).not.toBeNull();
  expect(chunks.markdown).toHaveBeenCalledOnce();

  reply(
    '```ask-question\n{"options":[{"label":"Continue","prompt":"Go on"}]}\n```',
  );
  expect(screen.getByRole("button", { name: "Continue" })).toBeTruthy();
  reply("```text\nPlain output\n```");
  expect(container.querySelector("pre code")?.textContent).toBe("Plain output");
  expect(chunks.shiki).not.toHaveBeenCalled();

  reply("```ts\nconst count = 1;\n```");
  expect(container.querySelector("pre code")?.textContent).toBe(
    "const count = 1;",
  );
  await act(() => vi.dynamicImportSettled());
  await waitFor(() =>
    expect(container.querySelector("pre .rs-line-number")).not.toBeNull(),
  );
  expect(chunks.shiki).toHaveBeenCalledOnce();
});
