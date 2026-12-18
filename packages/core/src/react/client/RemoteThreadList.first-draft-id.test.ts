import { expect, it, vi } from "vitest";
import type { RemoteThreadListAdapter } from "../../runtimes/remote-thread-list/types";

const stubState = { isRunning: false, messages: [] };
const stubComposer = { getState: () => ({}) };
const stubSuggestions = { getState: () => ({ suggestions: [] }) };
const useStubThread = () => ({
  getState: () => stubState,
  composer: () => stubComposer,
  suggestions: () => stubSuggestions,
});

// Resetting the module registry puts every module-level counter back at its
// start, which is the state a newly started process is in.
const initializeFirstDraftInNewProcess = async () => {
  vi.resetModules();
  const { resource } = await import("@assistant-ui/tap");
  const { AuiConfig, createAssistantClient } =
    await import("@assistant-ui/store/client");
  const { RemoteThreadList } = await import("./RemoteThreadList");

  const StubThread = resource(useStubThread);
  const initialize = vi.fn<RemoteThreadListAdapter["initialize"]>(
    async (threadId) => ({ remoteId: threadId, externalId: undefined }),
  );
  const adapter: RemoteThreadListAdapter = {
    list: async () => ({ threads: [] }),
    initialize,
    fetch: async (threadId) => ({ remoteId: threadId, status: "regular" }),
    rename: async () => {},
    archive: async () => {},
    unarchive: async () => {},
    delete: async () => {},
    generateTitle: async () => new ReadableStream(),
  };
  const handle = createAssistantClient(
    AuiConfig({
      threads: RemoteThreadList({
        adapter,
        thread: () => StubThread() as never,
      }),
    }),
  );
  handle.subscribe(() => {});
  await handle.getClient().threadListItem.initialize();
  handle.destroy();
  return initialize.mock.calls[0]![0];
};

it("initializes the first draft of a client without a document under a different local id in each process", async () => {
  expect(typeof document).toBe("undefined");

  const first = await initializeFirstDraftInNewProcess();
  const second = await initializeFirstDraftInNewProcess();

  expect(second).not.toBe(first);
});
