/// <reference types="node" />
// @vitest-environment jsdom
import { once } from "node:events";
import { createServer } from "node:http";
import type { AddressInfo } from "node:net";
import { json } from "node:stream/consumers";
import { act, renderHook, waitFor } from "@testing-library/react";
import { describe, expect, it, onTestFinished } from "vitest";
import type { ConversationNode } from "../nodes.ts";
import { Conversation } from "../server/conversation.ts";
import { useTreeChat, type TreeChat } from "./use-tree-chat.ts";

const until = (check: () => void) => waitFor(check, { interval: 1 });

type Reply = Parameters<Conversation["run"]>[1];
type Sent = { message: Parameters<Conversation["run"]>[0] };

async function listen(reply: Reply, port = 0) {
  const chat = new Conversation("a", { flushMs: 0 });
  const server = createServer(async (req, res) => {
    const response =
      req.method === "POST"
        ? chat.run(((await json(req)) as Sent).message, reply)
        : chat.response();
    res.writeHead(response.status, Object.fromEntries(response.headers));
    const reader = response.body!.getReader();
    res.on("close", () => void reader.cancel());
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      res.write(value);
    }
    res.end();
  });
  onTestFinished(() => {
    if (server.listening) server.close();
    server.closeAllConnections();
  });
  server.listen(port, "127.0.0.1");
  await once(server, "listening");
  port = (server.address() as AddressInfo).port;
  const api = `http://127.0.0.1:${port}/chat`;
  async function open(status: TreeChat["status"] = "idle") {
    const { result, unmount } = renderHook(() => useTreeChat({ api, id: "a" }));
    onTestFinished(unmount);
    await until(() => expect(result.current.status).toBe(status));
    return result;
  }
  return { server, port, open };
}

const answer: Reply = async (builder) => {
  builder.appendText("prose", "0", "Fresh answer");
};

async function sendAgain(tab: { current: TreeChat }) {
  await act(() => tab.current.send("Again"));
  expect(tab.current.status).toBe("idle");
  const messages = tab.current.tree.get()?.children;
  expect(messages?.map((m) => m.role)).toEqual(["user", "assistant"]);
  expect(JSON.stringify(messages?.[0])).toContain("Again");
  expect(JSON.stringify(messages?.[1])).toContain("Fresh answer");
}

const GONE = "The server no longer has this conversation.";

/** `messages` with the one call of the reply marked as lost. */
const callLost = (messages: ConversationNode["children"] = []) => [
  messages[0],
  {
    ...messages[1],
    children: [{ ...messages[1]?.children[0], status: "connection-lost" }],
  },
];

const stages = [
  "before the first word",
  "mid-reply",
  "during a tool call",
] as const;

async function streaming(when: (typeof stages)[number]) {
  const { server, port, open } = await listen(async (builder, changed) => {
    if (when === "mid-reply") builder.appendText("prose", "0", "Partial");
    if (when === "during a tool call") builder.setToolArgs("w", "weather", {});
    await changed();
    await once(server, "close");
  });
  const sender = await open();
  const sent = sender.current.send("Hello");
  await until(() => {
    expect(sender.current.status).toBe("running");
    const messages = sender.current.tree.get()?.children;
    expect(JSON.stringify(messages?.[0])).toContain("Hello");
    if (when === "before the first word") expect(messages).toHaveLength(1);
    if (when === "mid-reply")
      expect(JSON.stringify(messages?.[1])).toContain("Partial");
    if (when === "during a tool call")
      expect(messages?.[1]?.children[0]).toMatchObject({
        type: "tool-call",
        status: "running",
      });
  });
  const joined = await open("running");
  expect(joined.current.tree.get()).toEqual(sender.current.tree.get());
  return { server, port, sender, joined, sent };
}

describe("useTreeChat across a server restart", () => {
  it.each(stages)(
    "keeps the messages in both tabs and says the conversation is gone when the server restarts %s",
    async (when) => {
      const { server, port, sender, joined, sent } = await streaming(when);
      // The new server must be listening before either tab retries.
      server.close();
      await listen(answer, port);
      const before = sender.current.tree.get()?.children;
      server.closeAllConnections();
      await act(() => expect(sent).rejects.toThrow(GONE));
      await until(() => expect(joined.current.status).toBe("error"));
      for (const tab of [sender, joined]) {
        expect(tab.current.status).toBe("error");
        expect(tab.current.tree.get()?.error).toBe(GONE);
        expect(tab.current.tree.get()?.children).toEqual(
          when === "during a tool call" ? callLost(before) : before,
        );
      }
      await sendAgain(sender);
    },
  );

  it("allows another send if the retry reaches the port before the server is back", async () => {
    const { server, port, sender, joined, sent } = await streaming("mid-reply");
    server.close();
    server.closeAllConnections();
    await act(() => expect(sent).rejects.toThrow());
    await until(() => expect(joined.current.status).toBe("error"));
    expect(sender.current.status).toBe("error");
    expect(JSON.stringify(sender.current.tree.get())).toContain("Partial");
    expect(joined.current.tree.get()).toEqual(sender.current.tree.get());
    await listen(answer, port);
    await sendAgain(sender);
  });

  it("marks an unfinished tool call when the server is still down at the retry", async () => {
    const { server, port, sender, joined, sent } =
      await streaming("during a tool call");
    const before = sender.current.tree.get()?.children;
    server.close();
    server.closeAllConnections();
    await act(() => expect(sent).rejects.toThrow());
    await until(() => expect(joined.current.status).toBe("error"));
    for (const tab of [sender, joined]) {
      expect(tab.current.status).toBe("error");
      expect(tab.current.tree.get()?.error).toBe(
        "The connection was lost. The server may already have your message.",
      );
      expect(tab.current.tree.get()?.children).toEqual(callLost(before));
    }
    await listen(answer, port);
    await sendAgain(sender);
  });

  it("keeps a completed reply on screen until the next send", async () => {
    const { server, port, open } = await listen(async (builder) => {
      builder.appendText("prose", "0", "Finished");
    });
    const sender = await open();
    await act(() => sender.current.send("Hello"));
    expect(sender.current.status).toBe("idle");
    const before = sender.current.tree.get();
    expect(JSON.stringify(before)).toContain("Finished");
    server.close();
    server.closeAllConnections();
    await listen(answer, port);
    const other = await open();
    expect(other.current.tree.get()?.children).toEqual([]);
    expect(sender.current.tree.get()).toEqual(before);
    await sendAgain(sender);
  });
});
