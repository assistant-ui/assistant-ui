// @vitest-environment jsdom
import { act, renderHook, waitFor } from "@testing-library/react";
import { useLayoutEffect } from "react";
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
      const { id, message } = JSON.parse(init.body as string);
      return store.get(id).run(message, reply);
    }),
  );
  return { store, signals };
}

/** `response` cut after `frames`: in an error, or in a normal end as from a proxy's time limit. */
function cutAfter(
  response: Response,
  frames: number,
  how: "breaks" | "ends" = "breaks",
) {
  const reader = response.body!.getReader();
  return new Response(
    new ReadableStream<Uint8Array>({
      async pull(controller) {
        if (frames-- === 0) {
          if (how === "breaks") controller.error(new Error("offline"));
          else controller.close();
          await reader.cancel();
          return;
        }
        const { value, done } = await reader.read();
        if (done) controller.close();
        else controller.enqueue(value);
      },
    }),
  );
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

  it("stops the load for a message sent as the page mounts", async () => {
    const { store, signals } = serve(async (builder, changed) => {
      builder.appendText("prose", "0", "Hi");
      await changed();
      builder.appendText("prose", "0", " there");
    });
    let sent: Promise<void> | undefined;
    const { result } = renderHook(() => {
      const chat = useTreeChat({ api: "/api", id: "a" });
      // A layout effect runs before the hook's own effect starts the load.
      useLayoutEffect(() => {
        sent ??= chat.send("Hello");
      });
      return chat;
    });
    await act(async () => {
      await sent;
    });
    expect(signals.map((signal) => signal.aborted)).toEqual([false, true]);
    expect(result.current.tree.get()).toEqual(store.get("a").tree);
  });

  it("leaves another conversation alone when an answer comes after the page left its own", async () => {
    serve(async (builder) => {
      builder.appendText("prose", "0", "Hi");
    });
    const served = fetch;
    let answer = () => {};
    const signals: AbortSignal[] = [];
    vi.stubGlobal("fetch", async (url: string, init: RequestInit) => {
      if (init.method === "POST")
        await new Promise<void>((resolve) => (answer = resolve));
      else signals.push(init.signal!);
      return served(url, init);
    });
    let sent: Promise<void> | undefined;
    const { result, rerender } = renderHook(
      ({ id }) => {
        const chat = useTreeChat({ api: "/api", id });
        useLayoutEffect(() => {
          sent ??= chat.send("Hello");
        });
        return chat;
      },
      { initialProps: { id: "a" } },
    );
    rerender({ id: "b" });
    await waitFor(() => expect(result.current.status).toBe("idle"));
    await act(async () => {
      answer();
      await sent;
    });
    expect(signals.map((signal) => signal.aborted)).toEqual([true, false]);
    expect(result.current.tree.get()?.children).toEqual([]);
  });

  it("starts from an empty tree for another conversation, and stops following the first", async () => {
    let finish = () => {};
    const { store, signals } = serve(async (builder, changed) => {
      builder.appendText("prose", "0", "Hi");
      await changed();
      await new Promise<void>((resolve) => (finish = resolve));
      builder.appendText("prose", "0", " there");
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
    await act(async () => {
      finish();
      await vi.waitFor(() => expect(store.get("a").running).toBe(false));
    });
    expect(textOf(store.get("a").tree)).toContain("Hi there");
    expect(result.current.tree.get()?.children).toEqual([]);
    unmount();
    expect(signals.every((signal) => signal.aborted)).toBe(true);
  });

  // A sent run's stream: a mount, then a frame with "Hi".
  it.each([
    ["breaks", 2],
    ["ends", 2],
    ["ends", 1],
    ["ends", 0],
  ] as const)(
    "reads the rest of a run in a new stream when its own %s after %i frames",
    async (how, frames) => {
      let finish = () => {};
      const { store } = serve(async (builder, changed) => {
        builder.appendText("prose", "0", "Hi");
        await changed();
        await new Promise<void>((resolve) => (finish = resolve));
        builder.appendText("prose", "0", " there");
      });
      const served = fetch;
      vi.stubGlobal("fetch", async (url: string, init: RequestInit) => {
        const response = await served(url, init);
        if (init.method !== "POST") {
          finish();
          return response;
        }
        return cutAfter(response, frames, how);
      });
      const { result } = renderHook(() =>
        useTreeChat({ api: "/api", id: "a" }),
      );
      await waitFor(() => expect(result.current.status).toBe("idle"));
      await act(() => result.current.send("Hello"));
      expect(result.current.status).toBe("idle");
      expect(result.current.tree.get()).toEqual(store.get("a").tree);
      expect(textOf(result.current.tree.get())).toContain("Hi there");
    },
  );

  it.each([
    ["breaks", 1],
    ["ends", 1],
  ] as const)(
    "reads a run it joined again when that stream %s after %i frames",
    async (how, frames) => {
      let finish = () => {};
      const { store } = serve(async () => {});
      void store
        .get("a")
        .run({ id: "hello", text: "Hello" }, async (builder) => {
          await new Promise<void>((resolve) => (finish = resolve));
          builder.appendText("prose", "0", "Hi there");
        });
      const served = fetch;
      let loads = 0;
      vi.stubGlobal("fetch", async (url: string, init: RequestInit) => {
        const response = await served(url, init);
        if (loads++ > 0) {
          finish();
          return response;
        }
        return cutAfter(response, frames, how);
      });
      const { result } = renderHook(() =>
        useTreeChat({ api: "/api", id: "a" }),
      );
      await waitFor(() => expect(result.current.status).toBe("idle"));
      expect(textOf(result.current.tree.get())).toContain("Hi there");
      expect(loads).toBe(2);
    },
  );

  it.each([
    ["sent", "breaks"],
    ["joined", "breaks"],
    ["sent", "ends"],
    ["joined", "ends"],
  ] as const)(
    "keeps the last frame and reports an error when a %s run's stream and its recovery both end early (%s)",
    async (source, how) => {
      const { store } = serve(async () => {});
      const conversation = store.get("a");
      const served = fetch;
      let finish = () => {};
      const start = (message = { id: "hello", text: "Hello" }) =>
        conversation.run(message, async (builder, changed) => {
          builder.appendText("prose", "0", "Partial answer");
          await changed();
          await new Promise<void>((resolve) => (finish = resolve));
        });
      let loads = 0;
      if (source === "joined") start();
      vi.stubGlobal("fetch", async (url: string, init: RequestInit) => {
        if (source === "sent" && init.method !== "POST" && loads === 0)
          return served(url, init);
        const response =
          init.method === "POST"
            ? start(JSON.parse(init.body as string).message)
            : await served(url, init);
        return cutAfter(response, ++loads === 1 ? 2 : 1, how);
      });
      const { result } = renderHook(() =>
        useTreeChat({ api: "/api", id: "a" }),
      );
      try {
        if (source === "sent") {
          await waitFor(() => expect(result.current.status).toBe("idle"));
          await act(() =>
            expect(result.current.send("Hello")).rejects.toThrow(),
          );
        }
        await waitFor(() => expect(result.current.status).toBe("error"));
        expect(loads).toBe(2);
        expect(textOf(result.current.tree.get())).toContain("Partial answer");
      } finally {
        finish();
      }
    },
  );

  it("keeps the question if another tab writes to the restarted server before the retry", async () => {
    serve(async () => {});
    const { result } = renderHook(() => useTreeChat({ api: "/api", id: "a" }));
    await waitFor(() => expect(result.current.status).toBe("idle"));
    const served = fetch;
    const fresh = new ConversationStore({ flushMs: 0 }).get("a");
    vi.stubGlobal("fetch", async (url: string, init: RequestInit) => {
      if (init.method === "POST") return cutAfter(await served(url, init), 1);
      await fresh
        .run({ id: "other-tab", text: "Other tab" }, async () => {})
        .text();
      return fresh.response();
    });
    await act(() =>
      expect(result.current.send("Hello")).rejects.toThrow(
        "The server no longer has this conversation.",
      ),
    );
    expect(textOf(result.current.tree.get())).toContain("Hello");
  });

  it("rejects a message lost before its first frame, though another tab wrote to the restarted server", async () => {
    serve(async () => {});
    const { result } = renderHook(() => useTreeChat({ api: "/api", id: "a" }));
    await waitFor(() => expect(result.current.status).toBe("idle"));
    const fresh = new ConversationStore({ flushMs: 0 }).get("a");
    vi.stubGlobal("fetch", async (_: string, init: RequestInit) => {
      if (init.method === "POST") return new Response("");
      await fresh
        .run({ id: "other", text: "Other tab" }, async () => {})
        .text();
      return fresh.response();
    });
    const gone = "The server no longer has this conversation.";
    await act(() => expect(result.current.send("Hello")).rejects.toThrow(gone));
    expect(result.current.tree.get()?.error).toBe(gone);
    expect(textOf(result.current.tree.get())).not.toContain("Other tab");
  });

  it("stops reading another tab's run after a restart, and can send into its conversation", async () => {
    serve(async () => {});
    const { result } = renderHook(() => useTreeChat({ api: "/api", id: "a" }));
    await waitFor(() => expect(result.current.status).toBe("idle"));
    const served = fetch;
    const fresh = new ConversationStore({ flushMs: 0 }).get("a");
    let finish = () => {};
    const stopped = vi.fn();
    vi.stubGlobal("fetch", async (url: string, init: RequestInit) => {
      if (init.method === "POST") return cutAfter(await served(url, init), 1);
      void fresh.run(
        { id: "other-tab", text: "Other tab" },
        () => new Promise((r) => (finish = r)),
      );
      const reader = fresh.response().body!.getReader();
      return new Response(
        new ReadableStream<Uint8Array>({
          pull: async (controller) =>
            controller.enqueue((await reader.read()).value!),
          cancel: stopped,
        }),
      );
    });
    await act(() =>
      expect(result.current.send("Hello")).rejects.toThrow("no longer has"),
    );
    expect(stopped).toHaveBeenCalledOnce();
    finish();
    await vi.waitFor(() => expect(fresh.running).toBe(false));
    vi.stubGlobal("fetch", async () =>
      fresh.run({ id: "hello", text: "Hello" }, async () => {}),
    );
    await act(() => result.current.send("Hello"));
    expect(result.current.status).toBe("idle");
    expect(result.current.tree.get()).toEqual(fresh.tree);
    expect(textOf(fresh.tree)).toContain("Other tab");
  });

  it("says when a stream is lost and cannot be read again", async () => {
    const { store } = serve(async () => {});
    const { result } = renderHook(() => useTreeChat({ api: "/api", id: "a" }));
    await waitFor(() => expect(result.current.status).toBe("idle"));
    vi.stubGlobal("fetch", async (_: string, init: RequestInit) => {
      if (init.method !== "POST") throw new Error("offline");
      return new Response(
        new ReadableStream({
          pull: (controller) => controller.error(new Error("offline")),
        }),
      );
    });
    await act(() =>
      expect(result.current.send("Hello")).rejects.toThrow("offline"),
    );
    expect(result.current.status).toBe("error");
    vi.stubGlobal("fetch", async () =>
      store.get("a").run({ id: "again", text: "Again" }, async () => {}),
    );
    await act(() => result.current.send("Again"));
    expect(result.current.status).toBe("idle");
    expect(textOf(result.current.tree.get())).toContain("Again");
  });

  it("rejects a message the server lost before it answered", async () => {
    serve(async () => {});
    const served = fetch;
    vi.stubGlobal("fetch", async (url: string, init: RequestInit) =>
      init.method === "POST" ? new Response("") : served(url, init),
    );
    const { result } = renderHook(() => useTreeChat({ api: "/api", id: "a" }));
    await waitFor(() => expect(result.current.status).toBe("idle"));
    const gone = "The server no longer has this conversation.";
    await act(() => expect(result.current.send("Hello")).rejects.toThrow(gone));
    expect(result.current.status).toBe("error");
    expect(result.current.tree.get()?.error).toBe(gone);
  });

  it("keeps the endpoint's own query", async () => {
    serve(async () => {});
    const { result } = renderHook(() =>
      useTreeChat({ api: "/api?team=1", id: "a b" }),
    );
    await waitFor(() => expect(result.current.status).toBe("idle"));
    expect(vi.mocked(fetch).mock.calls[0]![0]).toBe("/api?team=1&id=a%20b");
  });

  it.each([
    ["is refused", 500],
    ["is empty", 200],
  ])(
    "says when the conversation could not load: the answer %s",
    async (_, status) => {
      vi.stubGlobal(
        "fetch",
        vi.fn(async () => new Response("", { status })),
      );
      const { result } = renderHook(() =>
        useTreeChat({ api: "/api", id: "a" }),
      );
      await waitFor(() => expect(result.current.status).toBe("error"));
    },
  );

  it("rejects a message the server refuses", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => new Response("", { status: 500 })),
    );
    const { result } = renderHook(() => useTreeChat({ api: "/api", id: "a" }));
    await expect(result.current.send("Hello")).rejects.toThrow("500");
  });
});
