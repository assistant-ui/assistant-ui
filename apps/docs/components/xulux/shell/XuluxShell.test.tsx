// @vitest-environment jsdom

import { act, fireEvent, screen } from "@testing-library/react";
import { expect, it, vi } from "vitest";
import { renderXuluxShell } from "../../../test/xulux-shell";

const chunks = vi.hoisted(() => ({
  resizable: vi.fn<() => Promise<void>>(),
  learnCanvas: vi.fn<() => Promise<void>>(),
}));

vi.mock("react-resizable-panels", async (importOriginal) => {
  await chunks.resizable();
  return {
    ...(await importOriginal<typeof import("react-resizable-panels")>()),
  };
});

vi.mock("../learn/LearnCanvas", async (importOriginal) => {
  await chunks.learnCanvas();
  return {
    ...(await importOriginal<typeof import("../learn/LearnCanvas")>()),
  };
});

it("defers desktop preview resizing and LearnCanvas on landing, preserves chat focus and draft while loading, and mounts one iframe", async () => {
  const { XuluxShell } = await import("./XuluxShell");
  const { setMessages } = renderXuluxShell(XuluxShell, {
    initialWidth: 1280,
    mode: "playground",
  });

  expect(chunks.resizable).not.toHaveBeenCalled();
  expect(chunks.learnCanvas).not.toHaveBeenCalled();

  const landingInput = screen.getByRole("textbox");
  fireEvent.change(landingInput, { target: { value: "Build a ChatGPT app" } });
  fireEvent.click(screen.getByRole("button", { name: "Send prompt" }));

  setMessages([
    { id: "u1", role: "user", content: "Build a ChatGPT app" },
    { id: "a1", role: "assistant", content: "Preparing your assistant." },
  ]);
  await act(() => vi.dynamicImportSettled());

  const composer = screen.getByRole("textbox");
  composer.focus();
  fireEvent.change(composer, { target: { value: "Keep this draft" } });
  expect(document.activeElement).toBe(composer);
  expect(chunks.resizable).not.toHaveBeenCalled();
  expect(chunks.learnCanvas).not.toHaveBeenCalled();

  let finish!: () => void;
  const started = new Promise<void>((resolve) => {
    chunks.resizable.mockImplementationOnce(
      () =>
        new Promise<void>((release) => {
          finish = release;
          resolve();
        }),
    );
  });

  setMessages([
    { id: "u1", role: "user", content: "Build a ChatGPT app" },
    {
      id: "a1",
      role: "assistant",
      content: [
        { type: "text", text: "Preparing your assistant." },
        {
          type: "tool-call",
          toolCallId: "tc-preview-1",
          toolName: "openTemplatePreview",
          args: {},
          argsText: "{}",
          result: {
            success: true,
            templateId: "chatgpt",
            previewUrl: "/demos/chatgpt",
            title: "ChatGPT Preview",
          },
        },
      ],
    },
  ]);

  await started;
  try {
    expect(document.activeElement).toBe(composer);
    expect(screen.getByDisplayValue("Keep this draft")).toBe(composer);
    fireEvent.change(composer, {
      target: { value: "Keep this draft while loading" },
    });
    expect(document.querySelectorAll("iframe")).toHaveLength(0);
  } finally {
    await act(async () => {
      finish();
      await vi.dynamicImportSettled();
    });
  }

  expect(chunks.resizable).toHaveBeenCalledOnce();
  expect(chunks.learnCanvas).not.toHaveBeenCalled();
  expect(screen.getByRole("separator")).toBeTruthy();
  const iframes = document.querySelectorAll("iframe");
  expect(iframes).toHaveLength(1);
  expect(iframes[0]?.getAttribute("src")).toContain("/demos/chatgpt");
  expect(
    screen.getByDisplayValue("Keep this draft while loading"),
  ).toBeTruthy();
  expect(screen.getByText("Preparing your assistant.")).toBeTruthy();
}, 30_000);
