// @vitest-environment jsdom

import { describe, expect, it, onTestFinished, vi } from "vitest";
import { renderHook } from "@testing-library/react";
import type { AssistantCloud } from "assistant-cloud";
import type { PendingAttachment } from "../../../types/attachment";
import { createCloudThreadListAdapter } from "./createCloudThreadListAdapter";
import { CORE_SDK } from "./sdkIdentity";

vi.mock("@assistant-ui/store", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@assistant-ui/store")>()),
  useAui: () => ({
    threads: {
      getState: () => ({ mainThreadId: "local-1", threadItems: [] }),
    },
    thread: { getState: () => ({ isEmpty: true, suggestions: [] }) },
    threadListItem: {
      getState: () => ({ id: "local-1", remoteId: "remote-1" }),
    },
    on: () => () => {},
    subscribe: () => () => {},
  }),
}));

const makeCloud = () =>
  ({
    threads: {
      list: vi.fn(async () => ({ threads: [] })),
      create: vi.fn(async () => ({ thread_id: "remote-1" })),
      update: vi.fn(async () => {}),
      delete: vi.fn(async () => {}),
      get: vi.fn(),
    },
    runs: { stream: vi.fn(async () => new ReadableStream()) },
    files: {
      generatePresignedUploadUrl: vi.fn(async () => ({
        signedUrl: "https://storage.example/upload",
        publicUrl: "https://cdn.example/file.png",
      })),
    },
    registerSdk: vi.fn(),
  }) as unknown as AssistantCloud;

