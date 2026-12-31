"use client";

import { useCallback, useEffect, useMemo, useRef } from "react";
import type { ConversationNode, ConversationStatus } from "../nodes.ts";
import { TreeStore, useTreeNode } from "react-unist-statepatch";
import { decodeFrames, diffOptions } from "../wire.ts";

/** Experimental: any release can change it. */
export interface TreeChat {
  /** The conversation's tree, kept current by the server's frames: pass it to `ChatTreeRenderer`. */
  tree: TreeStore<ConversationNode>;
  /** `connecting` until the conversation loads, `error` if its stream was lost or its last run failed. */
  status: ConversationStatus | "connecting";
  /** Sends the user's message; the answer streams into `tree`. Rejects if the server refuses the message, or if the answer is lost: `tree` then says why, and the server may still have the message. */
  send: (text: string) => Promise<void>;
}

const bodyOf = (response: Response): ReadableStream<Uint8Array> => {
  if (!response.ok || !response.body)
    throw new Error(`chat-tree: ${response.status} from the server`);
  return response.body;
};

class ConversationGone extends Error {
  constructor() {
    super("The server no longer has this conversation.");
  }
}

const LOST =
  "The connection was lost. The server may already have your message.";

/** Keeps what `store` shows and says why no more comes. A lost stream does not tell whether a tool stopped. */
function lose(
  store: TreeStore<ConversationNode>,
  id: string,
  error: unknown,
  sent = false,
): void {
  const tree = store.get();
  const lost = tree || sent ? LOST : "The chat could not load.";
  store.set({
    type: "conversation",
    id,
    status: "error",
    error: error instanceof ConversationGone ? error.message : lost,
    children: (tree?.children ?? []).map((message) => ({
      ...message,
      children: message.children.map((node) =>
        node.type === "tool-call" &&
        (node.status === "streaming" || node.status === "running")
          ? { ...node, status: "connection-lost" as const }
          : node,
      ),
    })),
  });
}

/**
 * Applies a stream's frames until it ends or `signal` aborts. Throws if it
 * ends before its run does, or if its mount lacks a message in `known`:
 * messages are only ever added, so the server lost the conversation.
 */
async function follow(
  store: TreeStore<ConversationNode>,
  body: ReadableStream<Uint8Array>,
  signal: AbortSignal,
  known: readonly string[] = [],
): Promise<void> {
  const reader = decodeFrames(body).getReader();
  let mounted = false;
  try {
    for (;;) {
      const { done, value } = await reader.read();
      if (signal.aborted) return;
      if (done) {
        // A proxy's time limit ends a response like a finished one.
        if (!mounted || store.get()?.status === "running")
          throw new Error("chat-tree: the stream ended before its run");
        return;
      }
      const [first] = value;
      if (first?.op === "mount") {
        const { children } = first.value as ConversationNode;
        const ids = new Set(children.map((message) => message.id));
        if (!known.every((id) => ids.has(id))) throw new ConversationGone();
      }
      store.apply(value);
      mounted = true;
    }
  } catch (error) {
    if (signal.aborted) return;
    await reader.cancel().catch(() => {});
    throw error;
  }
}

/**
 * A conversation the server keeps at `api`: loads it (and follows a run
 * already going), and sends messages to it. `POST api` takes
 * `{ id, message: { id, text } }`; `GET api?id=` answers with the tree so far.
 *
 * Experimental: any release can change it.
 */
export function useTreeChat({
  api,
  id,
}: {
  api: string;
  id: string;
}): TreeChat {
  // A tree per conversation, so frames of the one before cannot reach it.
  const tree = useMemo(
    () => new TreeStore<ConversationNode>(undefined, diffOptions),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [api, id],
  );
  const root = useTreeNode<ConversationNode>(tree);
  /** The stream `tree` follows: one at a time, since two of the same run would apply each frame twice. */
  const following = useRef<AbortController>(undefined);
  /** The tree on the page, so an answer that comes after the page left its conversation is dropped. */
  const shown = useRef<typeof tree>(undefined);

  const load = useCallback(
    async (signal: AbortSignal, ...sent: string[]) => {
      const url = `${api}${api.includes("?") ? "&" : "?"}id=${encodeURIComponent(id)}`;
      const body = bodyOf(await fetch(url, { signal }));
      const shown = tree.get()?.children.map((message) => message.id) ?? [];
      await follow(tree, body, signal, [...shown, ...sent]);
    },
    [api, id, tree],
  );

  useEffect(() => {
    const controller = new AbortController();
    const { signal } = controller;
    following.current = controller;
    shown.current = tree;
    load(signal)
      .catch((error) => {
        // A stream that broke after its mount can be read again; one that never came cannot.
        if (signal.aborted || tree.get() === undefined) throw error;
        return load(signal);
      })
      .catch((error) => {
        if (!signal.aborted) lose(tree, id, error);
      });
    return () => {
      shown.current = undefined;
      following.current?.abort();
    };
  }, [load, id, tree]);

  const send = useCallback(
    async (text: string) => {
      const controller = new AbortController();
      const { signal } = controller;
      // Not `crypto.randomUUID`, which a page served over plain http lacks.
      const messageId = `${Date.now().toString(36)}-${Math.random().toString(36).slice(2)}`;
      const body = bodyOf(
        await fetch(api, {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({ id, message: { id: messageId, text } }),
          signal,
        }),
      );
      if (shown.current !== tree) return controller.abort();
      following.current?.abort();
      following.current = controller;
      try {
        await follow(tree, body, signal);
      } catch {
        // The connection broke, not the run: the rest of it is in a new stream.
        await load(signal, messageId).catch((error) => {
          if (signal.aborted) return;
          lose(tree, id, error, true);
          throw error;
        });
      }
    },
    [api, id, tree, load],
  );

  return { tree, status: root?.status ?? "connecting", send };
}
