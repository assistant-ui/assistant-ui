import {
  createServer,
  type RequestListener,
  type ServerResponse,
} from "node:http";
import type { AddressInfo } from "node:net";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { McpServerConfig } from "assistant-stream";
import { AISDKToolkit } from "./generativeTools";

// Runs the real `@ai-sdk/mcp` client, which `generativeTools.test.ts` mocks.

const answer = (method: string) => {
  if (method === "initialize") {
    return {
      result: {
        protocolVersion: "2025-11-25",
        capabilities: { tools: {} },
        serverInfo: { name: "test", version: "1.0.0" },
      },
    };
  }
  if (method === "tools/list") {
    return {
      result: { tools: [{ name: "echo", inputSchema: { type: "object" } }] },
    };
  }
  if (method === "tools/call") return { result: { content: [] } };
  return { error: { code: -32601, message: "Method not found" } };
};

const callOptions = { toolCallId: "call-1", messages: [], context: {} };

const cleanups: (() => unknown)[] = [];

afterEach(async () => {
  for (const cleanup of cleanups.splice(0).reverse()) await cleanup();
});

const createToolkit = (server: McpServerConfig) => {
  const toolkit = new AISDKToolkit({
    toolkit: { docs: { type: "mcp", server } },
  });
  cleanups.push(() => toolkit.close());
  return toolkit;
};

const listen = async (listener: RequestListener) => {
  const server = createServer(listener);
  await new Promise<void>((resolve) =>
    server.listen(0, "127.0.0.1", () => resolve()),
  );
  cleanups.push(() => {
    server.closeAllConnections();
    server.close();
  });
  const { port } = server.address() as AddressInfo;
  return `http://127.0.0.1:${port}/mcp`;
};

const startHttpServer = async ({ getStatus }: { getStatus: 200 | 404 }) => {
  const sessions = new Set<string>();
  const state = { opened: 0, streams: 0, gets: 0 };
  const url = await listen(async (req, res) => {
    const id = req.headers["mcp-session-id"] as string | undefined;
    if (req.method === "GET") {
      if (!id) return void res.writeHead(405).end();
      state.gets++;
      if (getStatus === 404) return void res.writeHead(404).end();
      state.streams++;
      res.on("close", () => state.streams--);
      res.writeHead(200, { "content-type": "text/event-stream" });
      return void res.write(": open\n\n");
    }
    if (req.method === "DELETE") return void res.writeHead(200).end();

    let body = "";
    for await (const chunk of req) body += chunk;
    const message = JSON.parse(body);
    const isInitialize = message.method === "initialize";
    const send = (status: number, content: object) =>
      res
        .writeHead(status, {
          "content-type": "application/json",
          ...(isInitialize && { "mcp-session-id": `${state.opened}` }),
        })
        .end(JSON.stringify({ jsonrpc: "2.0", id: message.id, ...content }));

    if (isInitialize) sessions.add(`${++state.opened}`);
    else if (message.method !== "server/discover" && !sessions.has(id ?? "")) {
      return void send(id ? 404 : 400, {
        error: { code: -32001, message: "Session not found" },
      });
    }
    if (message.id === undefined) return void res.writeHead(202).end();
    send(200, answer(message.method));
  });
  return { state, sessions, url };
};

const startSseServer = async () => {
  const sessions = new Map<string, ServerResponse>();
  const state = { opened: 0, streams: 0 };
  const url = await listen(async (req, res) => {
    if (req.method === "GET") {
      const id = `${++state.opened}`;
      sessions.set(id, res);
      state.streams++;
      res.on("close", () => state.streams--);
      res.writeHead(200, { "content-type": "text/event-stream" });
      return void res.write(`event: endpoint\ndata: /messages?id=${id}\n\n`);
    }

    let body = "";
    for await (const chunk of req) body += chunk;
    const { id, method } = JSON.parse(body);
    const stream = sessions.get(req.url!.split("id=")[1]!);
    if (!stream) return void res.writeHead(404).end("Session not found");
    res.writeHead(202).end();
    if (id === undefined) return;
    const message = { jsonrpc: "2.0", id, ...answer(method) };
    stream.write(`data: ${JSON.stringify(message)}\n\n`);
  });
  return { state, sessions, url };
};

