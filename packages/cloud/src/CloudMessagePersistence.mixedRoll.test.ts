import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { CloudMessagePersistence } from "./CloudMessagePersistence";
import type { AssistantCloud } from "./AssistantCloud";
import { CloudAPIError } from "./AssistantCloudAPI";

type Pod = "v0.2.11" | "v0.2.12";
type Lease = { messageId: string | null; status: "running" | "ended" };
type Body = {
  content: unknown;
  external_id?: string;
  lease_id?: string;
};

const refuse = (status: number, code: string) =>
  new CloudAPIError(code, status, code);

/**
 * One thread on an Assistant Cloud mid-roll, with the lease rules of each
 * release (assistant-cloud packages/database/src/db/run-leases.ts
 * runLeaseWrite at each tag, and apps/api/src/endpoints/threads/messages/
 * create.ts). `next` picks the pod that serves each request.
 */
const createRollingCloud = (next: (request: string) => Pod) => {
  const rows = new Map<
    string,
    { content: unknown; externalId: string | undefined }
  >();
  const leases = new Map<string, Lease>();
  let ids = 0;

  const rowOf = (externalId: string | undefined) =>
    [...rows].find(([, row]) => row.externalId === externalId)?.[0];

  const leaseWrite = (pod: Pod, leaseId: string, messageId: string | null) => {
    const lease = leases.get(leaseId);
    if (pod === "v0.2.11") {
      // v0.2.11 knows only leases bound to a stored message.
      if (!lease || messageId === null || lease.messageId !== messageId)
        throw refuse(409, "lease_mismatch");
    } else {
      if (!lease) throw refuse(409, "lease_mismatch");
      if (lease.messageId !== null && lease.messageId !== messageId)
        throw refuse(409, "lease_mismatch");
    }
    if (lease.status === "ended") throw refuse(409, "run_ended");
    return lease;
  };

  const messages = {
    create: vi.fn(async (_threadId: string, body: Body) => {
      const pod = next("create");
      const existing = rowOf(body.external_id);
      const lease =
        body.lease_id === undefined
          ? undefined
          : leaseWrite(pod, body.lease_id, existing ?? null);
      const id = existing ?? `msg_${++ids}`;
      rows.set(id, { content: body.content, externalId: body.external_id });
      if (lease) lease.messageId = id;
      return { message_id: id };
    }),
    update: vi.fn(
      async (
        _threadId: string,
        id: string,
        body: { content: unknown; lease_id?: string },
      ) => {
        const pod = next("update");
        const row = rows.get(id)!;
        if (body.lease_id !== undefined) {
          const lease = leaseWrite(pod, body.lease_id, id);
          lease.messageId = id;
        }
        row.content = body.content;
      },
    ),
    list: vi.fn(),
    delete: vi.fn(),
  };
  const runs = {
    open: vi.fn(async () => {
      // v0.2.11 has no POST /threads/:id/runs.
      if (next("open") === "v0.2.11") throw refuse(404, "Not Found");
      for (const lease of leases.values()) lease.status = "ended";
      const leaseId = `lease_${leases.size + 1}`;
      leases.set(leaseId, { messageId: null, status: "running" });
      return { lease_id: leaseId, heartbeat_interval_ms: 20_000 };
    }),
    // v0.2.11 and v0.2.12 answer heartbeats and ends alike (heartbeatRunLease, endRunLease).
    heartbeat: vi.fn(async (_threadId: string, leaseId: string) => {
      next("heartbeat");
      const lease = leases.get(leaseId);
      if (!lease) throw refuse(404, "not_found");
      if (lease.status === "ended") throw refuse(409, "run_ended");
      return { heartbeat_interval_ms: 20_000 };
    }),
    end: vi.fn(async (_threadId: string, leaseId: string) => {
      next("end");
      const lease = leases.get(leaseId);
      if (lease) lease.status = "ended";
    }),
  };
  const cloud = { threads: { messages, runs } } as unknown as AssistantCloud;
  return { cloud, messages, runs, rows, leases };
};

/** The run opens on a v0.2.12 pod; every write after reaches a v0.2.11 pod. */
const openOnNewWriteOnOld = (request: string): Pod =>
  request === "open" ? "v0.2.12" : "v0.2.11";

const partial = {
  role: "assistant",
  content: [{ type: "text", text: "half" }],
};
const done = { role: "assistant", content: [{ type: "text", text: "all" }] };

