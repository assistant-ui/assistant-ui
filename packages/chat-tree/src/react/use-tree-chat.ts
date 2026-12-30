"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { ConversationNode, ConversationStatus } from "../nodes.ts";
import { TreeStore, useTreeNode } from "react-unist-statepatch";
import { decodeFrames, diffOptions } from "../wire.ts";

/** Experimental: any release can change it. */
export interface TreeChat {
  /** The conversation's tree, kept current by the server's frames: pass it to `ChatTreeRenderer`. */
  tree: TreeStore<ConversationNode>;
  /** `connecting` until the conversation loads, `error` if its stream was lost or its last run failed. */
  status: ConversationStatus | "connecting";
  /** Sends the user's message; the answer streams into `tree`. */
  send: (text: string) => Promise<void>;
}

const bodyOf = (response: Response): ReadableStream<Uint8Array> => {
  if (!response.ok || !response.body)
    throw new Error(`chat-tree: ${response.status} from the server`);
  return response.body;
};

/** Applies a stream's frames until it ends or `signal` aborts. Throws if it ends before its run does. */
async function follow(
  store: TreeStore<ConversationNode>,
  body: ReadableStream<Uint8Array>,
  signal: AbortSignal,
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
      store.apply(value);
      mounted = true;
    }
  } catch (error) {
    if (!signal.aborted) throw error;
  }
}

/**
 * A conversation the server keeps at `api`: loads it (and follows a run
 * already going), and sends messages to it. `POST api` takes
 * `{ id, text }`; `GET api?id=` answers with the tree so far.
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
  /** The tree whose stream was lost and could not be loaded again. */
  const [failed, setFailed] = useState<typeof tree>();
  /** The stream `tree` follows: one at a time, since two of the same run would apply each frame twice. */
  const following = useRef<AbortController>(undefined);
  /** The tree on the page, so an answer that comes after the page left its conversation is dropped. */
  const shown = useRef<typeof tree>(undefined);

  const load = useCallback(
    async (signal: AbortSignal) => {
      const url = `${api}${api.includes("?") ? "&" : "?"}id=${encodeURIComponent(id)}`;
      await follow(tree, bodyOf(await fetch(url, { signal })), signal);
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
      .catch(() => {
        if (!signal.aborted) setFailed(tree);
      });
    return () => {
      shown.current = undefined;
      following.current?.abort();
    };
  }, [load, tree]);

  const send = useCallback(
    async (text: string) => {
      const controller = new AbortController();
      const { signal } = controller;
      const body = bodyOf(
        await fetch(api, {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({ id, text }),
          signal,
        }),
      );
      if (shown.current !== tree) return controller.abort();
      following.current?.abort();
      following.current = controller;
      setFailed(undefined);
      try {
        await follow(tree, body, signal);
      } catch {
        // The connection broke, not the run: the rest of it is in a new stream.
        await load(signal).catch(() => {
          if (!signal.aborted) setFailed(tree);
        });
      }
    },
    [api, id, tree, load],
  );

  const status = failed === tree ? "error" : (root?.status ?? "connecting");
  return { tree, status, send };
}