describe("AISDKToolkit with the real MCP client", () => {
  it("leaves no event stream open after repeated session expiries", async () => {
    const { state, sessions, url } = await startHttpServer({ getStatus: 200 });
    const toolkit = createToolkit({ type: "http", url });

    for (let expiry = 1; expiry <= 3; expiry++) {
      const { echo } = await toolkit.tools();
      await echo!.execute!({}, callOptions);
      await expect.poll(() => state.streams).toBeGreaterThan(0);

      sessions.clear();
      await expect(toolkit.tools()).rejects.toThrow("Session not found");
      await expect.poll(() => state.streams).toBe(0);
      expect(state.opened).toBe(expiry);
    }
  });

  it("keeps the session when the server answers 404 for its event stream", async () => {
    const { state, url } = await startHttpServer({ getStatus: 404 });
    const fetch = vi.spyOn(globalThis, "fetch");
    cleanups.push(() => fetch.mockRestore());
    const toolkit = createToolkit({ type: "http", url });

    const { echo } = await toolkit.tools();
    // The client sent its GETs before it listed tools. Once their responses are
    // in, it handles them before the tool call below gets an answer.
    await Promise.all(fetch.mock.results.map(({ value }) => value));
    expect(state.gets).toBeGreaterThan(0);
    await expect(echo!.execute!({}, callOptions)).resolves.toMatchObject({
      content: [],
    });
    await toolkit.tools();
    expect(state.opened).toBe(1);
  });

  it.each(["listing", "tool call"])(
    "reconnects to a legacy SSE server after a %s gets a 404",
    async (request) => {
      const { state, sessions, url } = await startSseServer();
      const toolkit = createToolkit({ type: "sse", url });
      const { echo } = await toolkit.tools();

      sessions.clear();
      await expect(
        request === "listing"
          ? toolkit.tools()
          : echo!.execute!({}, callOptions),
      ).rejects.toThrow("Session not found");

      await expect(toolkit.tools()).resolves.toHaveProperty("echo");
      expect(state.opened).toBe(2);
      await expect.poll(() => state.streams).toBe(1);
    },
  );

  it.each(["http", "sse"] as const)(
    "keeps the fetch an %s client was created with",
    async (type) => {
      const { url } =
        type === "http"
          ? await startHttpServer({ getStatus: 200 })
          : await startSseServer();
      const toolkit = createToolkit({ type, url });
      await toolkit.tools();

      const fetch = vi
        .spyOn(globalThis, "fetch")
        .mockRejectedValue(new Error("replaced fetch"));
      cleanups.push(() => fetch.mockRestore());
      await expect(toolkit.tools()).resolves.toHaveProperty("echo");
      expect(fetch).not.toHaveBeenCalled();
    },
  );

  it("reconnects after a stdio server process exits", async () => {
    const script = `
      const answer = ${answer.toString()};
      require("node:readline").createInterface({ input: process.stdin }).on("line", (line) => {
        const { id, method } = JSON.parse(line);
        if (method === "tools/call") process.exit();
        if (id !== undefined) console.log(JSON.stringify({ jsonrpc: "2.0", id, ...answer(method) }));
      });
    `;
    const toolkit = createToolkit({
      type: "stdio",
      command: process.execPath,
      args: ["-e", script],
    });

    const { echo } = await toolkit.tools();
    await expect(echo!.execute!({}, callOptions)).rejects.toThrow(
      "Connection closed",
    );
    await expect(toolkit.tools()).resolves.toHaveProperty("echo");
  });
});