describe("createCloudThreadListAdapter", () => {
  it("sends custom metadata when creating a cloud thread", async () => {
    const cloud = makeCloud();
    const adapter = createCloudThreadListAdapter({ cloud });

    await adapter.initialize("local-1", { custom: { label: "draft" } });

    expect(cloud.threads.create).toHaveBeenCalledWith({
      last_message_at: expect.any(Date),
      external_id: undefined,
      metadata: { label: "draft" },
    });
  });

  it("reports its scope on the cloud adapter and the in-memory fallback", () => {
    const cloud = makeCloud() as unknown as AssistantCloud;
    expect(
      createCloudThreadListAdapter({ cloud, scopeId: "workspace-a" })
        .__internal_scopeId,
    ).toBe("workspace-a");
    expect(
      createCloudThreadListAdapter({ scopeId: "workspace-b" })
        .__internal_scopeId,
    ).toBe("workspace-b");
  });

  it("keeps custom metadata in the in-memory cloud fallback", async () => {
    const adapter = createCloudThreadListAdapter({});

    await adapter.initialize("local-1", { custom: { label: "draft" } });

    expect((await adapter.fetch("local-1")).custom).toEqual({
      label: "draft",
    });
  });

  it("falls back to an in-memory list without a cloud instance", async () => {
    const create = vi.fn(async () => ({ externalId: "ext-1" }));
    const adapter = createCloudThreadListAdapter({ create });
    expect(await adapter.list()).toEqual({ threads: [] });
    expect(await adapter.initialize("local-1")).toEqual({
      remoteId: "local-1",
      externalId: "ext-1",
    });
    await expect(adapter.list()).resolves.toEqual({
      threads: [
        {
          status: "regular",
          remoteId: "local-1",
          externalId: "ext-1",
        },
      ],
    });
    await expect(adapter.fetch("local-1")).resolves.toMatchObject({
      status: "regular",
      remoteId: "local-1",
      externalId: "ext-1",
    });
    expect(create).toHaveBeenCalledExactlyOnceWith("local-1");
  });

  it("keeps the in-memory thread until its external session is deleted", async () => {
    const remove = vi.fn(async (_id: string) => {});
    const adapter = createCloudThreadListAdapter({
      create: async () => ({ externalId: "session-1" }),
      delete: remove,
    });
    const { remoteId } = await adapter.initialize("local-1");

    remove.mockRejectedValueOnce(new Error("offline"));
    await expect(adapter.delete(remoteId)).rejects.toThrow("offline");
    await expect(adapter.fetch(remoteId)).resolves.toMatchObject({
      externalId: "session-1",
    });

    await adapter.delete(remoteId);
    expect(remove.mock.calls).toEqual([["session-1"], ["session-1"]]);
    await expect(adapter.list()).resolves.toEqual({ threads: [] });
  });

  it("deletes a local-only thread without calling delete", async () => {
    const remove = vi.fn(async () => {});
    const adapter = createCloudThreadListAdapter({ delete: remove });
    const { remoteId } = await adapter.initialize("local-1");

    await adapter.delete(remoteId);

    expect(remove).not.toHaveBeenCalled();
    await expect(adapter.list()).resolves.toEqual({ threads: [] });
  });

  it("passes the saved thread's id to create and stores its external id", async () => {
    const cloud = makeCloud();
    const create = vi.fn(async (threadId: string) => ({
      externalId: `session-for-${threadId}`,
    }));
    const adapter = createCloudThreadListAdapter({ cloud, create });

    expect(await adapter.initialize("local-1")).toEqual({
      remoteId: "remote-1",
      externalId: "session-for-local-1",
    });
    expect(create).toHaveBeenCalledExactlyOnceWith("local-1");
    expect(cloud.threads.create).toHaveBeenCalledWith({
      last_message_at: expect.any(Date),
      external_id: "session-for-local-1",
    });
  });

  it("creates with upsert only when asked and an external id exists", async () => {
    const cloud = makeCloud();
    const create = vi.fn(async (threadId: string) => ({
      externalId: threadId === "local-2" ? undefined : `session-${threadId}`,
    }));
    const adapter = createCloudThreadListAdapter({
      cloud,
      create,
      upsert: true,
    });

    await adapter.initialize("local-1");
    await adapter.initialize("local-2");

    expect(cloud.threads.create).toHaveBeenNthCalledWith(1, {
      last_message_at: expect.any(Date),
      external_id: "session-local-1",
      upsert: true,
    });
    expect(cloud.threads.create).toHaveBeenNthCalledWith(2, {
      last_message_at: expect.any(Date),
      external_id: undefined,
    });
  });

  it("maps the cloud api and reads callbacks through the getter", async () => {
    const cloud = makeCloud();
    const options: {
      cloud: AssistantCloud;
      delete?: (threadId: string) => Promise<void>;
    } = { cloud };
    const adapter = createCloudThreadListAdapter(() => options);

    await adapter.list();
    expect(cloud.threads.list).toHaveBeenCalledTimes(2);

    expect(await adapter.initialize("local-1")).toEqual({
      remoteId: "remote-1",
      externalId: undefined,
    });

    await adapter.rename("remote-1", "Renamed");
    expect(cloud.threads.update).toHaveBeenCalledWith("remote-1", {
      title: "Renamed",
    });
    await adapter.archive("remote-1");
    expect(cloud.threads.update).toHaveBeenCalledWith("remote-1", {
      is_archived: true,
    });
    await adapter.unarchive("remote-1");
    expect(cloud.threads.update).toHaveBeenCalledWith("remote-1", {
      is_archived: false,
    });

    const onDelete = vi.fn(async () => {});
    options.delete = onDelete;
    await adapter.delete("remote-1");
    expect(onDelete).toHaveBeenCalledWith("remote-1");
    expect(cloud.threads.delete).toHaveBeenCalledWith("remote-1");

    expect(adapter.unstable_useAdapters).toBeTypeOf("function");
    expect(adapter.unstable_Provider).toBeUndefined();
  });

  it("registers core and the calling integration identities", () => {
    const cloud = makeCloud();
    const sdk = { name: "@assistant-ui/ai-sdk", version: "0.0.5" };

    createCloudThreadListAdapter({ cloud, sdk });

    expect(cloud.registerSdk).toHaveBeenNthCalledWith(1, CORE_SDK);
    expect(cloud.registerSdk).toHaveBeenNthCalledWith(2, sdk);
  });

  it("registers only core without a calling integration identity", () => {
    const cloud = makeCloud();

    createCloudThreadListAdapter({ cloud });

    expect(cloud.registerSdk).toHaveBeenCalledOnce();
    expect(cloud.registerSdk).toHaveBeenCalledWith(CORE_SDK);
  });

  it("constructs stable history and attachment adapters when the hook runs", () => {
    const cloud = makeCloud();
    const adapter = createCloudThreadListAdapter({ cloud });
    const { result, rerender } = renderHook(() =>
      adapter.unstable_useAdapters!(),
    );
    const first = result.current!;
    expect(first.history).toBeDefined();
    expect((first.history as { withFormat?: unknown }).withFormat).toBeTypeOf(
      "function",
    );
    expect(first.attachments).toBeDefined();

    rerender();
    expect(result.current!.history).toBe(first.history);
    expect(result.current!.attachments).toBe(first.attachments);
  });

  it("captures Cloud and scope with the standalone adapter", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue({ ok: true }));
    onTestFinished(() => {
      vi.unstubAllGlobals();
    });
    const firstCloud = makeCloud();
    const secondCloud = makeCloud();
    const options = { cloud: firstCloud, scopeId: "workspace-a" };
    const adapter = createCloudThreadListAdapter(() => options);
    const { result, rerender } = renderHook(() =>
      adapter.unstable_useAdapters!(),
    );
    const attachments = result.current!.attachments!;
    const file = new File([new Uint8Array([1, 2, 3])], "pixel.png", {
      type: "image/png",
    });
    let ready: PendingAttachment | undefined;
    const upload = attachments.add({
      file,
    }) as AsyncGenerator<PendingAttachment>;
    for await (const attachment of upload) {
      ready = attachment;
    }

    options.cloud = secondCloud;
    options.scopeId = "workspace-b";
    rerender();

    await expect(attachments.send(ready!)).resolves.toMatchObject({
      status: { type: "complete" },
    });
    expect(firstCloud.files.generatePresignedUploadUrl).toHaveBeenCalledOnce();
    expect(secondCloud.files.generatePresignedUploadUrl).not.toHaveBeenCalled();
  });

  it("invalidates uploaded attachments when the standalone adapter changes scope", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue({ ok: true }));
    onTestFinished(() => {
      vi.unstubAllGlobals();
    });
    const cloud = makeCloud();
    const first = createCloudThreadListAdapter({
      cloud,
      scopeId: "workspace-a",
    });
    const second = createCloudThreadListAdapter({
      cloud,
      scopeId: "workspace-b",
    });
    const { result, rerender } = renderHook(
      ({ adapter }) => adapter.unstable_useAdapters!(),
      { initialProps: { adapter: first } },
    );
    const attachments = result.current!.attachments!;
    const upload = attachments.add({
      file: new File([new Uint8Array([1])], "pixel.png", {
        type: "image/png",
      }),
    }) as AsyncGenerator<PendingAttachment>;
    let ready: PendingAttachment | undefined;
    for await (const attachment of upload) ready = attachment;

    rerender({ adapter: second });

    expect(result.current!.attachments).toBe(attachments);
    await expect(attachments.send(ready!)).rejects.toThrow(
      "Attachment was uploaded for a different Cloud scope",
    );
  });

  it("uploads through the replacement standalone adapter's Cloud client", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue({ ok: true }));
    onTestFinished(() => {
      vi.unstubAllGlobals();
    });
    const firstCloud = makeCloud();
    const secondCloud = makeCloud();
    const first = createCloudThreadListAdapter({ cloud: firstCloud });
    const second = createCloudThreadListAdapter({ cloud: secondCloud });
    const { result, rerender } = renderHook(
      ({ adapter }) => adapter.unstable_useAdapters!(),
      { initialProps: { adapter: first } },
    );
    const attachments = result.current!.attachments!;

    rerender({ adapter: second });
    const upload = attachments.add({
      file: new File([new Uint8Array([1])], "pixel.png", {
        type: "image/png",
      }),
    }) as AsyncGenerator<PendingAttachment>;
    let ready: PendingAttachment | undefined;
    for await (const attachment of upload) ready = attachment;

    await expect(attachments.send(ready!)).resolves.toMatchObject({
      status: { type: "complete" },
    });
    expect(firstCloud.files.generatePresignedUploadUrl).not.toHaveBeenCalled();
    expect(secondCloud.files.generatePresignedUploadUrl).toHaveBeenCalledOnce();
  });
});
