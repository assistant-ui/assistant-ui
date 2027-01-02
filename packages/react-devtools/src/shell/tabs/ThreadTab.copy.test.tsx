/** @vitest-environment jsdom */
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ThreadTab } from "./ThreadTab";

(globalThis as Record<string, unknown>).IS_REACT_ACT_ENVIRONMENT = true;

describe("ThreadTab message copy feedback", () => {
  let container: HTMLDivElement;
  let root: Root;
  const writeText = vi.fn(async (_text: string) => {});

  beforeEach(() => {
    container = document.createElement("div");
    root = createRoot(container);
    vi.stubGlobal("navigator", { clipboard: { writeText } });
  });

  afterEach(async () => {
    await act(async () => root.unmount());
    vi.unstubAllGlobals();
    writeText.mockClear();
  });

  const renderMessage = (text: string) =>
    act(async () => {
      root.render(
        <ThreadTab
          apiId={1}
          data={{
            id: 1,
            logs: [],
            state: {
              thread: {
                messages: [
                  {
                    id: "m1",
                    role: "assistant",
                    content: [{ type: "text", text }],
                  },
                ],
              },
            },
          }}
          clearEvents={() => {}}
          theme="light"
          selection={null}
          setSelection={() => {}}
          switchToThread={() => {}}
        />,
      );
    });

  const button = () =>
    container.querySelector<HTMLButtonElement>(
      'button[aria-label="Copy message"]',
    )!;

  it("clears confirmation only when the message text changes", async () => {
    await renderMessage("Hello");
    const copy = button();
    await act(async () => copy.click());
    expect(writeText).toHaveBeenCalledWith("Hello");
    await renderMessage("Hello");
    expect(copy.getAttribute("aria-label")).toBe("Copied");

    await renderMessage("Hello world");
    expect(button()).toBe(copy);
    await act(async () => copy.click());
    expect(writeText).toHaveBeenLastCalledWith("Hello world");
  });

  it("ignores a pending copy that finishes after the message changes", async () => {
    let finish!: () => void;
    writeText.mockReturnValueOnce(
      new Promise<void>((resolve) => {
        finish = resolve;
      }),
    );
    await renderMessage("Hello");
    const copy = button();
    await act(async () => copy.click());
    await renderMessage("Hello world");
    await act(async () => finish());
    expect(button()).toBe(copy);
  });
});
