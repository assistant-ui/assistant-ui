// @vitest-environment jsdom

import { act, renderHook, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { toast } from "sonner";
import { useMarkdownCopy } from "./use-markdown-copy";

const { toastMock } = vi.hoisted(() => ({
  toastMock: {
    error: vi.fn(),
    success: vi.fn(),
  },
}));

vi.mock("sonner", async (importOriginal) => ({
  ...(await importOriginal<typeof import("sonner")>()),
  toast: toastMock,
}));

function stubItemClipboard() {
  let text: Promise<Blob> | undefined;
  vi.stubGlobal(
    "ClipboardItem",
    class {
      constructor(data: Record<string, Promise<Blob>>) {
        text = data["text/plain"];
      }
    },
  );
  const write = vi.fn(async () => {
    await text;
  });
  const writeText = vi.fn();
  vi.stubGlobal("navigator", { clipboard: { write, writeText } });
  return { write, writeText, readText: () => text };
}

describe("useMarkdownCopy", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.clearAllMocks();
    Reflect.deleteProperty(document, "execCommand");
  });

  it("copies only the current platform through the clipboard fallback", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async (input: RequestInfo | URL) => ({
        ok: true,
        text: async () => `Content for ${String(input)}`,
      })),
    );
    vi.stubGlobal("navigator", {});
    const execCommand = vi.fn(() => {
      expect(document.querySelector("textarea")?.value).toBe(
        "Content for /docs/example.md?platform=rn",
      );
      return true;
    });
    Object.defineProperty(document, "execCommand", {
      configurable: true,
      value: execCommand,
    });
    const { result, rerender } = renderHook(({ url }) => useMarkdownCopy(url), {
      initialProps: { url: "/docs/example.md" },
    });

    act(() => result.current.prefetch());
    await waitFor(() => expect(result.current.isLoading).toBe(false));
    rerender({ url: "/docs/example.md?platform=rn" });
    act(() => result.current.copy());
    expect(execCommand).not.toHaveBeenCalled();
    await waitFor(() =>
      expect(toast.success).toHaveBeenCalledWith("Copied to clipboard"),
    );
    expect(execCommand).toHaveBeenCalledWith("copy");
    expect(toast.error).not.toHaveBeenCalled();
    expect(document.querySelector("textarea")).toBeNull();
  });

  it("starts the clipboard write during the click even when Markdown is pending", async () => {
    vi.stubGlobal("fetch", async () => new Response("# Overview"));
    const { write, readText } = stubItemClipboard();
    const { result } = renderHook(() => useMarkdownCopy("/docs.md"));
    await act(async () => {
      result.current.copy();
      expect(write).toHaveBeenCalledOnce();
      expect(await readText()).toEqual(
        expect.objectContaining({ type: "text/plain", size: 10 }),
      );
    });
  });

  it("reports a failed Markdown request and retries the copy on the next click", async () => {
    const fetchMarkdown = vi
      .fn()
      .mockResolvedValueOnce(new Response(null, { status: 500 }))
      .mockResolvedValueOnce(new Response("# Retry"));
    vi.stubGlobal("fetch", fetchMarkdown);
    const { writeText } = stubItemClipboard();
    const { result } = renderHook(() => useMarkdownCopy("/docs.md"));
    await act(async () => result.current.copy());
    expect(toast.error).toHaveBeenCalledWith(
      "Failed to load Markdown. Please try again.",
    );
    expect(writeText).not.toHaveBeenCalled();
    expect(toast.success).not.toHaveBeenCalled();
    expect(result.current.isLoading).toBe(false);
    await act(async () => result.current.copy());
    expect(fetchMarkdown).toHaveBeenCalledTimes(2);
    expect(toast.success).toHaveBeenCalledWith("Copied to clipboard");
  });
});
