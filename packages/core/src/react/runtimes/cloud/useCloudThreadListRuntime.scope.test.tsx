// @vitest-environment jsdom

import { act, render, waitFor } from "@testing-library/react";
import type { AssistantCloud } from "assistant-cloud";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { ChatModelAdapter } from "../../../runtime/utils/chat-model-adapter";
import type { AssistantRuntime } from "../../../runtime/api/assistant-runtime";
import { AssistantRuntimeProvider } from "../../AssistantRuntimeProvider";
import { useLocalRuntime } from "../useLocalRuntime";
import { useCloudThreadListRuntime } from "./useCloudThreadListRuntime";

const makeCloud = () =>
  ({
    registerSdk: vi.fn(),
    threads: {
      list: vi.fn().mockResolvedValue({ threads: [] }),
      create: vi.fn().mockResolvedValue({ thread_id: "remote-1" }),
    },
    files: {
      generatePresignedUploadUrl: vi.fn().mockResolvedValue({
        signedUrl: "https://storage.example/upload",
        publicUrl: "https://cdn.example/file.txt",
      }),
    },
  }) as unknown as AssistantCloud;

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe("useCloudThreadListRuntime scope changes", () => {
  it("drops a draft typed before the scope changed", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue({ ok: true }));
    vi.spyOn(console, "error").mockImplementation(() => {});
    const cloud = makeCloud();
    const run = vi.fn<ChatModelAdapter["run"]>(async () => ({ content: [] }));
    const chatModel = { run };
    let runtime: AssistantRuntime | null = null;
    const useThreadRuntime = () => useLocalRuntime(chatModel);

    const App = ({ scopeId }: { scopeId: string }) => {
      runtime = useCloudThreadListRuntime({
        cloud,
        scopeId,
        runtimeHook: useThreadRuntime,
      });
      return (
        <AssistantRuntimeProvider runtime={runtime}>
          <div />
        </AssistantRuntimeProvider>
      );
    };

    const view = render(<App scopeId="workspace-a" />);
    await waitFor(() => {
      expect(cloud.threads.list).toHaveBeenCalledTimes(2);
    });

    await act(async () => {
      await runtime!.thread.composer.addAttachment(
        new File(["hello"], "notes.txt", { type: "text/plain" }),
      );
    });
    expect(runtime!.thread.composer.getState().attachments[0]?.status).toEqual({
      type: "requires-action",
      reason: "composer-send",
    });
    act(() => {
      runtime!.thread.composer.setText("typed in workspace a");
    });
    const draftId = runtime!.threads.getState().mainThreadId;

    view.rerender(<App scopeId="workspace-b" />);
    await waitFor(() => {
      expect(cloud.threads.list).toHaveBeenCalledTimes(4);
    });
    await waitFor(() => {
      expect(runtime!.threads.getState().mainThreadId).not.toBe(draftId);
    });
    expect(runtime!.thread.composer.getState().text).toBe("");
    expect(runtime!.thread.composer.getState().attachments).toEqual([]);
    expect(cloud.threads.create).not.toHaveBeenCalled();
    expect(run).not.toHaveBeenCalled();
  });

  it("does not send a first message in the scope that replaced its own", async () => {
    const alice = makeCloud();
    const bob = makeCloud();
    let createThread!: (response: { thread_id: string }) => void;
    vi.mocked(alice.threads.create).mockReturnValue(
      new Promise((resolve) => {
        createThread = resolve;
      }),
    );
    const run = vi.fn<ChatModelAdapter["run"]>(async () => ({ content: [] }));
    const chatModel = { run };
    let runtime: AssistantRuntime | null = null;

    const App = ({ account }: { account: "alice" | "bob" }) => {
      runtime = useLocalRuntime(chatModel, {
        cloud: account === "alice" ? alice : bob,
        scopeId: account,
      });
      return (
        <AssistantRuntimeProvider runtime={runtime}>
          <div />
        </AssistantRuntimeProvider>
      );
    };

    const view = render(<App account="alice" />);
    await waitFor(() => {
      expect(alice.threads.list).toHaveBeenCalledTimes(2);
    });
    act(() => {
      runtime!.thread.composer.setText("for alice only");
      runtime!.thread.composer.send();
    });
    await waitFor(() => {
      expect(alice.threads.create).toHaveBeenCalledTimes(1);
    });
    expect(runtime!.thread.getState().messages).toHaveLength(1);
    const draftId = runtime!.threads.getState().mainThreadId;

    view.rerender(<App account="bob" />);
    await waitFor(() => {
      expect(bob.threads.list).toHaveBeenCalledTimes(2);
    });
    expect(runtime!.threads.getState().mainThreadId).not.toBe(draftId);
    expect(runtime!.thread.getState().messages).toEqual([]);

    await act(async () => createThread({ thread_id: "alice-thread" }));

    expect(runtime!.thread.getState().messages).toEqual([]);
    expect(runtime!.thread.composer.getState().text).toBe("");
    expect(bob.threads.create).not.toHaveBeenCalled();
    expect(run).not.toHaveBeenCalled();
  });
});
