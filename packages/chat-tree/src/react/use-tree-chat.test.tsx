// @vitest-environment jsdom
import { act, renderHook, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { ConversationNode } from "../nodes.ts";
import { ConversationStore } from "../server/conversation.ts";
import { useTreeChat } from "./use-tree-chat.ts";

afterEach(() => vi.unstubAllGlobals());

/** A server with one conversation store, whose answers `reply` streams. */
function serve(
  reply: Parameters<ReturnType<ConversationStore["get"]>["run"]>[1],
) {
  const store = new ConversationStore({ flushMs: 0 });
  const signals: AbortSignal[] = [];
  vi.stubGlobal(
    "fetch",
    vi.fn(async (url: string, init: RequestInit) => {
      signals.push(init.signal!);
      if (init.method !== "POST")
        return store
          .get(new URL(url, "http://a").searchParams.get("id")!)
          .response();
      const { id, text } = JSON.parse(init.body as string);
      return store.get(id).run(text, reply);
    }),
  );
  return { store, signals };
}

const textOf = (tree: ConversationNode | undefined) =>
  JSON.stringify(tree?.children ?? []);

describe("useTreeChat", () => {
  it("loads the conversation, and draws the answer to a message", async () => {
    const { store } = serve(async (builder, changed) => {
      builder.appendText("prose", "0", "Hi");
      await changed();
      builder.appendText("prose", "0", " there");
    });
    const { result } = renderHook(() => useTreeChat({ api: "/api", id: "a" }));
    expect(result.current.status).toBe("connecting");
    await waitFor(() => expect(result.current.status).toBe("idle"));
    await act(() => result.current.send("Hello"));
    expect(result.current.tree.get()).toEqual(store.get("a").tree);
    expect(textOf(result.current.tree.get())).toContain("Hi there");
  });

  it("follows one stream at a time: a message sent before the load answers takes over", async () => {
    let finish = () => {};
    const { store, signals } = serve(async (builder, changed) => {
      builder.appendText("prose", "0", "Hi");
      await changed();
      await new Promise<void>((resolve) => (finish = resolve));
      builder.appendText("prose", "0", " there");
    });
    const { result } = renderHook(() => useTreeChat({ api: "/api", id: "a" }));
    const sent = result.current.send("Hello");
    await waitFor(() =>
      expect(textOf(result.current.tree.get())).toContain("Hi"),
    );
    expect(signals.map((signal) => signal.aborted)).toEqual([true, false]);
    await act(async () => {
      finish();
      await sent;
    });
    expect(result.current.tree.get()).toEqual(store.get("a").tree);
  });

  it("starts from an empty tree for another conversation, and stops following the first", async () => {
    const { signals } = serve(async (builder, changed) => {
      builder.appendText("prose", "0", "Hi");
      await changed();
      await new Promise(() => {});
    });
    const { result, rerender, unmount } = renderHook(
      ({ id }) => useTreeChat({ api: "/api", id }),
      { initialProps: { id: "a" } },
    );
    await waitFor(() => expect(result.current.status).toBe("idle"));
    void result.current.send("Hello");
    await waitFor(() => expect(result.current.status).toBe("running"));
    rerender({ id: "b" });
    await waitFor(() => expect(result.current.status).toBe("idle"));
    expect(result.current.tree.get()?.children).toEqual([]);
    unmount();
    expect(signals.every((signal) => signal.aborted)).toBe(true);
  });

  it("rejects a message the server refuses", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => new Response("", { status: 500 })),
    );
    const { result } = renderHook(() => useTreeChat({ api: "/api", id: "a" }));
    await expect(result.current.send("Hello")).rejects.toThrow("500");
  });
});
