import {
  createServer,
  type IncomingMessage,
  type ServerResponse,
} from "node:http";
import type { AddressInfo } from "node:net";

// Assistant Cloud's threads, messages and run leases (v0.2.13), in memory behind a real HTTP port, so the Python server and the tabs under test talk to the same store.

type Lease = {
  id: string;
  status: "running" | "ended";
  reason?: string;
  beatAt: number;
  messageId: string | null;
  parentId: string | null;
  openedBy: Caller;
};
type Row = {
  id: string;
  external_id: string | null;
  parent_id: string | null;
  format: string;
  content: any;
  height: number;
  createdBy: Caller;
  writtenBy: Caller[];
};
type Thread = {
  id: string;
  external_id: string | null;
  title: string | null;
  is_archived: boolean;
  metadata: unknown;
  last_message_at: string;
  rows: Row[];
  leases: Lease[];
};
/** Who sent a request: the Python server or a tab. */
export type Caller = "server" | "browser";
export type CloudCall = {
  caller: Caller;
  method: string;
  path: string;
  body: any;
};

const at = new Date(0).toISOString();

export const startFakeCloud = async () => {
  const threads: Thread[] = [];
  const calls: CloudCall[] = [];
  let ids = 0;

  const runOf = (thread: Thread) => {
    const lease = thread.leases.findLast((l) => l.status === "running");
    return lease
      ? {
          status: "running",
          message_id: lease.messageId,
          parent_id: lease.parentId,
          last_heartbeat_ms_ago: Date.now() - lease.beatAt,
          heartbeat_interval_ms: 20_000,
        }
      : null;
  };
  const threadDto = (thread: Thread) => ({
    id: thread.id,
    project_id: "project",
    workspace_id: "workspace",
    created_at: at,
    updated_at: at,
    title: thread.title,
    last_message_at: thread.last_message_at,
    is_archived: thread.is_archived,
    external_id: thread.external_id,
    metadata: thread.metadata,
    run: runOf(thread),
  });
  const parentOf = (thread: Thread, body: any): Row | null | undefined => {
    if (body.parent_external_id)
      return thread.rows.find(
        (row) => row.external_id === body.parent_external_id,
      );
    if (typeof body.parent_id === "string" && body.parent_id.startsWith("msg_"))
      return thread.rows.find((row) => row.id === body.parent_id);
    return null;
  };

  const paginate = <T extends { id: string }>(
    items: T[],
    query: URLSearchParams,
    defaultLimit: number,
    maxLimit: number,
  ):
    | {
        ok: true;
        page: T[];
        has_more: boolean;
        next_cursor: string | null;
      }
    | { ok: false; error: string } => {
    const rawLimit = query.get("limit");
    const limit = rawLimit === null ? defaultLimit : Number(rawLimit);
    if (!Number.isInteger(limit) || limit < 1 || limit > maxLimit) {
      return {
        ok: false,
        error: `limit must be an integer between 1 and ${maxLimit}`,
      };
    }
    const after = query.get("after");
    const cursorIndex = after
      ? items.findIndex((item) => item.id === after)
      : -1;
    const start = cursorIndex >= 0 ? cursorIndex + 1 : 0;
    const page = items.slice(start, start + limit);
    const hasMore = start + page.length < items.length;
    return {
      ok: true,
      page,
      has_more: hasMore,
      next_cursor: hasMore ? (page.at(-1)?.id ?? null) : null,
    };
  };

  const handle = (
    caller: Caller,
    method: string,
    path: string,
    query: URLSearchParams,
    body: any,
  ): [number, unknown] => {
    calls.push({ caller, method, path, body });
    if (method === "POST" && path === "/runs/stream") return [200, ""];
    if (path === "/threads" && method === "GET") {
      const externalId = query.get("external_id");
      const archived = query.get("is_archived") === "true";
      const ordered = threads
        .filter(
          (thread) =>
            thread.is_archived === archived &&
            (!externalId || thread.external_id === externalId),
        )
        .toSorted(
          (a, b) =>
            b.last_message_at.localeCompare(a.last_message_at) ||
            b.id.localeCompare(a.id),
        );
      const paged = paginate(ordered, query, 20, 100);
      if (!paged.ok) return [400, { error: paged.error }];
      return [
        200,
        {
          threads: paged.page.map(threadDto),
        },
      ];
    }
    if (path === "/threads" && method === "POST") {
      const thread: Thread = {
        id: `thread_${++ids}`,
        external_id: body.external_id ?? null,
        title: null,
        is_archived: false,
        metadata: body.metadata ?? null,
        last_message_at: new Date().toISOString(),
        rows: [],
        leases: [],
      };
      threads.push(thread);
      return [201, { thread_id: thread.id }];
    }
    const [, , threadId, section, itemId, action] = path.split("/");
    const thread = threads.find((t) => t.id === threadId);
    if (!thread) return [404, { error: "Thread not found" }];
    if (!section) {
      if (method === "GET") return [200, { thread: threadDto(thread) }];
      if (method === "PUT") {
        Object.assign(thread, body);
        return [200, {}];
      }
    }
    if (section === "messages" && !itemId) {
      if (method === "GET") {
        const run = runOf(thread);
        const ordered = thread.rows.toSorted(
          (a, b) => b.height - a.height || b.id.localeCompare(a.id),
        );
        const paged = paginate(ordered, query, 200, 200);
        if (!paged.ok) return [400, { error: paged.error }];
        return [
          200,
          {
            messages: paged.page.map((row) => ({
              id: row.id,
              external_id: row.external_id,
              parent_id: row.parent_id,
              created_at: at,
              updated_at: at,
              format: row.format,
              content: row.content,
              height: row.height,
              ...(run && run.message_id === row.id
                ? {
                    run: {
                      status: run.status,
                      last_heartbeat_ms_ago: run.last_heartbeat_ms_ago,
                    },
                  }
                : undefined),
            })),
            run,
            has_more: paged.has_more,
            next_cursor: paged.next_cursor,
          },
        ];
      }
      if (method === "DELETE") {
        thread.rows = thread.rows.filter(
          (row) => !(body.message_ids as string[]).includes(row.id),
        );
        return [200, {}];
      }
      if (method === "POST") {
        const existing = body.external_id
          ? thread.rows.find((row) => row.external_id === body.external_id)
          : undefined;
        const lease = body.lease_id
          ? thread.leases.find((l) => l.id === body.lease_id)
          : undefined;
        if (body.lease_id) {
          if (!lease || (lease.messageId && lease.messageId !== existing?.id))
            return [409, { error: "lease_mismatch" }];
          if (lease.status !== "running") return [409, { error: "run_ended" }];
        }
        if (existing) {
          existing.content = body.content;
          existing.writtenBy.push(caller);
          if (lease) {
            lease.messageId = existing.id;
            lease.beatAt = Date.now();
          }
          return [200, { message_id: existing.id }];
        }
        const parent = parentOf(thread, body);
        if (parent === undefined)
          return [400, { error: "Parent message not found in thread" }];
        const parentId = parent?.id ?? lease?.parentId ?? null;
        const row: Row = {
          id: `msg_${++ids}`,
          external_id: body.external_id ?? null,
          parent_id: parentId,
          format: body.format,
          content: body.content,
          height:
            (thread.rows.find((r) => r.id === parentId)?.height ?? -1) + 1,
          createdBy: caller,
          writtenBy: [caller],
        };
        thread.rows.push(row);
        thread.last_message_at = new Date().toISOString();
        if (lease) {
          lease.messageId = row.id;
          lease.beatAt = Date.now();
        }
        return [201, { message_id: row.id }];
      }
    }
    if (section === "messages" && itemId && method === "PUT") {
      const row = thread.rows.find((r) => r.id === itemId);
      if (!row) return [404, { error: "Message not found" }];
      if (body.lease_id) {
        const lease = thread.leases.find((l) => l.id === body.lease_id);
        if (!lease || lease.messageId !== row.id)
          return [409, { error: "lease_mismatch" }];
        if (lease.status !== "running") return [409, { error: "run_ended" }];
        lease.beatAt = Date.now();
      }
      row.content = body.content;
      row.writtenBy.push(caller);
      return [200, {}];
    }
    if (section === "runs" && method === "POST") {
      if (!itemId) {
        const parent = parentOf(thread, body ?? {});
        if (parent === undefined)
          return [400, { error: "Parent message not found in thread" }];
        // The newest open wins.
        for (const lease of thread.leases)
          if (lease.status === "running") {
            lease.status = "ended";
            lease.reason = "superseded";
          }
        const lease: Lease = {
          id: `lease_${++ids}`,
          status: "running",
          beatAt: Date.now(),
          messageId: null,
          parentId: parent?.id ?? null,
          openedBy: caller,
        };
        thread.leases.push(lease);
        return [201, { lease_id: lease.id, heartbeat_interval_ms: 20_000 }];
      }
      const lease = thread.leases.find((l) => l.id === itemId);
      if (!lease) return [404, { error: "not_found" }];
      if (action === "heartbeat") {
        if (lease.status !== "running") return [409, { error: "run_ended" }];
        lease.beatAt = Date.now();
        return [200, { heartbeat_interval_ms: 20_000 }];
      }
      if (action === "end") {
        if (lease.status === "running") {
          lease.status = "ended";
          lease.reason = body?.reason ?? "done";
        }
        return [200, {}];
      }
    }
    return [404, { error: "not found" }];
  };

  const server = createServer(
    async (request: IncomingMessage, response: ServerResponse) => {
      try {
        const chunks: Buffer[] = [];
        for await (const chunk of request) chunks.push(chunk as Buffer);
        const text = Buffer.concat(chunks).toString();
        let body: unknown;
        if (text) {
          try {
            body = JSON.parse(text);
          } catch {
            response.writeHead(400, { "content-type": "application/json" });
            response.end(JSON.stringify({ error: "Invalid JSON" }));
            return;
          }
        }
        const url = new URL(request.url ?? "/", "http://cloud.test");
        const caller: Caller = String(
          request.headers["user-agent"] ?? "",
        ).startsWith("assistant-stream")
          ? "server"
          : "browser";
        const [status, result] = handle(
          caller,
          request.method ?? "GET",
          url.pathname.replace(/^\/v1/, ""),
          url.searchParams,
          body,
        );
        response.writeHead(status, {
          "content-type":
            typeof result === "string" ? "text/plain" : "application/json",
        });
        response.end(
          typeof result === "string" ? result : JSON.stringify(result),
        );
      } catch (error) {
        if (!response.headersSent) {
          response.writeHead(500, { "content-type": "application/json" });
          response.end(
            JSON.stringify({
              error:
                error instanceof Error
                  ? error.message
                  : "Internal server error",
            }),
          );
        } else {
          response.end();
        }
      }
    },
  );
  await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
  const { port } = server.address() as AddressInfo;
  return {
    baseUrl: `http://127.0.0.1:${port}`,
    threads,
    calls,
    close: () =>
      new Promise<void>((resolve) => {
        server.closeAllConnections();
        server.close(() => resolve());
      }),
  };
};

export type FakeCloud = Awaited<ReturnType<typeof startFakeCloud>>;
