import { afterEach, describe, expect, it } from "vitest";
import { startFakeCloud, type FakeCloud } from "./fake-cloud";

let cloud: FakeCloud | undefined;

const request = async (
  path: string,
  init?: { method?: string; body?: unknown; rawBody?: string },
) => {
  const response = await fetch(`${cloud!.baseUrl}/v1${path}`, {
    method: init?.method ?? "GET",
    ...(init?.rawBody !== undefined
      ? { body: init.rawBody }
      : init?.body !== undefined
        ? {
            headers: { "content-type": "application/json" },
            body: JSON.stringify(init.body),
          }
        : {}),
  });
  return {
    status: response.status,
    body: await response.json(),
  };
};

afterEach(async () => {
  await cloud?.close();
  cloud = undefined;
});

describe("fake-cloud", () => {
  it("binds an unbound lease on the existing-row message branch", async () => {
    cloud = await startFakeCloud();
    const {
      body: { thread_id: threadId },
    } = await request("/threads", {
      method: "POST",
      body: { external_id: "ext-thread-1" },
    });

    const created = await request(`/threads/${threadId}/messages`, {
      method: "POST",
      body: {
        external_id: "reply-1",
        format: "aui/v0",
        content: { text: "initial" },
      },
    });
    expect(created.status).toBe(201);
    const existingId = created.body.message_id as string;

    const opened = await request(`/threads/${threadId}/runs`, {
      method: "POST",
      body: {},
    });
    expect(opened.status).toBe(201);
    const leaseId = opened.body.lease_id as string;

    // Writing to the existing row with an unbound lease binds the lease to that row.
    const upsert = await request(`/threads/${threadId}/messages`, {
      method: "POST",
      body: {
        external_id: "reply-1",
        lease_id: leaseId,
        format: "aui/v0",
        content: { text: "updated" },
      },
    });
    expect(upsert.status).toBe(200);
    expect(upsert.body).toEqual({ message_id: existingId });

    // Follow-up PUT with the same lease succeeds because lease.messageId is now bound.
    const put = await request(`/threads/${threadId}/messages/${existingId}`, {
      method: "PUT",
      body: {
        lease_id: leaseId,
        content: { text: "final" },
      },
    });
    expect(put.status).toBe(200);

    // Reusing the bound lease for another message is rejected.
    const mismatch = await request(`/threads/${threadId}/messages`, {
      method: "POST",
      body: {
        external_id: "reply-2",
        lease_id: leaseId,
        format: "aui/v0",
        content: { text: "other" },
      },
    });
    expect(mismatch.status).toBe(409);
    expect(mismatch.body).toEqual({ error: "lease_mismatch" });
  });

  it("paginates thread messages with limit, after, has_more, and next_cursor", async () => {
    cloud = await startFakeCloud();
    const {
      body: { thread_id: threadId },
    } = await request("/threads", { method: "POST", body: {} });

    const createdIds: string[] = [];
    for (let i = 1; i <= 5; i++) {
      const res = await request(`/threads/${threadId}/messages`, {
        method: "POST",
        body: { format: "aui/v0", content: { text: `m${i}` } },
      });
      createdIds.push(res.body.message_id as string);
    }

    const page1 = await request(`/threads/${threadId}/messages?limit=2`);
    expect(page1.status).toBe(200);
    expect(page1.body.messages.map((m: { id: string }) => m.id)).toEqual([
      createdIds[4],
      createdIds[3],
    ]);
    expect(page1.body.has_more).toBe(true);
    expect(page1.body.next_cursor).toBe(createdIds[3]);

    const page2 = await request(
      `/threads/${threadId}/messages?limit=2&after=${page1.body.next_cursor}`,
    );
    expect(page2.status).toBe(200);
    expect(page2.body.messages.map((m: { id: string }) => m.id)).toEqual([
      createdIds[2],
      createdIds[1],
    ]);
    expect(page2.body.has_more).toBe(true);
    expect(page2.body.next_cursor).toBe(createdIds[1]);

    const page3 = await request(
      `/threads/${threadId}/messages?limit=2&after=${page2.body.next_cursor}`,
    );
    expect(page3.status).toBe(200);
    expect(page3.body.messages.map((m: { id: string }) => m.id)).toEqual([
      createdIds[0],
    ]);
    expect(page3.body.has_more).toBe(false);
    expect(page3.body.next_cursor).toBeNull();
  });

  it("paginates listed threads with limit and after", async () => {
    cloud = await startFakeCloud();
    const ids: string[] = [];
    for (let i = 1; i <= 3; i++) {
      const res = await request("/threads", { method: "POST", body: {} });
      ids.push(res.body.thread_id as string);
    }
    // Give deterministic newest-first ordering.
    cloud.threads[0]!.last_message_at = "2026-01-01T00:00:01.000Z";
    cloud.threads[1]!.last_message_at = "2026-01-01T00:00:02.000Z";
    cloud.threads[2]!.last_message_at = "2026-01-01T00:00:03.000Z";

    const page1 = await request("/threads?limit=2");
    expect(page1.status).toBe(200);
    expect(page1.body.threads.map((t: { id: string }) => t.id)).toEqual([
      ids[2],
      ids[1],
    ]);

    const page2 = await request(`/threads?limit=2&after=${ids[1]}`);
    expect(page2.status).toBe(200);
    expect(page2.body.threads.map((t: { id: string }) => t.id)).toEqual([
      ids[0],
    ]);
  });

  it("returns 400 on malformed JSON and 500 on handler exceptions instead of hanging", async () => {
    cloud = await startFakeCloud();

    const invalidJson = await request("/threads", {
      method: "POST",
      rawBody: "{not-json",
    });
    expect(invalidJson.status).toBe(400);
    expect(invalidJson.body).toEqual({ error: "Invalid JSON" });

    // `null` body triggers a TypeError inside the POST /threads handler.
    const handlerError = await request("/threads", {
      method: "POST",
      rawBody: "null",
    });
    expect(handlerError.status).toBe(500);
    expect(typeof handlerError.body.error).toBe("string");
  });

  it("orders messages by height then id and breaks thread timestamp ties by id", async () => {
    cloud = await startFakeCloud();
    const t1 = (await request("/threads", { method: "POST", body: {} })).body
      .thread_id as string;
    const t2 = (await request("/threads", { method: "POST", body: {} })).body
      .thread_id as string;
    cloud.threads[0]!.last_message_at = "2026-01-01T00:00:00.000Z";
    cloud.threads[1]!.last_message_at = "2026-01-01T00:00:00.000Z";

    const listed = await request("/threads?limit=1");
    expect(listed.status).toBe(200);
    expect(listed.body.threads.map((t: { id: string }) => t.id)).toEqual([t2]);
    const nextPage = await request(`/threads?limit=1&after=${t2}`);
    expect(nextPage.body.threads.map((t: { id: string }) => t.id)).toEqual([
      t1,
    ]);

    // Insert root1 (height 0), child (height 1), then root2 (height 0).
    // Height ordering places child before root2 despite root2 being inserted later.
    const root1 = (
      await request(`/threads/${t1}/messages`, {
        method: "POST",
        body: { format: "aui/v0", content: { text: "r1" } },
      })
    ).body.message_id as string;
    const child = (
      await request(`/threads/${t1}/messages`, {
        method: "POST",
        body: { parent_id: root1, format: "aui/v0", content: { text: "c1" } },
      })
    ).body.message_id as string;
    const root2 = (
      await request(`/threads/${t1}/messages`, {
        method: "POST",
        body: { format: "aui/v0", content: { text: "r2" } },
      })
    ).body.message_id as string;

    const msgs = await request(`/threads/${t1}/messages?limit=3`);
    expect(msgs.status).toBe(200);
    expect(msgs.body.messages.map((m: { id: string }) => m.id)).toEqual([
      child,
      root2,
      root1,
    ]);

    // Ensure newest-first creation ordering holds past msg_9 -> msg_10 (no lexicographic inversion).
    const siblingIds: string[] = [];
    for (let i = 0; i < 8; i++) {
      const res = await request(`/threads/${t1}/messages`, {
        method: "POST",
        body: {
          parent_id: root1,
          format: "aui/v0",
          content: { text: `s${i}` },
        },
      });
      siblingIds.push(res.body.message_id as string);
    }
    const latestTwo = await request(`/threads/${t1}/messages?limit=2`);
    expect(latestTwo.status).toBe(200);
    expect(latestTwo.body.messages.map((m: { id: string }) => m.id)).toEqual([
      siblingIds[7],
      siblingIds[6],
    ]);
  });

  it("rejects non-integer and out-of-range pagination limits with 400", async () => {
    cloud = await startFakeCloud();
    const threadId = (await request("/threads", { method: "POST", body: {} }))
      .body.thread_id as string;

    for (const bad of ["0", "0.5", "-1", "101", "abc"]) {
      const res = await request(`/threads?limit=${bad}`);
      expect(res.status).toBe(400);
    }
    for (const bad of ["0", "0.5", "-1", "201", "abc"]) {
      const res = await request(`/threads/${threadId}/messages?limit=${bad}`);
      expect(res.status).toBe(400);
    }
  });
});