describe("CloudMessagePersistence during a roll from v0.2.11 to v0.2.12", () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });
  afterEach(() => {
    vi.useRealTimers();
    vi.restoreAllMocks();
  });

  it("saves a reply whose run opened on v0.2.12 and whose writes reach v0.2.11", async () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    const { cloud, rows, leases } = createRollingCloud(openOnNewWriteOnOld);
    const persistence = new CloudMessagePersistence(cloud);

    expect(await persistence.beginRun("t1", "a1", null)).toBe(true);
    await persistence.append("t1", "a1", null, "aui/v0", partial, "running");
    expect([...rows.values()]).toEqual([
      { content: partial, externalId: "a1" },
    ]);
    expect(persistence.hasOpenRun("a1")).toBe(true);

    await persistence.append("t1", "a1", null, "aui/v0", done, "done");
    expect([...rows.values()]).toEqual([{ content: done, externalId: "a1" }]);
    expect(leases.get("lease_1")?.status).toBe("ended");
    expect(persistence.hasOpenRun("a1")).toBe(false);
    expect(warn).not.toHaveBeenCalled();
  });

  it("binds the lease once a write reaches v0.2.12, and v0.2.11 then takes its writes as the holder's", async () => {
    const updates: Pod[] = ["v0.2.12", "v0.2.11"];
    const served: string[] = [];
    const { cloud, messages, rows, leases } = createRollingCloud((request) => {
      const pod =
        request === "create"
          ? "v0.2.11"
          : request === "update"
            ? updates.shift()!
            : "v0.2.12";
      served.push(`${request}@${pod}`);
      return pod;
    });
    const persistence = new CloudMessagePersistence(cloud);

    await persistence.beginRun("t1", "a1", null);
    await persistence.append("t1", "a1", null, "aui/v0", partial, "running");
    await persistence.append("t1", "a1", null, "aui/v0", partial, "running");
    expect(leases.get("lease_1")?.messageId).toBe("msg_1");
    await persistence.append("t1", "a1", null, "aui/v0", done, "done");

    expect(served).toEqual([
      "open@v0.2.12",
      "create@v0.2.11",
      "heartbeat@v0.2.12",
      "create@v0.2.11",
      "update@v0.2.12",
      "update@v0.2.11",
      "end@v0.2.12",
    ]);
    expect(messages.update).toHaveBeenLastCalledWith("t1", "msg_1", {
      content: done,
      lease_id: "lease_1",
    });
    expect([...rows.values()]).toEqual([{ content: done, externalId: "a1" }]);
    expect(leases.get("lease_1")?.status).toBe("ended");
  });

  it("stores nothing for a run that another tab's newer run replaced before its first write reached v0.2.11", async () => {
    vi.spyOn(console, "warn").mockImplementation(() => {});
    const { cloud, rows } = createRollingCloud(openOnNewWriteOnOld);
    const persistence = new CloudMessagePersistence(cloud);
    const otherTab = new CloudMessagePersistence(cloud);

    await persistence.beginRun("t1", "a1", null);
    await otherTab.beginRun("t1", "b1", null);
    await persistence.append("t1", "a1", null, "aui/v0", partial, "running");
    await persistence.append("t1", "a1", null, "aui/v0", done, "done");

    expect(rows.size).toBe(0);
    expect(persistence.hasOpenRun("a1")).toBe(false);
    expect(persistence.isPersisted("a1")).toBe(false);
  });

  it("drops a later write once the run is replaced after a fallback store", async () => {
    vi.spyOn(console, "warn").mockImplementation(() => {});
    const { cloud, rows } = createRollingCloud(openOnNewWriteOnOld);
    const persistence = new CloudMessagePersistence(cloud);
    const otherTab = new CloudMessagePersistence(cloud);

    await persistence.beginRun("t1", "a1", null);
    await persistence.append("t1", "a1", null, "aui/v0", partial, "running");
    await otherTab.beginRun("t1", "b1", null);
    await persistence.append("t1", "a1", null, "aui/v0", done, "done");

    expect([...rows.values()]).toEqual([
      { content: partial, externalId: "a1" },
    ]);
    expect(persistence.hasOpenRun("a1")).toBe(false);
  });

  it("drops the write when the thread is switched while the lease is checked", async () => {
    const { cloud, messages, runs, rows } =
      createRollingCloud(openOnNewWriteOnOld);
    const persistence = new CloudMessagePersistence(cloud);
    await persistence.beginRun("t1", "a1", null);

    let beat!: () => void;
    runs.heartbeat.mockImplementationOnce(
      () =>
        new Promise((resolve) => {
          beat = () => resolve({ heartbeat_interval_ms: 20_000 });
        }),
    );
    const append = persistence.append(
      "t1",
      "a1",
      null,
      "aui/v0",
      partial,
      "running",
    );
    await vi.waitFor(() => expect(runs.heartbeat).toHaveBeenCalled());
    persistence.reset();
    beat();
    await expect(append).rejects.toThrow("The run lease was lost.");

    expect(messages.create).toHaveBeenCalledTimes(1);
    expect(rows.size).toBe(0);
  });

  it("does not store a second row after a lease write whose outcome is unknown", async () => {
    vi.spyOn(console, "warn").mockImplementation(() => {});
    const creates: Pod[] = ["v0.2.12", "v0.2.11"];
    const { cloud, messages, runs, rows } = createRollingCloud((request) =>
      request === "create" ? creates.shift()! : "v0.2.12",
    );
    const persistence = new CloudMessagePersistence(cloud);
    await persistence.beginRun("t1", "a1", null);

    // A v0.2.12 pod stores the reply and binds the lease, but the answer is lost.
    const create = messages.create.getMockImplementation()!;
    messages.create.mockImplementationOnce(async (...args) => {
      await create(...args);
      throw new Error("socket hang up");
    });
    await expect(
      persistence.append("t1", "a1", null, "aui/v0", partial, "running"),
    ).rejects.toThrow("socket hang up");
    expect(rows.size).toBe(1);

    // Under its new id the reply has no row, and v0.2.11 refuses the lease.
    await persistence.rename("a1", "a2");
    await persistence.append("t1", "a2", null, "aui/v0", done, "done");
    expect(messages.create).toHaveBeenCalledTimes(2);
    expect(runs.heartbeat).not.toHaveBeenCalled();
    expect(rows.size).toBe(1);
    expect(persistence.hasOpenRun("a2")).toBe(false);
  });
});
