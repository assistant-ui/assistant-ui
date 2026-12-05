import { describe, expect, it, vi } from "vitest";
import type { AttachmentAdapter } from "../../adapters/attachment";
import type {
  CompleteAttachment,
  PendingAttachment,
} from "../../types/attachment";
import { AttachmentAddOperations } from "./attachment-add-operations";
import {
  AttachmentSendOperations,
  settleAttachmentBatch,
} from "./attachment-send-operations";

const pending = (id: string): PendingAttachment => ({
  id,
  type: "file",
  name: id,
  file: new File([], id),
  status: { type: "running", reason: "uploading", progress: 0 },
});

describe("AttachmentSendOperations.reconcileFailures", () => {
  it("matches failures by id while preserving complete, removed, and unaffected attachments", () => {
    const operations = new AttachmentSendOperations();
    const failed = pending("failed");
    const complete: CompleteAttachment = {
      id: "complete",
      type: "file",
      name: "complete",
      content: [],
      status: { type: "complete" },
    };
    const removed = pending("removed");
    const unaffected = pending("unaffected");
    operations.beginRemoval(removed);
    const result = operations.reconcileFailures(
      [failed, complete, removed, unaffected],
      [removed, complete, failed],
      [
        { status: "rejected", reason: "removed failure" },
        { status: "rejected", reason: "complete failure" },
        { status: "rejected", reason: new Error("upload failed") },
      ],
    );
    expect(result[0]).toEqual({
      ...failed,
      status: {
        type: "incomplete",
        reason: "error",
        message: "upload failed",
      },
    });
    expect(result[0]).not.toBe(failed);
    expect(result[1]).toBe(complete);
    expect(result[2]).toBe(removed);
    expect(result[3]).toBe(unaffected);
  });

  it("transfers a cached send result to the failed draft attachment", async () => {
    const operations = new AttachmentSendOperations();
    const attachment = pending("retry");
    const complete: CompleteAttachment = {
      ...attachment,
      content: [],
      status: { type: "complete" },
    };
    const send = vi.fn().mockResolvedValue(complete);
    const adapter = { send } as unknown as AttachmentAdapter;
    await operations.send(attachment, adapter);
    const [failed] = operations.reconcileFailures(
      [attachment],
      [attachment],
      [{ status: "rejected", reason: null }],
    );
    expect(failed?.status).toEqual({
      type: "incomplete",
      reason: "error",
      message: "null",
    });
    await expect(operations.send(failed!, adapter)).resolves.toBe(complete);
    expect(send).toHaveBeenCalledTimes(1);
  });
});

describe("attachment batch settlement", () => {
  it("keeps send order and excludes removals before and during upload", async () => {
    const operations = new AttachmentSendOperations();
    const adds = new AttachmentAddOperations();
    const first = pending("first");
    const before = pending("removed before send");
    const during = pending("removed during send");
    const last = pending("last");
    operations.beginRemoval(before);
    const add = adds.start();
    adds.accept(add, last);

    const upload = Promise.withResolvers<void>();
    const send = vi.fn<AttachmentAdapter["send"]>(async (attachment) => {
      if (attachment === first) await upload.promise;
      return { ...attachment, status: { type: "complete" }, content: [] };
    });
    const signal = new AbortController().signal;
    const batch = operations.sendBatch(
      [first, before, during, last],
      adds,
      { accept: "*", add: vi.fn(), remove: vi.fn(), send },
      signal,
    );
    expect(adds.isCancelled(add)).toBe(true);
    expect(send.mock.calls).toEqual([
      [first, { signal }],
      [during, { signal }],
      [last, { signal }],
    ]);

    operations.beginRemoval(during);
    upload.resolve();
    expect(
      settleAttachmentBatch(batch.sent, await batch.settled, (attachment) =>
        operations.isRemoved(attachment),
      ),
    ).toMatchObject({
      status: "fulfilled",
      attachments: [
        { id: "first", status: { type: "complete" } },
        { id: "last", status: { type: "complete" } },
      ],
    });
  });

  it("reports the first rejection even when that attachment was removed", () => {
    const removed = pending("removed");
    expect(
      settleAttachmentBatch(
        [removed, pending("other")],
        [
          { status: "rejected", reason: undefined },
          { status: "rejected", reason: "other" },
        ],
        (attachment) => attachment === removed,
      ),
    ).toEqual({ status: "rejected", reason: undefined });
  });
});
