"use client";

import { useCallback, useEffect, useState } from "react";
import type { ConversationNode, ConversationStatus } from "../nodes.ts";
import { TreeStore, useTreeNode } from "react-unist-statepatch";
import { decodeFrames, diffOptions } from "../wire.ts";

export interface TreeChat {
  /** The conversation's tree, kept current by the server's frames: pass it to `ChatTreeRenderer`. */
  tree: TreeStore<ConversationNode>;
  status: ConversationStatus | "connecting";
  /** Sends the user's message; the answer streams into `tree`. */
  send: (text: string) => Promise<void>;
}

async function follow(
  store: TreeStore<ConversationNode>,
  response: Response,
): Promise<void> {
  if (!response.ok || !response.body)
    throw new Error(`chat-tree: ${response.status} from the server`);
  const reader = decodeFrames(response.body).getReader();
  for (;;) {
    const { done, value } = await reader.read();
    if (done) return;
    store.apply(value);
  }
}

/**
 * A conversation the server keeps at `api`: loads it (and follows a run
 * already going), and sends messages to it. `POST api` takes
 * `{ id, text }`; `GET api?id=` answers with the tree so far.
 */
export function useTreeChat({
  api,
  id,
}: {
  api: string;
  id: string;
}): TreeChat {
  const [tree] = useState(
    () => new TreeStore<ConversationNode>(undefined, diffOptions),
  );
  const root = useTreeNode<ConversationNode>(tree);

  useEffect(() => {
    const controller = new AbortController();
    fetch(`${api}?id=${encodeURIComponent(id)}`, { signal: controller.signal })
      .then((response) => follow(tree, response))
      .catch(() => {});
    return () => controller.abort();
  }, [api, id, tree]);

  const send = useCallback(
    async (text: string) => {
      const response = await fetch(api, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ id, text }),
      });
      await follow(tree, response);
    },
    [api, id, tree],
  );

  return { tree, status: root?.status ?? "connecting", send };
}
